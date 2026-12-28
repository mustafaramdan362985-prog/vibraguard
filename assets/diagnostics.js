// VibraGuard — محرك التشخيص: النطاقات، نسبة الصحة، العمر المتبقي، نوع العطل.

import { RIG, VIB_CLASSES } from './standards.js?v=20261228d';

/** الحدود الفعلية المستخدمة، ومصدر كل حد. */
export function buildThresholds(s = {}) {
  const cls = VIB_CLASSES.find((c) => c.id === s.vibClass) || VIB_CLASSES[0];
  const ambient = s.ambient ?? RIG.ambient;
  const ambientMax = s.ambientMax ?? RIG.ambientMax;
  const baseline = s.baselineTemp ?? RIG.baselineTemp;
  const rated = s.ratedCurrent ?? RIG.ratedCurrent;
  return {
    cls,
    vib: { ab: cls.ab, bc: cls.bc, cd: cls.cd },
    // Flowserve MEN 5.5.4: alarm = t + (tb - ta) + 5
    temp: { warn: baseline + (ambientMax - ambient) + 5, danger: 100, baseline },
    // NEMA MG 1: service factor 1.15 على التيار المقنن من لوحة البيانات
    current: { warn: rated, danger: rated * 1.15, rated },
    rpm: { rated: s.ratedRpm ?? RIG.ratedRpm, warn: null }
  };
}

export const ZONE_LABEL = { A: 'نطاق A', B: 'نطاق B', C: 'نطاق C', D: 'نطاق D' };
export const ZONE_MEANING = {
  A: 'ماكينة جديدة أو ممتازة',
  B: 'مقبول للتشغيل المستمر',
  C: 'غير مناسب للتشغيل المستمر — صيانة قريباً',
  D: 'خطير — ممكن يتسبب في تلف'
};

export function vibZone(v, t) {
  if (v < t.ab) return 'A';
  if (v < t.bc) return 'B';
  if (v < t.cd) return 'C';
  return 'D';
}
const stateOfZone = (z) => (z === 'A' || z === 'B' ? 'ok' : z === 'C' ? 'warn' : 'danger');

export function tempState(T, t) {
  if (T < t.warn) return 'ok';
  if (T < t.danger) return 'warn';
  return 'danger';
}
export function currentState(I, t) {
  if (I <= t.warn) return 'ok';
  if (I <= t.danger) return 'warn';
  return 'danger';
}

/** نسبة صحة حسابية 0–100 (مؤشر داخلي، مش معيار). */
export function healthScore(s, th) {
  const v = s.vib;
  let vibPen;
  if (v <= th.vib.ab) vibPen = (v / th.vib.ab) * 3;
  else if (v <= th.vib.bc) vibPen = 3 + (12 * (v - th.vib.ab)) / (th.vib.bc - th.vib.ab);
  else if (v <= th.vib.cd) vibPen = 15 + (15 * (v - th.vib.bc)) / (th.vib.cd - th.vib.bc);
  else vibPen = 30 + Math.min(10, 10 * (v / th.vib.cd - 1));

  const b = th.temp.baseline;
  let tempPen;
  if (s.temp <= b) tempPen = 0;
  else if (s.temp <= th.temp.warn) tempPen = (12 * (s.temp - b)) / (th.temp.warn - b);
  else if (s.temp <= th.temp.danger) tempPen = 12 + (13 * (s.temp - th.temp.warn)) / (th.temp.danger - th.temp.warn);
  else tempPen = 25 + Math.min(8, (s.temp - th.temp.danger) / 4);

  const ratio = s.current / th.current.rated;
  let curPen = 0;
  if (ratio > 1.0) curPen = Math.min(15, ((ratio - 1.0) / 0.15) * 15);
  if (ratio > 1.15) curPen = 15 + Math.min(10, ((ratio - 1.15) / 0.3) * 10);

  const crestPen = Math.max(0, Math.min(15, ((s.crest - 3) / 6.5) * 15));

  const health = Math.max(0, Math.min(100, 100 - (vibPen + tempPen + curPen + crestPen)));
  return { health, parts: { vibPen, tempPen, curPen, crestPen } };
}

