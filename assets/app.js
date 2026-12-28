// VibraGuard — منطق الواجهة.

import { FAULTS, RIG, SOURCES, VIB_CLASSES } from './standards.js?v=20261228e';
import { Simulator, bearingFreqs, permissibleUnbalance } from './physics.js?v=20261228e';
import { diagnose, buildThresholds, faultName, ZONE_LABEL, ZONE_MEANING } from './diagnostics.js?v=20261228e';
import { Chart } from './charts.js?v=20261228e';
import {
  loadSettings, saveSettings, loadTheme, saveTheme,
  loadLog, addLogEvent, clearLog, logToCSV, DEFAULT_SETTINGS
} from './store.js?v=20261228e';
import { LiveSource } from './live.js?v=20261228e';
import { mountDiagram, highlightFault } from './diagram.js?v=20261228e';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const METRICS = [
  { id: 'vib', ar: 'الاهتزاز', en: 'Vibration Velocity', unit: 'mm/s', unitAr: 'مم/ث — سرعة الاهتزاز (RMS)', dec: 2 },
  { id: 'temp', ar: 'الحرارة', en: 'Bearing Temperature', unit: '°C', unitAr: 'درجة مئوية — حرارة جسم الرولمان', dec: 1 },
  { id: 'current', ar: 'التيار', en: 'Motor Current', unit: 'A', unitAr: 'أمبير — التيار المسحوب', dec: 2 },
  { id: 'rpm', ar: 'السرعة', en: 'Rotational Speed', unit: 'RPM', unitAr: 'لفة/دقيقة — سرعة الدوران', dec: 0 }
];

const state = {
  settings: loadSettings(),
  mode: 'sim',
  running: true,
  sim: new Simulator(RIG),
  live: null,
  liveSample: null,
  history: [],
  last: null,
  diag: null,
  charts: {},
  proto: 'ws'
};

/* ---------------- أدوات ---------------- */
function toast(msg, ms = 2200) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- الوضع الليلي ---------------- */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  $('#btnTheme').textContent = t === 'dark' ? '🌙' : '☀️';
  saveTheme(t);
}

/* ---------------- كروت القياسات ---------------- */
function buildMetricCards() {
  const grid = $('#metricsGrid');
  grid.innerHTML = METRICS.map((m) => `
    <div class="metric-card" id="card-${m.id}">
      <span class="metric-badge na" id="badge-${m.id}">—</span>
      <div class="m-ar">${m.ar}</div>
      <span class="m-en">${m.en}</span>
      <div class="metric-value"><b id="val-${m.id}">--</b><i>${m.unit}</i></div>
      <div class="metric-unit-ar">${m.unitAr}</div>
      <div class="zone-bar" id="bar-${m.id}">
        <div class="z a"></div><div class="z b"></div><div class="z c"></div><div class="z d"></div>
        <div class="zone-marker" id="marker-${m.id}" style="right:0%;display:none"></div>
      </div>
      <div class="metric-thr" id="thr-${m.id}">—</div>
    </div>`).join('');
}

/* ---------------- المحاكاة ---------------- */
function buildFaultButtons() {
  const wrap = $('#faultButtons');
  wrap.innerHTML = FAULTS.map((f) => `
    <button class="fault-btn ${f.id === 'healthy' ? 'active' : ''}" data-fault="${f.id}" type="button">
      <span>${f.ar}</span><small>${f.en}</small>
    </button>`).join('');
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('.fault-btn');
    if (!b) return;
    $$('.fault-btn').forEach((x) => x.classList.toggle('active', x === b));
    state.sim.setFault(b.dataset.fault);
    if (b.dataset.fault !== 'healthy' && Number($('#severity').value) === 0) {
      $('#severity').value = 60;
      $('#severityVal').textContent = '60%';
      state.sim.setSeverity(0.6);
    }
    if (state.mode !== 'sim') switchMode('sim');
    toast(`محاكاة: ${b.querySelector('span').textContent}`);
  });
}

