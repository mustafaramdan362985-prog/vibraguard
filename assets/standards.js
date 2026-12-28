// VibraGuard — الحدود والمعايير المستخدمة، ومصدر كل رقم.
// كل قيمة هنا مأخوذة من معيار أو مرجع منشور. اللي ملهوش مرجع مكتوب صريح إنه كذلك.

export const SOURCES = {
  iso20816_1: {
    name: 'ISO 20816-1:2016',
    title: 'Mechanical vibration — Measurement and evaluation of machine vibration — Part 1: General guidelines',
    titleAr: 'الاهتزاز الميكانيكي — قياس وتقييم اهتزاز الماكينات — الجزء الأول: إرشادات عامة',
    note: 'الملحق C، الجدول C.1: نطاقات القيم النموذجية لحدود النطاقات A/B و B/C و C/D للأجزاء غير الدوارة عند عدم وجود معيار خاص بالماكينة. المعيار نفسه بيقول إن القيم دي أساس للاتفاق بين المُصنّع والمشتري، ومش مواصفة قبول بحد ذاتها.'
  },
  iso10816_1: {
    name: 'ISO 10816-1:1995 (+Amd 1:2009)',
    title: 'Mechanical vibration — Evaluation of machine vibration by measurements on non-rotating parts — Part 1: General guidelines',
    titleAr: 'تقييم اهتزاز الماكينات من القياس على الأجزاء غير الدوارة — الجزء الأول',
    note: 'الملحق B، الجدول B.1: حدود النطاقات لفئات الماكينات I إلى IV. المعيار ده اتسحب واتستبدل بـ ISO 20816-1، والتعديل الأول (2009) شال الجدول من المعيار. القيم لسه بتتستخدم كمرجع تاريخي شائع.'
  },
  iso20816_3: {
    name: 'ISO 20816-3:2022',
    title: 'Mechanical vibration — Measurement and evaluation of machine vibration — Part 3: Industrial machinery with a power rating above 15 kW and operating speeds between 120 r/min and 30000 r/min',
    titleAr: 'الماكينات الصناعية بقدرة أكبر من 15 كيلوواط وسرعات من 120 إلى 30000 لفة/دقيقة',
    note: 'المجموعة 2 (15–300 كيلوواط أو ارتفاع محور 160–315 مم): أساس صلب 1.4 / 2.8 / 4.5، أساس مرن 2.3 / 4.5 / 7.1. المجموعة 1 (أكبر من 300 كيلوواط): صلب 2.3 / 4.5 / 7.1، مرن 3.5 / 7.1 / 11.0. القيم ماعندها تغيير عن ISO 10816-3:2009 اللي اتستبدل بها.'
  },
  iso1940_1: {
    name: 'ISO 1940-1:2003',
    title: 'Mechanical vibration — Balance quality requirements for rotors in a constant (rigid) state — Part 1: Specification and verification of balance tolerances',
    titleAr: 'متطلبات جودة موازنة الدوارات الجاسئة — الجزء الأول',
    note: 'البند 4.6: عدم الاتزان المتبقي المسموح U_per = 9549 × G × M / n، حيث G درجة جودة الموازنة بالمم/ث، M كتلة الدوار بالكيلوجرام، n السرعة باللفة/دقيقة، والناتج بجرام·مم.'
  },
  iso13373: {
    name: 'ISO 13373-1:2002',
    title: 'Condition monitoring and diagnostics of machines — Vibration condition monitoring — Part 1: General procedures',
    titleAr: 'مراقبة الحالة وتشخيص الماكينات — مراقبة الحالة بالاهتزاز — الجزء الأول: الإجراءات العامة',
    note: 'إجراءات عامة لمراقبة الحالة بالاهتزاز، ومنها استخدام مؤشر القمم (Crest Factor) وقياس الاتجاه الزمني للاهتزاز.'
  },
  iso15243: {
    name: 'ISO 15243:2017',
    title: 'Rolling bearings — Damage and failures — Terms, characteristics and causes',
    titleAr: 'الرولمانات — التلف والأعطال — المصطلحات والخصائص والأسباب',
    note: 'تصنيف أنماط تلف الرولمان وأسبابها، ويُستخدم في خطوات الفحص الموصى بها.'
  },
  skf_temp: {
    name: 'SKF — دليل اختيار الشحم',
    title: 'SKF: Selecting a suitable grease (rolling bearings)',
    titleAr: 'مبادئ اختيار الشحم للرولمانات',
    note: 'الشحوم القياسية حدها العملي الأعلى 100 °C على الحلقة الأسخن؛ وفوق كده الشحم بيحتاج نوع خاص أو تشحيم مركزي. وكذلك صفحة SKF عن الاتزان الحراري: في الظروف العادية درجة حرارة التشغيل بتستقر أقل بكثير من 100 °C.'
  },
  flowserve: {
    name: 'Flowserve — دليل تشغيل مضخات MEN',
    title: 'Flowserve MEN User Instructions (71576288)',
    titleAr: 'تعليمات تشغيل مضخات MEN',
    note: 'البند 5.5.4: يُسجَّل انذار الحرارة على t + (tb − ta) + 5، حيث t حرارة الرولمان المستقرة عند بدء التشغيل، ta الحرارة المحيطة وقتها، tb أقصى حرارة محيطة متوقعة. وفصل التشغيل (Trip) عند 100 °C لتزييت الزيت و105 °C لتزييت الشحم.'
  },
  iec60034_1: {
    name: 'IEC 60034-1',
    title: 'Rotating electrical machines — Part 1: Rating and performance (Table 8 limits of temperature rise)',
    titleAr: 'الآلات الكهربائية الدوارة — الجزء الأول: القدرة والأداء',
    note: 'حدود ارتفاع الحرارة للعضو الثابت: فئة العزل B = 80 كلفن، F = 105 كلفن، H = 125 كلفن (طريقة المقاومة) عند حرارة محيطة مرجعية 40 °C. يعني ملفات فئة F حدها التقريبي 40 + 105 = 145 °C.'
  },
  nema_mg1: {
    name: 'NEMA MG 1',
    title: 'Motors and Generators (service factor definition)',
    titleAr: 'المحركات والمولدات — تعريف معامل الخدمة',
    note: 'معامل الخدمة (Service Factor) مُضاعِف للقدرة المقننة يحدد الحمل المسموح تحت الشروط المذكورة. القيمة الشائعة 1.15، والتيار يزيد بنحو 15% عند استخدامها.'
  },
  none: {
    name: 'لا يوجد حد قياسي',
    title: '',
    titleAr: '',
    note: 'مفيش معيار منشور يحدد حد إنذار للقيمة دي. التطبيق بيعرض القيمة والمرجع الهندسي المتاح (زي سرعة اللوحة) وبيقول بصراحة إن مفيش حد قياسي.'
  }
};