/** استخراج المؤشرات (خصائص) من القراءة. */
export function features(s, th) {
  const sp = s.spectrum || null;
  const power = sp
    ? Object.entries(sp)
        .filter(([k]) => k !== 'broadband')
        .reduce((a, [, v]) => a + (v * v) / 2, 0) + sp.broadband ** 2
    : null;
  const share = (v) => (power ? (v * v) / 2 / power : null);
  return {
    hasSpectrum: !!sp,
    x1Share: sp ? share(sp.x1) : null,
    bpfoShare: sp ? share(sp.bpfo) : null,
    bpfiShare: sp ? share(sp.bpfi) : null,
    crestNorm: Math.max(0, Math.min(1, (s.crest - 3) / 6.5)),
    vibNorm: Math.max(0, Math.min(1, (s.vib - th.vib.ab) / (th.vib.cd - th.vib.ab))),
    tempNorm: Math.max(0, Math.min(1, (s.temp - th.temp.baseline) / 35)),
    currentNorm: Math.max(0, Math.min(1, (s.current / th.current.rated - 1.0) / 0.3)),
    slipNorm: Math.max(0, Math.min(1, (RIG.syncRpm - s.rpm) / (RIG.syncRpm * 0.06)))
  };
}

const FAULT_AR = {
  healthy: 'سليم',
  bearing: 'تآكل رولمان بلي',
  unbalance: 'عدم اتزان',
  overheat: 'سخونة زائدة',
  overload: 'حمل زائد'
};
export const faultName = (id) => FAULT_AR[id] || id;

/** ترجيح نوع العطل من المؤشرات (نموذج قواعد، مش شبكة عصبية). */
export function classify(s, th) {
  const f = features(s, th);
  const zone = vibZone(s.vib, th.vib);
  const tSt = tempState(s.temp, th.temp);
  const cSt = currentState(s.current, th.current);
  const abnormal = zone === 'C' || zone === 'D' || tSt !== 'ok' || cSt !== 'ok' || s.crest > 5;

  const x1N = f.x1Share === null ? 0 : Math.max(0, Math.min(1, (f.x1Share - 0.55) / 0.35));
  const bpfoN = f.bpfoShare === null ? 0 : Math.max(0, Math.min(1, (f.bpfoShare - 0.06) / 0.30));
  const bpfiN = f.bpfiShare === null ? 0 : Math.max(0, Math.min(1, (f.bpfiShare - 0.03) / 0.20));

  const scores = {
    bearing: 0.45 * bpfoN + 0.2 * bpfiN + 0.35 * f.crestNorm + 0.15 * f.tempNorm,
    unbalance: 0.55 * x1N + 0.45 * f.vibNorm,
    overheat: 0.8 * f.tempNorm + 0.15 * f.currentNorm,
    overload: 0.65 * f.currentNorm + 0.3 * f.slipNorm + 0.1 * f.tempNorm
  };
  if (!f.hasSpectrum) {
    scores.bearing = 0.45 * f.crestNorm + 0.35 * f.vibNorm + 0.2 * f.tempNorm;
    scores.unbalance = 0.75 * f.vibNorm + 0.15 * f.crestNorm;
  }
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const probs = {};
  for (const k of Object.keys(scores)) probs[k] = total > 0 ? scores[k] / total : 0;
  const best = Object.entries(probs).sort((a, b) => b[1] - a[1])[0];

  if (!abnormal) {
    return { probs, best: 'healthy', confidence: 1, healthy: true, features: f };
  }
  return { probs, best: best[0], confidence: best[1], healthy: false, features: f };
}