/* ---------------- الرسوم ---------------- */
function buildCharts() {
  const css = getComputedStyle(document.documentElement);
  const c = (k) => css.getPropertyValue(k).trim();
  state.charts.vib = new Chart($('#chartVib'), { color: c('--accent'), decimals: 2 });
  state.charts.temp = new Chart($('#chartTemp'), { color: c('--warn'), decimals: 0 });
  state.charts.current = new Chart($('#chartCur'), { color: c('--info'), decimals: 1 });
  state.charts.rpm = new Chart($('#chartRpm'), { color: c('--ok'), decimals: 0, minSpan: 40 });
  refreshChartLines();
}
function refreshChartLines() {
  const th = buildThresholds(state.settings);
  const css = getComputedStyle(document.documentElement);
  state.charts.vib.setLines([
    { value: th.vib.bc, color: css.getPropertyValue('--warn').trim() },
    { value: th.vib.cd, color: css.getPropertyValue('--danger').trim() }
  ]);
  state.charts.temp.setLines([
    { value: th.temp.warn, color: css.getPropertyValue('--warn').trim() },
    { value: th.temp.danger, color: css.getPropertyValue('--danger').trim() }
  ]);
  state.charts.current.setLines([
    { value: th.current.warn, color: css.getPropertyValue('--warn').trim() },
    { value: th.current.danger, color: css.getPropertyValue('--danger').trim() }
  ]);
  state.charts.rpm.setLines([]);
}

/* ---------------- التحديث الدوري ---------------- */
function tick() {
  if (!state.running) return;
  let sample;
  if (state.mode === 'sim') {
    sample = state.sim.step(state.settings.intervalMs / 1000);
  } else {
    if (!state.liveSample) return;
    sample = { ...state.liveSample, crest: state.liveSample.crest ?? 3.0 };
    state.liveSample = null;
  }
  state.last = sample;
  state.diag = diagnose(sample, state.settings, state.history);
  state.history.push({
    t: sample.t, vib: sample.vib, temp: sample.temp,
    current: sample.current, rpm: sample.rpm, health: state.diag.health
  });
  if (state.history.length > 240) state.history.shift();
  state.charts.vib.push(sample.vib);
  state.charts.temp.push(sample.temp);
  state.charts.current.push(sample.current);
  state.charts.rpm.push(sample.rpm);
  renderLive();
  maybeLog(sample);
}

function maybeLog(sample) {
  const d = state.diag;
  if (!d || d.overall === 'ok') return;
  const rows = addLogEvent({
    ts: Date.now(),
    state: d.overall,
    faultId: d.faultId,
    faultAr: faultName(d.faultId),
    health: d.health,
    vib: sample.vib, temp: sample.temp, current: sample.current,
    rpm: sample.rpm, crest: sample.crest
  });
  renderLog(rows);
}

/* ---------------- رسم الحالة ---------------- */
function renderLive() {
  const d = state.diag;
  if (!d) return;
  const banner = $('#statusBanner');
  banner.dataset.state = d.overall;
  const ring = $('#ringFg');
  ring.style.strokeDashoffset = String(326.7 * (1 - d.health / 100));
  ring.style.stroke = d.overall === 'ok' ? 'var(--ok)' : d.overall === 'warn' ? 'var(--warn)' : 'var(--danger)';
  $('#healthVal').textContent = d.health;

  const label = d.overall === 'ok' ? 'الماكينة سليمة' : d.overall === 'warn' ? 'تحذير' : 'خطر';
  $('#statusLabel').textContent = label;
  $('#statusSub').textContent = d.overall === 'danger'
    ? `أوقف الماكينة وراجع التشخيص — ${ZONE_LABEL[d.zone]}`
    : `${ZONE_LABEL[d.zone]} — ${ZONE_MEANING[d.zone]}`;
  $('#rulText').textContent = `العمر المتبقي: ${d.rul.text}`;
  $('#faultText').textContent = `العطل المحتمل: ${faultName(d.faultId)}`;

  const s = state.last;
  // كروت القياسات
  setCard('vib', s.vib.toFixed(2), d.zone, d.zoneState,
    `تحذير ${d.th.vib.bc} · خطر ${d.th.vib.cd} mm/s`, d.th, s.vib);
  setCard('temp', s.temp.toFixed(1), d.tempState === 'ok' ? 'A' : d.tempState === 'warn' ? 'C' : 'D',
    d.tempState, `تحذير ${d.th.temp.warn.toFixed(0)} · خطر ${d.th.temp.danger} °C`, d.th, s.temp, 'temp');
  setCard('current', s.current.toFixed(2), d.currentState === 'ok' ? 'A' : d.currentState === 'warn' ? 'C' : 'D',
    d.currentState, `مقنن ${d.th.current.rated} · خطر ${d.th.current.danger.toFixed(2)} A`, d.th, s.current, 'current');
  $('#val-rpm').textContent = Math.round(s.rpm);
  $('#badge-rpm').textContent = 'لا حد قياسي';
  $('#badge-rpm').className = 'metric-badge na';
  $('#thr-rpm').textContent = `سرعة اللوحة ${d.th.rpm.rated} RPM`;
  $('#marker-rpm').style.display = 'none';
  $('#bar-rpm').classList.add('nozones');

  renderDiagnostics();
  highlightFault($('#diagramWrap'), d.faultId, d.overall);
}

