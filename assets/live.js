// VibraGuard — مصادر البيانات الحقيقية: WebSocket / REST / Serial / MQTT عبر WebSocket.

const FIELDS = ['vibration', 'temperature', 'current', 'rpm'];

/** يحوّل نص الرسالة إلى قراءة. يقبل JSON أو سطر CSV. */
export function parseSample(text) {
  if (!text) return null;
  const raw = String(text).trim();
  if (!raw) return null;
  if (raw.startsWith('{')) {
    try {
      const o = JSON.parse(raw);
      const s = {
        vib: num(o.vibration ?? o.vib ?? o.v),
        temp: num(o.temperature ?? o.temp ?? o.t),
        current: num(o.current ?? o.i),
        rpm: num(o.rpm ?? o.speed ?? o.n),
        crest: num(o.crest ?? o.crestFactor) ?? null,
        spectrum: o.spectrum || null
      };
      return valid(s) ? s : null;
    } catch {
      return null;
    }
  }
  const parts = raw.split(/[,;\s]+/).map(Number);
  if (parts.length >= 4 && parts.slice(0, 4).every((n) => isFinite(n))) {
    return { vib: parts[0], temp: parts[1], current: parts[2], rpm: parts[3], crest: parts[4] ?? null, spectrum: null };
  }
  return null;
}
const num = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));
const valid = (s) => FIELDS.every((k) => isFinite(s[k] ?? NaN));

// ---------- MQTT 3.1.1 فوق WebSocket (نسخة مبسطة: CONNECT / SUBSCRIBE / PUBLISH) ----------
function encLen(n) {
  const out = [];
  do {
    let b = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) b |= 0x80;
    out.push(b);
  } while (n > 0);
  return out;
}
function str(s) {
  const b = new TextEncoder().encode(s);
  return [b.length >> 8, b.length & 0xff, ...b];
}
function packet(type, body) {
  return new Uint8Array([type, ...encLen(body.length), ...body]);
}

export class LiveSource {
  constructor({ onSample, onStatus, onLog }) {
    this.onSample = onSample;
    this.onStatus = onStatus || (() => {});
    this.onLog = onLog || (() => {});
    this.ws = null;
    this.timer = null;
    this.reader = null;
    this.port = null;
    this.mqtt = null;
    this.active = false;
  }

  async connect(proto, cfg) {
    this.disconnect();
    this.active = true;
    try {
      if (proto === 'ws') return this._ws(cfg.url);
      if (proto === 'rest') return this._rest(cfg.url, cfg.pollMs);
      if (proto === 'serial') return this._serial(cfg.baud);
      if (proto === 'mqtt') return this._mqtt(cfg.url, cfg.topic);
    } catch (e) {
      this.onStatus('error', e.message || String(e));
      this.active = false;
    }
  }

  disconnect() {
    this.active = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.ws) { try { this.ws.close(); } catch {} this.ws = null; }
    if (this.reader) { try { this.reader.cancel(); } catch {} this.reader = null; }
    if (this.port) { try { this.port.close(); } catch {} this.port = null; }
    if (this.mqtt) { try { this.mqtt.close(); } catch {} this.mqtt = null; }
  }

  _ws(url) {
    if (!url) throw new Error('اكتب عنوان WebSocket');
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => this.onStatus('open', 'متصل');
    ws.onclose = () => { this.onStatus('closed', 'انقطع الاتصال'); this.active = false; };
    ws.onerror = () => this.onStatus('error', 'خطأ في الاتصال');
    ws.onmessage = (ev) => {
      const text = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data);
      this.onLog(text);
      const s = parseSample(text);
      if (s) this.onSample(s); else this.onStatus('warn', 'رسالة غير مفهومة');
    };
  }

  _rest(url, pollMs = 1000) {
    if (!url) throw new Error('اكتب عنوان REST');
    const tick = async () => {
      if (!this.active) return;
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const text = await res.text();
        this.onLog(`${res.status} ${text.slice(0, 200)}`);
        const s = parseSample(text);
        if (s) { this.onSample(s); this.onStatus('open', 'متصل'); }
        else this.onStatus('warn', 'رد غير مفهوم');
      } catch (e) {
        this.onStatus('error', 'تعذر الوصول للسيرفر');
      }
    };
    this.onStatus('open', 'متصل (سحب دوري)');
    tick();
    this.timer = setInterval(tick, Math.max(200, Number(pollMs) || 1000));
  }

  async _serial(baud = 115200) {
    if (!('serial' in navigator)) throw new Error('المتصفح لا يدعم Web Serial — استخدم Chrome أو Edge على الكمبيوتر');
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: Number(baud) || 115200 });
    this.port = port;
    this.onStatus('open', 'متصل بالمنفذ التسلسلي');
    const decoder = new TextDecoderStream();
    port.readable.pipeTo(decoder.writable).catch(() => {});
    const reader = decoder.readable.getReader();
    this.reader = reader;
    let buf = '';
    while (this.active) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t) continue;
        this.onLog(t);
        const s = parseSample(t);
        if (s) this.onSample(s);
      }
    }
    this.onStatus('closed', 'انتهى المنفذ');
  }

  _mqtt(url, topic) {
    if (!url || !topic) throw new Error('اكتب عنوان الوسيط والموضوع');
    const ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    this.mqtt = ws;
    let buf = new Uint8Array(0);
    const clientId = 'vibraguard-' + Math.random().toString(16).slice(2, 10);

    ws.onopen = () => {
      const body = [...str('MQTT'), 4, 0x02, 0x00, 60, ...str(clientId)];
      ws.send(packet(0x10, body));
      this.onStatus('open', 'متصل بالوسيط');
    };
    ws.onclose = () => { this.onStatus('closed', 'انقطع الاتصال بالوسيط'); this.active = false; };
    ws.onerror = () => this.onStatus('error', 'خطأ في الاتصال بالوسيط');
    ws.onmessage = (ev) => {
      const chunk = new Uint8Array(ev.data);
      const merged = new Uint8Array(buf.length + chunk.length);
      merged.set(buf); merged.set(chunk, buf.length);
      buf = merged;
      // معالجة كل الحزم المكتملة
      let off = 0;
      while (off < buf.length) {
        const type = buf[off];
        let mult = 1, len = 0, i = off + 1, byte;
        do {
          if (i >= buf.length) return void (buf = buf.slice(off));
          byte = buf[i++];
          len += (byte & 127) * mult;
          mult *= 128;
        } while (byte & 128);
        if (i + len > buf.length) return void (buf = buf.slice(off));
        const payload = buf.slice(i, i + len);
        if (type === 0x20) {
          ws.send(packet(0x82, [0x00, 0x01, ...str(topic), 0x00]));
        } else if (type >> 4 === 3) {
          const tl = (payload[0] << 8) | payload[1];
          const text = new TextDecoder().decode(payload.slice(2 + tl));
          this.onLog(text);
          const s = parseSample(text);
          if (s) this.onSample(s);
        }
        off = i + len;
      }
      buf = new Uint8Array(0);
    };
  }
}