/** العمر المتبقي: انحدار خطي على نسبة الصحة في آخر النافذة. */
export function estimateRUL(history, th) {
  const pts = history.filter((h) => typeof h.health === 'number');
  if (pts.length < 12) return { text: '—', detail: 'محتاج 12 قراءة على الأقل لتقدير الاتجاه.' };
  const n = pts.length;
  const xs = pts.map((_, i) => i);
  const ys = pts.map((p) => p.health);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const last6 = ys.slice(-6);
  const spread6 = Math.max(...last6) - Math.min(...last6);
  if (last6.length >= 5 && spread6 < 2.5) {
    return {
      text: `مستقر عند ${Math.round(ys[ys.length - 1])}%`,
      detail: 'نسبة الصحة ثابتة في آخر القراءات عند المستوى ده. لو المستوى منخفض، المشكلة موجودة لكن مابتتدهورش دلوقتي — راجع التشخيص.'
    };
  }
  const recent = ys.slice(-12);
  const drop = recent.length >= 2 ? Math.max(...recent) - recent[recent.length - 1] : 0;
  if (drop >= 10) {
    return { text: 'تدهور مفاجئ', detail: 'نسبة الصحة نزلت بسرعة في آخر قراءات — الحالة تغيّرت مش تدريجياً، راجع التشخيص فوراً بدل انتظار اتجاه طويل المدى.' };
  }
  const slope = den ? num / den : 0; // نقطة صحة لكل قراءة
  if (slope > -0.02) return { text: 'مستقر', detail: 'نسبة الصحة ثابتة أو بتتحسن في آخر النافذة.' };
  const current = ys[n - 1];
  const toWarn = (current - 60) / -slope;
  const toDanger = (current - 30) / -slope;
  const fmt = (samples) => {
    const sec = samples; // قراءة كل ثانية افتراضياً
    if (sec < 90) return `${Math.round(sec)} ثانية`;
    if (sec < 5400) return `${Math.round(sec / 60)} دقيقة`;
    return `${(sec / 3600).toFixed(1)} ساعة`;
  };
  return {
    text: toDanger > 0 && toDanger < 1e6 ? fmt(toDanger) : 'غير محدد',
    detail: `تقدير خطي: الوصول لحد التحذير (60%) بعد ${toWarn > 0 ? fmt(toWarn) : '—'}. محسوب من ميل نسبة الصحة، ومش تنبؤ معتمد.`
  };
}

/** الأدلة المعروضة في جدول التشخيص. */
export function evidenceRows(s, th) {
  const zone = vibZone(s.vib, th.vib);
  const tState = tempState(s.temp, th.temp);
  const cState = currentState(s.current, th.current);
  const rows = [
    {
      name: 'سرعة الاهتزاز / Vibration Velocity',
      value: `${s.vib.toFixed(2)} mm/s RMS`,
      ref: `ISO: A/B ${th.vib.ab} · B/C ${th.vib.bc} · C/D ${th.vib.cd}`,
      state: stateOfZone(zone),
      tag: `${ZONE_LABEL[zone]} — ${ZONE_MEANING[zone]}`
    },
    {
      name: 'مؤشر القمم / Crest Factor',
      value: s.crest.toFixed(2),
      ref: 'مؤشر مساعد (ISO 13373-1) — مش حد معياري',
      state: s.crest > 5 ? 'warn' : 'ok',
      tag: s.crest > 5 ? 'قمم عالية: احتمال عيب رولمان' : 'طبيعي'
    },
    {
      name: 'حرارة جسم الرولمان / Bearing Temperature',
      value: `${s.temp.toFixed(1)} °C`,
      ref: `تحذير ${th.temp.warn.toFixed(0)} °C (Flowserve) · خطر ${th.temp.danger} °C (SKF)`,
      state: tState,
      tag: tState === 'ok' ? 'داخل الحد' : tState === 'warn' ? 'تحذير' : 'خطر'
    },
    {
      name: 'التيار المسحوب / Motor Current',
      value: `${s.current.toFixed(2)} A`,
      ref: `مقنن ${th.current.rated} A · خطر ${th.current.danger.toFixed(2)} A (NEMA MG 1, SF 1.15)`,
      state: cState,
      tag: cState === 'ok' ? 'داخل الحد' : cState === 'warn' ? 'عند المقنن' : 'حمل زائد'
    },
    {
      name: 'السرعة / Rotational Speed',
      value: `${Math.round(s.rpm)} RPM`,
      ref: `سرعة اللوحة ${th.rpm.rated} RPM — لا يوجد حد إنذار قياسي`,
      state: 'na',
      tag: 'للمتابعة فقط'
    }
  ];
  return rows;
}