function setCard(id, value, zone, st, thrText, th, raw, kind) {
  $('#val-' + id).textContent = value;
  const badge = $('#badge-' + id);
  badge.className = 'metric-badge ' + (st === 'ok' ? 'ok' : st === 'warn' ? 'warn' : 'danger');
  badge.textContent = st === 'ok' ? 'سليم' : st === 'warn' ? 'تحذير' : 'خطر';
  $('#thr-' + id).textContent = thrText;
  // موضع المؤشر على شريط النطاقات
  const marker = $('#marker-' + id);
  marker.style.display = 'block';
  let f;
  if (kind === 'temp') {
    f = clamp(raw / (th.temp.danger * 1.15), 0, 1);
  } else if (kind === 'current') {
    f = clamp(raw / (th.current.danger * 1.4), 0, 1);
  } else {
    const t = th.vib;
    if (raw <= t.ab) f = 0.25 * (raw / t.ab) * 0.9;
    else if (raw <= t.bc) f = 0.25 + 0.25 * ((raw - t.ab) / (t.bc - t.ab));
    else if (raw <= t.cd) f = 0.5 + 0.25 * ((raw - t.bc) / (t.cd - t.bc));
    else f = 0.75 + 0.25 * clamp((raw - t.cd) / (t.cd * 0.6), 0, 1);
  }
  marker.style.right = (f * 100).toFixed(1) + '%';
}

/* ---------------- التشخيص ---------------- */
function renderDiagnostics() {
  const d = state.diag;
  if (!d) return;
  $('#diagFault').textContent = faultName(d.faultId);
  $('#diagConf').textContent = d.faultId === 'healthy'
    ? 'القراءات داخل النطاقات الطبيعية'
    : `درجة الترجيح ${Math.round(d.confidence * 100)}%`;
  const bars = Object.entries(d.probs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `
    <div class="conf-row">
      <span class="name">${faultName(k)}</span>
      <span class="conf-track"><span class="conf-fill" style="width:${(v * 100).toFixed(0)}%"></span></span>
      <span class="val">${Math.round(v * 100)}%</span>
    </div>`).join('');
  $('#confBars').innerHTML = bars;

  $('#rulBig').textContent = d.rul.text;
  $('#rulNote').textContent = d.rul.detail + ' (تقدير حسابي، مش تنبؤ معتمد.)';

  $('#evidenceList').innerHTML = d.evidence.map((r) => `
    <div class="ev-item">
      <div class="ev-top"><span class="ev-name">${r.name}</span><span class="tag ${r.state}">${r.tag}</span></div>
      <div class="ev-value">${r.value}</div>
      <div class="ev-ref">${r.ref}</div>
    </div>`).join('');

  $('#actionsList').innerHTML = d.actions.map((a) => `<li>${a}</li>`).join('');

  if (!$('#methodText').dataset.done) {
    $('#methodText').dataset.done = '1';
    $('#methodText').innerHTML = `
      <p>النسبة والعمر المتبقي <b>مؤشرات حسابية داخل التطبيق</b>، مش قيم من معيار:</p>
      <ul>
        <li>نسبة الصحة = 100 ناقص عقوبات محسوبة من موقع كل قياس داخل نطاقاته (اهتزاز 40، حرارة 25، تيار 25، مؤشر القمم 15).</li>
        <li>العمر المتبقي = انحدار خطي على نسبة الصحة في آخر النافذة، ووقت الوصول لحد التحذير أو الخطر.</li>
        <li>ترجيح العطل = نموذج قواعد على المؤشرات: نصيب التردد 1X، ونصيب ترددات الرولمان، ومؤشر القمم، وارتفاع الحرارة، ونسبة التيار، والانزلاق.</li>
      </ul>
      <p>في وضع البيانات الحقيقية بدون طيف ترددي، التطبيق بيعتمد على المستوى الكلي والحرارة والتيار فقط، وبيكون الترجيح أضعف — وبيقول كده.</p>`;
  }
}

