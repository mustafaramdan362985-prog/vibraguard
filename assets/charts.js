// VibraGuard — رسوم بيانية خفيفة على Canvas بدون أي مكتبات خارجية.

export class Chart {
  constructor(canvas, opts = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.max = opts.max ?? 60;
    this.color = opts.color || '#22d3ee';
    this.unit = opts.unit || '';
    this.decimals = opts.decimals ?? 2;
    this.lines = opts.lines || [];
    this.minSpan = opts.minSpan ?? 0;
    this.data = [];
    this.resize();
  }

  setLines(lines) { this.lines = lines; this.draw(); }

  push(v) {
    this.data.push(v);
    if (this.data.length > this.max) this.data.shift();
    this.draw();
  }

  clear() { this.data = []; this.draw(); }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.c.clientWidth || 300;
    const h = this.c.getAttribute('height') || 120;
    this.c.width = Math.round(w * dpr);
    this.c.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = Number(h);
    this.draw();
  }

  draw() {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.documentElement);
    const lineCol = css.getPropertyValue('--line').trim() || '#1e2c46';
    const muted = css.getPropertyValue('--muted').trim() || '#93a6c4';

    const pad = { top: 10, right: 8, bottom: 16, left: 44 };
    const iw = w - pad.left - pad.right;
    const ih = h - pad.top - pad.bottom;

    const vals = this.data.concat(this.lines.map((l) => l.value)).filter((v) => typeof v === 'number');
    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
    let span = max - min || 1;
    if (this.minSpan && span < this.minSpan) {
      const mid = (max + min) / 2;
      min = mid - this.minSpan / 2;
      max = mid + this.minSpan / 2;
      span = this.minSpan;
    }
    min = Math.max(0, min - span * 0.15);
    max = max + span * 0.15;

    const X = (i) => pad.left + (iw * i) / Math.max(1, this.max - 1);
    const Y = (v) => pad.top + ih - ((v - min) / (max - min)) * ih;

    // شبكة أفقية
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = muted;
    ctx.textAlign = 'right';
    for (let i = 0; i <= 3; i++) {
      const y = pad.top + (ih * i) / 3;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      const v = max - ((max - min) * i) / 3;
      ctx.fillText(v.toFixed(this.decimals), pad.left - 6, y + 3);
    }

    // خطوط الحدود
    this.lines.forEach((l) => {
      const y = Y(l.value);
      if (y < pad.top || y > pad.top + ih) return;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = l.color;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.restore();
    });

    if (!this.data.length) return;

    // تعبئة تحت المنحنى
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + ih);
    grad.addColorStop(0, this.color + '55');
    grad.addColorStop(1, this.color + '00');
    ctx.beginPath();
    ctx.moveTo(X(0), pad.top + ih);
    this.data.forEach((v, i) => ctx.lineTo(X(i), Y(v)));
    ctx.lineTo(X(this.data.length - 1), pad.top + ih);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // المنحنى
    ctx.beginPath();
    this.data.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // آخر نقطة
    const li = this.data.length - 1;
    ctx.beginPath();
    ctx.arc(X(li), Y(this.data[li]), 3, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
  }
}