// نطاقات تقييم الاهتزاز (سرعة الاهتزاز RMS بالمم/ث، 10–1000 هرتز، على جسم الرولمان)
export const VIB_CLASSES = [
  {
    id: 'class1',
    label: 'ماكينة صغيرة — حتى 15 كيلوواط',
    labelEn: 'ISO Class I — small machines',
    ab: 0.71, bc: 1.8, cd: 4.5,
    src: 'iso10816_1',
    srcNote: 'ISO 10816-1:1995 Annex B, Table B.1 — الفئة I (ماكينات صغيرة حتى 15 كيلوواط). وهي نفسها الطرف الأدنى لنطاقات ISO 20816-1:2016 Table C.1 (0.71–4.5 / 1.8–9.3 / 4.5–14.7).'
  },
  {
    id: 'class2',
    label: 'ماكينة متوسطة — 15 إلى 75 كيلوواط',
    labelEn: 'ISO Class II — medium machines',
    ab: 1.12, bc: 2.8, cd: 7.1,
    src: 'iso10816_1',
    srcNote: 'ISO 10816-1:1995 Annex B, Table B.1 — الفئة II.'
  },
  {
    id: 'class3',
    label: 'ماكينة كبيرة — أساس صلب',
    labelEn: 'ISO Class III — large, rigid foundation',
    ab: 1.8, bc: 4.5, cd: 11.2,
    src: 'iso10816_1',
    srcNote: 'ISO 10816-1:1995 Annex B, Table B.1 — الفئة III.'
  },
  {
    id: 'class4',
    label: 'ماكينة كبيرة — أساس مرن',
    labelEn: 'ISO Class IV — large, flexible foundation',
    ab: 2.8, bc: 7.1, cd: 18.0,
    src: 'iso10816_1',
    srcNote: 'ISO 10816-1:1995 Annex B, Table B.1 — الفئة IV.'
  },
  {
    id: 'g2rigid',
    label: 'صناعي 15–300 كيلوواط — أساس صلب',
    labelEn: 'ISO 20816-3 Group 2, rigid',
    ab: 1.4, bc: 2.8, cd: 4.5,
    src: 'iso20816_3',
    srcNote: 'ISO 20816-3:2022 — المجموعة 2 (15–300 كيلوواط)، أساس صلب.'
  },
  {
    id: 'g2flex',
    label: 'صناعي 15–300 كيلوواط — أساس مرن',
    labelEn: 'ISO 20816-3 Group 2, flexible',
    ab: 2.3, bc: 4.5, cd: 7.1,
    src: 'iso20816_3',
    srcNote: 'ISO 20816-3:2022 — المجموعة 2 (15–300 كيلوواط)، أساس مرن.'
  },
  {
    id: 'g1rigid',
    label: 'كبير — أكثر من 300 كيلوواط، أساس صلب',
    labelEn: 'ISO 20816-3 Group 1, rigid',
    ab: 2.3, bc: 4.5, cd: 7.1,
    src: 'iso20816_3',
    srcNote: 'ISO 20816-3:2022 — المجموعة 1 (أكبر من 300 كيلوواط)، أساس صلب.'
  },
  {
    id: 'g1flex',
    label: 'كبير — أكثر من 300 كيلوواط، أساس مرن',
    labelEn: 'ISO 20816-3 Group 1, flexible',
    ab: 3.5, bc: 7.1, cd: 11.0,
    src: 'iso20816_3',
    srcNote: 'ISO 20816-3:2022 — المجموعة 1 (أكبر من 300 كيلوواط)، أساس مرن.'
  }
];