/* ---------------- السجل ---------------- */
function renderLog(rows = loadLog()) {
  const q = ($('#logSearch').value || '').trim();
  const f = $('#logFilter').value;
  const filtered = rows.filter((r) =>
    (f === 'all' || r.faultId === f) &&
    (!q || (r.faultAr || '').includes(q) || new Date(r.ts).toLocaleString('en-GB').includes(q))
  );
  $('#logEmpty').style.display = filtered.length ? 'none' : 'block';
  $('#logList').innerHTML = filtered.map((r) => `
    <div class="log-item">
      <div class="log-top">
        <span><span class="tag ${r.state}">${r.state === 'danger' ? 'خطر' : 'تحذير'}</span> ${r.faultAr}</span>
        <span class="log-time">${new Date(r.ts).toLocaleString('en-GB')}</span>
      </div>
      <div class="log-vals">
        اهتزاز ${r.vib?.toFixed(2)} mm/s · حرارة ${r.temp?.toFixed(1)} °C · تيار ${r.current?.toFixed(2)} A · ${Math.round(r.rpm ?? 0)} RPM · صحة ${r.health}%
      </div>
    </div>`).join('');
}

/* ---------------- المعايير والإعدادات ---------------- */
function renderStandards() {
  const s = state.settings;
  const th = buildThresholds(s);
  const clsOptions = VIB_CLASSES.map((c) =>
    `<option value="${c.id}" ${c.id === s.vibClass ? 'selected' : ''}>${c.label}</option>`).join('');

  const settingsHtml = `
    <div class="std-block">
      <h3>إعدادات الماكينة</h3>
      <div class="form-grid">
        <label class="field"><span>فئة الماكينة (لتحديد حدود ISO)</span>
          <select id="setClass">${clsOptions}</select></label>
        <label class="field"><span>التيار المقنن من لوحة البيانات (A)</span>
          <input type="number" id="setCurrent" value="${s.ratedCurrent}" step="0.1" dir="ltr"></label>
        <label class="field"><span>السرعة المقننة (RPM)</span>
          <input type="number" id="setRpm" value="${s.ratedRpm}" step="10" dir="ltr"></label>
        <label class="field"><span>الحرارة المحيطة (°C)</span>
          <input type="number" id="setAmbient" value="${s.ambient}" step="1" dir="ltr"></label>
        <label class="field"><span>أقصى حرارة محيطة متوقعة (°C)</span>
          <input type="number" id="setAmbientMax" value="${s.ambientMax}" step="1" dir="ltr"></label>
        <label class="field"><span>حرارة الرولمان المستقرة في الحالة السليمة (°C)</span>
          <input type="number" id="setBaseline" value="${s.baselineTemp}" step="1" dir="ltr"></label>
      </div>
      <div class="sim-actions">
        <button class="btn btn-primary" id="btnSaveSettings" type="button">حفظ الإعدادات</button>
        <button class="btn" id="btnDefaults" type="button">القيم الافتراضية</button>
      </div>
      <p class="note">الحدود المحسوبة حالياً: اهتزاز ${th.vib.ab} / ${th.vib.bc} / ${th.vib.cd} mm/s — حرارة تحذير ${th.temp.warn.toFixed(0)} °C وخطر ${th.temp.danger} °C — تيار ${th.current.rated} A / ${th.current.danger.toFixed(2)} A.</p>
    </div>`;

  const vibHtml = `
    <div class="std-block">
      <h3>١) حدود الاهتزاز (سرعة RMS بالمم/ث، من 10 إلى 1000 هرتز)</h3>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>الفئة</th><th>A/B</th><th>B/C</th><th>C/D</th></tr></thead>
        <tbody>${VIB_CLASSES.map((c) => `<tr><td>${c.label}</td><td>${c.ab}</td><td>${c.bc}</td><td>${c.cd}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="std-src"><b>${SOURCES.iso10816_1.name}:</b> ${SOURCES.iso10816_1.note}<br>
      <b>${SOURCES.iso20816_1.name}:</b> ${SOURCES.iso20816_1.note}<br>
      <b>${SOURCES.iso20816_3.name}:</b> ${SOURCES.iso20816_3.note}</div>
      <p class="note">المعنى: A ماكينة جديدة، B مقبول للتشغيل المستمر، C غير مناسب للتشغيل المستمر، D خطير.</p>
    </div>`;

  const tempHtml = `
    <div class="std-block">
      <h3>٢) حدود الحرارة</h3>
      <ul>
        <li>حد التحذير: ${th.temp.warn.toFixed(0)} °C — من معادلة Flowserve: حرارة مستقرة + (أقصى حرارة محيطة − الحرارة المحيطة الحالية) + 5.</li>
        <li>حد الخطر: 100 °C — الحد العملي الأعلى للشحم القياسي على الحلقة الأسخن (SKF)، ونفس قيمة فصل التشغيل لتزييت الزيت في دليل Flowserve (105 °C للشحم).</li>
        <li>ملف المحرك: لو هتقيس حرارة الملفات، حدود IEC 60034-1 هي ارتفاع 80 كلفن لفئة B و105 كلفن لفئة F و125 كلفن لفئة H فوق حرارة محيطة مرجعية 40 °C.</li>
      </ul>
      <div class="std-src"><b>لا يوجد في ISO 20816 حد لحرارة الرولمان.</b> الحدود هنا من مراجع المُصنّعين ومعيار الآلات الكهربائية، وكل واحدة مذكورة باسمها.</div>
    </div>`;

  const curHtml = `
    <div class="std-block">
      <h3>٣) حدود التيار</h3>
      <ul>
        <li>حد التحذير = التيار المقنن على لوحة البيانات (${th.current.rated} A في الإعدادات الحالية).</li>
        <li>حد الخطر = 1.15 × المقنن (${th.current.danger.toFixed(2)} A) — معامل الخدمة الشائع في NEMA MG 1. لو اللوحة مكتوب عليها معامل خدمة مختلف، غيّر الرقم في الإعدادات.</li>
      </ul>
      <div class="std-src"><b>${SOURCES.nema_mg1.name}:</b> ${SOURCES.nema_mg1.note}</div>
    </div>`;

  const rpmHtml = `
    <div class="std-block">
      <h3>٤) السرعة (RPM)</h3>
      <p><b>لا يوجد حد إنذار قياسي للسرعة.</b> المرجع الوحيد هو السرعة المقننة على لوحة البيانات (${th.rpm.rated} RPM). التطبيق بيعرض السرعة والفرق عن المقنن للمتابعة فقط، ومابيديش حكم سليم/خطر على السرعة.</p>
      <div class="std-src"><b>${SOURCES.none.name}</b> — ${SOURCES.none.note}</div>
    </div>`;

  const otherHtml = `
    <div class="std-block">
      <h3>٥) مراجع إضافية مستخدمة</h3>
      <ul>
        <li><b>${SOURCES.iso1940_1.name}</b> — ${SOURCES.iso1940_1.note}</li>
        <li><b>${SOURCES.iso13373.name}</b> — ${SOURCES.iso13373.note}</li>
        <li><b>${SOURCES.iso15243.name}</b> — ${SOURCES.iso15243.note}</li>
        <li><b>${SOURCES.iec60034_1.name}</b> — ${SOURCES.iec60034_1.note}</li>
        <li><b>${SOURCES.skf_temp.name}</b> — ${SOURCES.skf_temp.note}</li>
        <li><b>${SOURCES.flowserve.name}</b> — ${SOURCES.flowserve.note}</li>
      </ul>
    </div>`;

  const simHtml = `
    <div class="std-block">
      <h3>٦) أساس المحاكاة</h3>
      <ul>
        <li>ترددات عيوب الرولمان محسوبة من هندسة الرولمان (عدد الكريات ${RIG.bearing.balls}، قطر الكرية ${RIG.bearing.ballDia} مم، قطر المسار ${RIG.bearing.pitchDia} مم): BPFO و BPFI و BSF و FTF.</li>
        <li>استجابة عدم الاتزان: قوة = U × ω²، والاستجابة من نموذج كتلة-زنبرك-مخمد بدرجة حرية واحدة (تردد طبيعي ${RIG.supportHz} هرتز، تخميد ${RIG.damping}).</li>
        <li>عدم الاتزان المسموح U_per محسوب من ISO 1940-1 بدرجة G${RIG.balanceGrade}: ${permissibleUnbalance(RIG.balanceGrade, RIG.rotorMassKg, RIG.ratedRpm).toFixed(0)} جرام·مم.</li>
        <li>الحرارة: نموذج من الرتبة الأولى بثابت زمني 120 ثانية، والارتفاع بيتناسب مع مربع التيار (فقد النحاس) بالإضافة إلى فقد الاحتكاك.</li>
        <li>السرعة: محرك حثي 4 أقطاب، الانزلاق بيزيد مع الحمل.</li>
      </ul>
      <p class="note">المحاكاة بتولّد أعراضاً بسلوك فيزيائي صحيح، لكنها ليست قياساً لمكنة حقيقية — القيم المطلقة معايرة على ماكينة تجريبية صغيرة.</p>
    </div>`;

  $('#standardsBody').innerHTML = settingsHtml + vibHtml + tempHtml + curHtml + rpmHtml + otherHtml + simHtml;

  $('#setClass').addEventListener('change', saveSettingsFromForm);
  $('#btnSaveSettings').addEventListener('click', () => { saveSettingsFromForm(); toast('تم حفظ الإعدادات'); });
  $('#btnDefaults').addEventListener('click', () => {
    state.settings = { ...DEFAULT_SETTINGS };
    saveSettings(state.settings);
    refreshChartLines();
    renderStandards();
    toast('تمت استعادة القيم الافتراضية');
  });
}

function saveSettingsFromForm() {
  const s = state.settings;
  s.vibClass = $('#setClass').value;
  s.ratedCurrent = Number($('#setCurrent').value) || DEFAULT_SETTINGS.ratedCurrent;
  s.ratedRpm = Number($('#setRpm').value) || DEFAULT_SETTINGS.ratedRpm;
  s.ambient = Number($('#setAmbient').value);
  s.ambientMax = Number($('#setAmbientMax').value);
  s.baselineTemp = Number($('#setBaseline').value);
  saveSettings(s);
  refreshChartLines();
  const th = buildThresholds(s);
  toast(`الحدود اتحدثت: اهتزاز ${th.vib.bc} / ${th.vib.cd} mm/s`);
}

/* ---------------- الوضع ---------------- */
function switchMode(mode) {
  state.mode = mode;
  const chip = $('#modeChip');
  chip.textContent = mode === 'sim' ? 'محاكاة' : 'بيانات حقيقية';
  chip.className = 'chip ' + (mode === 'sim' ? 'chip-sim' : 'chip-live');
  $('#simPanel').style.display = mode === 'sim' ? '' : 'none';
}

/* ---------------- التبويبات ---------------- */
function switchView(name) {
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
  if (name === 'log') renderLog();
  if (name === 'standards') renderStandards();
  if (name === 'diagnostics') renderDiagnostics();
  if (name === 'diagram' && state.diag) highlightFault($('#diagramWrap'), state.diag.faultId, state.diag.overall);
}

/* ---------------- البيانات الحقيقية ---------------- */
function setupLive() {
  const setProto = (p) => {
    state.proto = p;
    $$('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.proto === p));
    $('#fieldUrl').style.display = p === 'serial' ? 'none' : '';
    $('#fieldTopic').style.display = p === 'mqtt' ? '' : 'none';
    $('#fieldBaud').style.display = p === 'serial' ? '' : 'none';
    $('#fieldPoll').style.display = p === 'rest' ? '' : 'none';
    $('#liveUrl').placeholder = p === 'ws' ? 'wss://example.com/ws'
      : p === 'rest' ? 'https://example.com/api/readings'
      : p === 'mqtt' ? 'wss://broker.example.com:8084/mqtt' : '';
  };
  $$('.seg-btn').forEach((b) => b.addEventListener('click', () => setProto(b.dataset.proto)));
  setProto('ws');

  state.live = new LiveSource({
    onSample: (s) => {
      state.liveSample = {
        vib: s.vib, temp: s.temp, current: s.current, rpm: s.rpm,
        crest: s.crest, spectrum: s.spectrum, t: Date.now() / 1000, fault: 'live', severity: 0
      };
    },
    onStatus: (kind, msg) => {
      const el = $('#liveStatus');
      el.textContent = msg;
      el.style.color = kind === 'error' ? 'var(--danger)' : kind === 'open' ? 'var(--ok)' : 'var(--muted)';
    },
    onLog: (text) => {
      const el = $('#liveLog');
      el.textContent = (new Date().toLocaleTimeString('en-GB') + '  ' + text + '\n' + el.textContent).slice(0, 4000);
    }
  });

  $('#btnConnect').addEventListener('click', async () => {
    const cfg = {
      url: $('#liveUrl').value.trim(),
      topic: $('#liveTopic').value.trim(),
      baud: $('#liveBaud').value,
      pollMs: Number($('#livePoll').value)
    };
    switchMode('live');
    await state.live.connect(state.proto, cfg);
    toast('جارٍ استقبال البيانات الحقيقية');
  });
  $('#btnDisconnect').addEventListener('click', () => {
    state.live.disconnect();
    switchMode('sim');
    $('#liveStatus').textContent = 'غير متصل';
    toast('تم قطع الاتصال والرجوع للمحاكاة');
  });
}

/* ---------------- التصدير والمسح ---------------- */
function setupLogTools() {
  $('#logSearch').addEventListener('input', () => renderLog());
  $('#logFilter').addEventListener('change', () => renderLog());
  $('#btnExport').addEventListener('click', () => {
    const csv = logToCSV(loadLog());
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vibraguard-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('تم تصدير السجل');
  });
  $('#btnClearLog').addEventListener('click', () => {
    renderLog(clearLog());
    toast('تم مسح السجل');
  });
}

/* ---------------- بدء التشغيل ---------------- */
function boot() {
  applyTheme(loadTheme());
  buildMetricCards();
  buildFaultButtons();
  buildCharts();
  setupLive();
  setupLogTools();
  mountDiagram($('#diagramWrap'));
  renderLog();

  $('#btnTheme').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
    buildCharts();
    if (state.last) { renderLive(); }
  });

  $('#severity').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    $('#severityVal').textContent = v + '%';
    state.sim.setSeverity(v / 100);
  });

  $('#btnRun').addEventListener('click', (e) => {
    state.running = !state.running;
    e.target.textContent = state.running ? 'إيقاف المحاكاة' : 'تشغيل المحاكاة';
  });

  $('#btnReset').addEventListener('click', () => {
    state.history = [];
    state.sim = new Simulator(RIG);
    state.sim.setFault('healthy');
    $('#severity').value = 0;
    $('#severityVal').textContent = '0%';
    $$('.fault-btn').forEach((x) => x.classList.toggle('active', x.dataset.fault === 'healthy'));
    Object.values(state.charts).forEach((c) => c.clear());
    toast('تم تصفير المحاكاة');
  });

  $$('.tab').forEach((t) => t.addEventListener('click', () => switchView(t.dataset.view)));
  $$('[data-goto]').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.goto)));

  window.addEventListener('resize', () => Object.values(state.charts).forEach((c) => c.resize()));

  tick();
  setInterval(tick, state.settings.intervalMs);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
