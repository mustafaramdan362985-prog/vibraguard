// VibraGuard — محاكاة فيزيائية لأعراض الأعطال.
// المنطق: نموذج كتلة-زنبرك-مخمد بدرجة حرية واحدة للاستجابة الاهتزازية،
// وترددات عيوب الرولمان من هندسة الرولمان، ونموذج حراري من الرتبة الأولى.

import { RIG } from './standards.js?v=20261228c';

/** ترددات عيوب الرولمان (هرتز) من هندسة الرولمان والسرعة. */
export function bearingFreqs(rpm, b = RIG.bearing) {
  const fr = rpm / 60;
  const r = b.ballDia / b.pitchDia;
  const ca = Math.cos((b.contactAngle * Math.PI) / 180);
  const n = b.balls;
  return {
    fr,
    ftf: (fr / 2) * (1 - r * ca),
    bpfo: (n / 2) * fr * (1 - r * ca),
    bpfi: (n / 2) * fr * (1 + r * ca),
    bsf: (b.pitchDia / (2 * b.ballDia)) * fr * (1 - (r * ca) ** 2)
  };
}

/** عدم الاتزان المسموح U_per بالجرام·مم — ISO 1940-1 البند 4.6 */
export function permissibleUnbalance(grade, massKg, rpm) {
  return (9549 * grade * massKg) / rpm;
}

/** مضاعف الاستجابة الديناميكية لنظام درجة حرية واحدة. */
function amplification(f, fn, zeta) {
  const r = f / fn;
  return 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
}

const rand = (spread) => 1 + (Math.random() * 2 - 1) * spread;

export class Simulator {
  constructor(cfg = RIG) {
    this.cfg = cfg;
    this.fault = 'healthy';
    this.severity = 0;
    this.running = true;
    this.temp = cfg.baselineTemp;
    this.t = 0;
    this.uPer = permissibleUnbalance(cfg.balanceGrade, cfg.rotorMassKg, cfg.ratedRpm);
  }

  setFault(id) { this.fault = id; }
  setSeverity(s) { this.severity = Math.max(0, Math.min(1, s)); }

  /** الحالة اللحظية بدون تقدّم زمني (لإعادة الرسم). */
  snapshot() { return this._sample(0); }

  step(dt) {
    this.t += dt;
    return this._sample(dt);
  }

  _sample(dt) {
    const c = this.cfg;
    const s = this.severity;
    const sBearing = this.fault === 'bearing' ? s : 0;
    const sUnb = this.fault === 'unbalance' ? s : 0;
    const sHeat = this.fault === 'overheat' ? s : 0;
    const sLoad = this.fault === 'overload' ? s : 0;

    // ---- السرعة والانزلاق: محرك حثي، الانزلاق يزيد مع الحمل ----
    const load = 1 + 0.7 * sLoad;
    const slipRated = (c.syncRpm - c.ratedRpm) / c.syncRpm;
    const rpm = c.syncRpm * (1 - slipRated * load);

    // ---- التيار: خطي تقريباً مع الحمل، مع زيادة بسيطة عند السخونة ----
    const current = c.noLoadCurrent + (c.ratedCurrent - c.noLoadCurrent) * load + 0.06 * sHeat;

    // ---- الاهتزاز: مجموع مركبات سرعة (قيمة عظمى مم/ث) ثم RMS كلي ----
    const f = bearingFreqs(rpm, c.bearing);
    const A = amplification(f.fr, c.supportHz, c.damping);
    const U = this.uPer * (0.1 + 2.5 * sUnb);               // جرام·مم
    const v1x = ((U / 1e6) * 2 * Math.PI * f.fr / c.supportMassKg) * A * 1000; // مم/ث قيمة عظمى
    const comp = {
      x1: Math.max(0.05, v1x),
      x2: 0.12 + 0.25 * sUnb,
      bpfo: 0.16 + 4.0 * sBearing,
      bpfi: 0.10 + 2.2 * sBearing,
      line2: 0.08 + 0.04 * sHeat + 0.05 * sLoad
    };
    const broadband = 0.18 + 0.30 * sBearing + 0.08 * sUnb + 0.05 * sLoad;
    const power = Object.values(comp).reduce((a, v) => a + (v * v) / 2, 0) + broadband * broadband;
    const vib = Math.sqrt(power) * rand(0.012);

    // مؤشر القمم: يرتفع مع عيوب الرولمان (نبضات صدمية)
    const crest = (3.0 + 6.5 * sBearing) * rand(0.02);

    // ---- الحرارة: نموذج من الرتبة الأولى ----
    const baseRise = c.baselineTemp - c.ambient;
    const target = c.ambient + baseRise * (current / c.ratedCurrent) ** 2
      + 16 * sBearing + 55 * sHeat;
    if (dt > 0) this.temp += (target - this.temp) * (1 - Math.exp(-dt / 120));
    const temp = this.temp * rand(0.004);

    return {
      t: this.t,
      vib,
      crest,
      temp,
      current,
      rpm,
      spectrum: { ...comp, broadband },
      freqs: f,
      fault: this.fault,
      severity: this.severity
    };
  }
}
