import {Simulator} from './assets/physics.js';
import {diagnose, buildThresholds} from './assets/diagnostics.js';
const th = buildThresholds({vibClass:'class1'});
console.log('thresholds', JSON.stringify({vib:th.vib, tempWarn:th.temp.warn, tempDanger:th.temp.danger, curWarn:th.current.warn, curDanger:th.current.danger}));
for (const fault of ['healthy','bearing','unbalance','overheat','overload']) {
  for (const sev of [0, 0.5, 1]) {
    const sim = new Simulator();
    sim.setFault(fault); sim.setSeverity(sev);
    let s; for (let i=0;i<400;i++) s = sim.step(1);
    const d = diagnose(s, {vibClass:'class1'}, []);
    console.log(fault.padEnd(10), 'sev', sev, '| vib', s.vib.toFixed(2), 'temp', s.temp.toFixed(1), 'cur', s.current.toFixed(2), 'rpm', s.rpm.toFixed(0), 'crest', s.crest.toFixed(1),
      '| zone', d.zone, 'health', d.health, 'fault', d.faultId, (d.confidence*100).toFixed(0)+'%');
  }
}
