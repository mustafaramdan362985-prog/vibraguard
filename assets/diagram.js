// VibraGuard — المخطط التفاعلي للماكينة: يوضّح الجزء المسؤول عن العطل.

const PARTS = {
  bearing: {
    ar: 'رولمان بلي',
    en: 'Rolling Bearing',
    desc: 'الرولمان هو أول حاجة بتتأثر بالتآكل والتشحيم. عيبه بيبان في مؤشر القمم وترددات BPFO/BPFI، وبيرفع الحرارة تدريجياً.'
  },
  shaft: {
    ar: 'العمود',
    en: 'Shaft',
    desc: 'العمود بينقل الحركة. عدم الاتزان والانحناء بيخلّوا الاهتزاز عند التردد 1X هو المسيطر، وده بيزود الحمل على الرولمانات.'
  },
  winding: {
    ar: 'ملفات العضو الثابت',
    en: 'Stator Windings',
    desc: 'الملفات هي مصدر العزم. السخونة الزائدة أو الحمل الزائد بيرفعوا حرارتها، وحدود IEC 60034-1 بتحدد أقصى ارتفاع مسموح.'
  },
  rotor: {
    ar: 'العضو الدوار',
    en: 'Rotor',
    desc: 'الدوار بيلف جوه الملفات. الانزلاق بيزيد مع الحمل، فالسرعة بتقل شوية لما الحمل يزيد — ودي علامة الحمل الزائد.'
  },
  fan: {
    ar: 'مروحة التبريد',
    en: 'Cooling Fan',
    desc: 'المروحة بتطرد الحرارة. انسدادها أو تلفها هو السبب الأشهر لارتفاع الحرارة مع ثبات باقي القراءات.'
  },
  housing: {
    ar: 'جسم الماكينة',
    en: 'Housing',
    desc: 'الجسم بيحمل كل الأجزاء. القياس المعياري للاهتزاز (ISO 20816) بيتاخد على جسم الرولمان أو جسم الماكينة، مش على العمود.'
  }
};

const SVG = `
<svg viewBox="0 0 400 210" class="machine-svg" role="img" aria-label="مخطط الماكينة">
  <defs>
    <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1c2c47"/><stop offset="1" stop-color="#101c30"/>
    </linearGradient>
    <linearGradient id="copper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7a5a2a"/><stop offset="1" stop-color="#4a3418"/>
    </linearGradient>
  </defs>

  <!-- قاعدة -->
  <rect x="30" y="176" width="340" height="10" rx="4" class="base"/>

  <!-- الجسم -->
  <g class="part" data-part="housing">
    <rect x="52" y="46" width="296" height="128" rx="14" class="housing"/>
  </g>

  <!-- المروحة -->
  <g class="part" data-part="fan">
    <circle cx="40" cy="110" r="20" class="fan-ring"/>
    <g class="fan-blades">
      <path d="M40 92 L40 128 M22 110 L58 110 M27 97 L53 123 M53 97 L27 123" class="fan-blade"/>
    </g>
  </g>

  <!-- العمود -->
  <g class="part" data-part="shaft">
    <rect x="24" y="104" width="352" height="12" rx="5" class="shaft"/>
  </g>

  <!-- العضو الدوار -->
  <g class="part" data-part="rotor">
    <rect x="150" y="86" width="120" height="48" rx="8" class="rotor"/>
    <path d="M158 92 L158 128 M262 92 L262 128" class="rotor-line"/>
  </g>

  <!-- الملفات -->
  <g class="part" data-part="winding">
    <rect x="100" y="56" width="200" height="26" rx="6" class="winding"/>
    <rect x="100" y="138" width="200" height="26" rx="6" class="winding"/>
    <path d="M112 56 v26 M132 56 v26 M152 56 v26 M172 56 v26 M192 56 v26 M212 56 v26 M232 56 v26 M252 56 v26 M272 56 v26 M292 56 v26" class="slot"/>
    <path d="M112 138 v26 M132 138 v26 M152 138 v26 M172 138 v26 M192 138 v26 M212 138 v26 M232 138 v26 M252 138 v26 M272 138 v26 M292 138 v26" class="slot"/>
  </g>

  <!-- الرولمانات -->
  <g class="part" data-part="bearing">
    <circle cx="118" cy="110" r="19" class="bearing"/>
    <circle cx="118" cy="110" r="9" class="bearing-core"/>
    <circle cx="298" cy="110" r="19" class="bearing"/>
    <circle cx="298" cy="110" r="9" class="bearing-core"/>
  </g>

  <text x="300" y="196" class="svg-label">الرولمان</text>
  <text x="212" y="196" class="svg-label">العضو الدوار</text>
  <text x="140" y="196" class="svg-label">الملفات</text>
  <text x="70" y="196" class="svg-label">المروحة</text>
</svg>`;

export function mountDiagram(container) {
  container.innerHTML = `
    ${SVG}
    <div class="diagram-info" id="diagramInfo">
      <div class="di-ar">اضغط على أي جزء في المخطط</div>
      <div class="di-en">Tap a part of the machine</div>
      <p>الأجزاء اللي فيها مشكلة بتتلوّن حسب العطل اللي التشخيص رجّحه.</p>
    </div>
    <div class="diagram-legend">
      <span><i class="dot ok"></i>سليم</span>
      <span><i class="dot warn"></i>تحذير</span>
      <span><i class="dot danger"></i>خطر</span>
    </div>`;

  container.addEventListener('click', (e) => {
    const g = e.target.closest('.part');
    if (!g) return;
    const key = g.dataset.part;
    const p = PARTS[key];
    if (!p) return;
    container.querySelectorAll('.part').forEach((x) => x.classList.remove('selected'));
    g.classList.add('selected');
    const info = container.querySelector('#diagramInfo');
    info.innerHTML = `<div class="di-ar">${p.ar}</div><div class="di-en">${p.en}</div><p>${p.desc}</p>`;
  });
}

/** يلوّن الأجزاء المسؤولة عن العطل الحالي. */
export function highlightFault(container, faultId, state) {
  const svg = container.querySelector('svg');
  if (!svg) return;
  svg.querySelectorAll('.part').forEach((g) => g.classList.remove('hl-warn', 'hl-danger'));
  const map = {
    bearing: ['bearing'],
    unbalance: ['shaft', 'rotor'],
    overheat: ['winding', 'fan'],
    overload: ['winding', 'rotor']
  };
  const parts = map[faultId];
  if (!parts) return;
  parts.forEach((k) => {
    const g = svg.querySelector(`.part[data-part="${k}"]`);
    if (g) g.classList.add(state === 'danger' ? 'hl-danger' : 'hl-warn');
  });
}