export const ACTIONS = {
  bearing: [
    'افحص التشحيم: النوع والكمية والتلوث، وقارن بمواصفة الشحم المطلوبة.',
    'خد قياس طيف اهتزاز عند ترددات عيوب الرولمان (BPFO/BPFI/BSF) للتأكيد.',
    'افحص الرولمان بصرياً وسمعياً، وصنّف التلف حسب ISO 15243 (تقشير، خدوش، تلوث).',
    'لو الترددات واضحة ومتزايدة: استبدل الرولمان قبل التشغيل المستمر.'
  ],
  unbalance: [
    'اعمل موازنة للدوار وفق ISO 1940-1 بدرجة G6.3 للمحركات الصغيرة.',
    'افحص تراكم أوساخ أو تلف في المروحة/المروحة المبردة على العمود.',
    'افحص استقامة العمود وعدم وجود انحناء أو تلف في القارنة.',
    'أعد القياس بعد الموازنة وسجّل الفرق في السجل.'
  ],
  overheat: [
    'افحص التهوية: مروحة التبريد، شبكات السحب، وانسداد زعانف التبريد.',
    'تحقق من الحرارة المحيطة وحرارة جسم المحرك مقارنة بالتشغيل الطبيعي.',
    'افحص التشحيم: زيادة الشحم أو نقصه الاتنين بيرفعوا الحرارة.',
    'قِس مقاومة العزل للملفات لو الحرارة مستمرة فوق الحد.'
  ],
  overload: [
    'قارن التيار بلوحة بيانات المحرك (التيار المقنن ومعامل الخدمة).',
    'افحص سبب الحمل الزائد: انحشار ميكانيكي، سحب من الحمل المدفوع، أو حمل أعلى من التصميم.',
    'راجع إعدادات الحماية الحرارية والقاطع حسب التيار المقنن.',
    'قلل الحمل أو كبّر المحرك لو الحمل الزائد تشغيلي ودائم.'
  ],
  healthy: [
    'استمر في المتابعة الدورية وسجّل القراءات.',
    'خد قراءة مرجعية (Baseline) في نفس ظروف التشغيل للمقارنة بعد كده.',
    'راجع التشحيم حسب جدول الصيانة الوقائية.'
  ]
};

export function diagnose(sample, settings, history) {
  const th = buildThresholds(settings);
  const hs = healthScore(sample, th);
  const cls = classify(sample, th);
  const zone = vibZone(sample.vib, th.vib);
  const tState = tempState(sample.temp, th.temp);
  const cState = currentState(sample.current, th.current);
  const overall = [stateOfZone(zone), tState, cState].includes('danger')
    ? 'danger'
    : [stateOfZone(zone), tState, cState].includes('warn') ? 'warn' : 'ok';
  const faultId = cls.healthy ? 'healthy' : cls.best;
  return {
    th,
    health: Math.round(hs.health),
    parts: hs.parts,
    zone,
    zoneState: stateOfZone(zone),
    tempState: tState,
    currentState: cState,
    overall,
    faultId,
    confidence: cls.healthy ? 1 - cls.confidence : cls.confidence,
    probs: cls.probs,
    features: cls.features,
    rul: estimateRUL(history, th),
    evidence: evidenceRows(sample, th),
    actions: ACTIONS[faultId] || ACTIONS.healthy
  };
}