export const FAULTS = [
  { id: 'healthy',   ar: 'سليم',            en: 'Healthy',        hint: 'تشغيل طبيعي' },
  { id: 'bearing',   ar: 'تآكل رولمان بلي', en: 'Bearing Wear',   hint: 'ترددات عيوب الرولمان' },
  { id: 'unbalance', ar: 'عدم اتزان',       en: 'Unbalance',      hint: 'سيادة التردد 1X' },
  { id: 'overheat',  ar: 'سخونة زائدة',     en: 'Overheating',    hint: 'ضعف التبريد' },
  { id: 'overload',  ar: 'حمل زائد',        en: 'Overload',       hint: 'تيار عالي وانزلاق' }
];

// ثوابت المحاكاة الفيزيائية (بيانات اللوحة الافتراضية)
export const RIG = {
  poles: 4,
  lineHz: 50,
  ratedRpm: 1450,
  syncRpm: 1500,
  ratedCurrent: 3.4,     // أمبير — من لوحة بيانات محرك 1.5 كيلوواط نموذجي
  noLoadCurrent: 1.6,
  ambient: 35,           // حرارة الورشة الافتراضية °C
  ambientMax: 45,        // أقصى حرارة محيطة متوقعة °C (لمعادلة Flowserve)
  baselineTemp: 48,      // حرارة جسم الرولمان المستقرة في الحالة السليمة °C
  rotorMassKg: 5,
  supportMassKg: 15,
  supportHz: 35,         // تردد أول طبيعي للحامل
  damping: 0.06,
  balanceGrade: 6.3,     // ISO 1940-1 G6.3
  bearing: { balls: 9, ballDia: 7.94, pitchDia: 39.04, contactAngle: 0 } // رولمان 6205 نموذجي
};
