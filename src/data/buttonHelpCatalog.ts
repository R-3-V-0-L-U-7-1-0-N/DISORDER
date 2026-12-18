import { Lang } from '../engine/types';

export interface ButtonHelpEntry {
  id: string;
  categoryAr: string;
  categoryEn: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  costOrRuleAr?: string;
  costOrRuleEn?: string;
  tipAr?: string;
  tipEn?: string;
}

/** DOM-free structural interface so tsconfig.server.json (lib: ES2023) compiles src/data cleanly. */
export interface InspectableElement {
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  textContent: string | null;
  disabled?: boolean;
}

export interface HoldInspectSnapshot {
  title: string;
  category: string;
  description: string;
  costOrRule?: string;
  tip?: string;
  isDisabled: boolean;
  lockReason?: string;
  rawLabel: string;
}

export const BUTTON_HELP_CATALOG: Record<string, ButtonHelpEntry> = {
  war_assassination: {
    id: 'war_assassination',
    categoryAr: 'الحرب والاغتيال',
    categoryEn: 'War & Assassination',
    titleAr: 'اغتيال مباشر / عقد اغتيال عن بُعد',
    titleEn: 'Direct / Remote Assassination Contract',
    descAr:
      'محاولة تصفية الدون نهائيًا وإخراجه من الخريطة. إذا كنت في مدينته (أو لك مخزن فيها) تُنفَّذ كاغتيال مباشر، وإذا كان بعيدًا تُنفَّذ كـ «عقد عن بُعد» فور كشف موقعه بالاستطلاع أو مخبر كارتيل (Intel Lv.2+).',
    descEn:
      'Permanently eliminates a Don from the map. Runs as a Direct Hit if you share their city/Stash, or as a Remote Hit Contract anywhere on the atlas once their location is locked via Recon or Cartel Mole (Intel Lv.2+).',
    costOrRuleAr: 'التكلفة نسبية (4.5%–8% من ثروة الهدف + 1%–2% من ثروتك) • 3+ مقاتلين • قناصة .50 Cal تمنح +18% قوة.',
    costOrRuleEn: 'Ratio-scaled (4.5%–8% target NW + 1%–2% your NW) • 3+ fighters • Loaded .50 Cal Sniper grants +18% FP.',
    tipAr: 'النجاة من محاولة اغتيال ضدك تفتح نافذة «رد اغتيال» (+12% فرصة و+90 شرف) لمدة 5 أيام!',
    tipEn: 'Surviving an AI hit unlocks a 5-day Counter-Hit window (+12% odds & +90 Honor)!',
  },
  war_blood_alliance: {
    id: 'war_blood_alliance',
    categoryAr: 'التحالفات والدبلوماسية',
    categoryEn: 'Alliances & Diplomacy',
    titleAr: 'عقد تحالف دم (Blood Alliance)',
    titleEn: 'Forge Blood Alliance',
    descAr:
      'يُنشئ تحالفًا استراتيجيًا رسميًا (بحد أقصى حليفان لكل عائلة): يمنحك استخبارات Lv.3 كاملة تلقائيًا وفتح «نداء الدم (Call to Arms)» لإدخال حليفك حروبك مجانًا.',
    descEn:
      'Forms a formal strategic alliance (max 2 per family): grants automatic Lv.3 Intel and free Call to Arms to bring your ally into your wars.',
    costOrRuleAr: '2.5% من الثروة المشتركة وعلاقة 45+ — تنخفض إلى علاقة 25+ وخصم 50% عند وجود «عدو مشترك»!',
    costOrRuleEn: '2.5% of combined Net Worth & 45+ relation — drops to 25+ relation & 50% discount with a Common Enemy!',
    tipAr: 'الوقوف مع حليفك عند استدعائك يمنحك +65 شرف، بينما التخلّي عنه يوسمك بالغادر (Oathbreaker) 20 يومًا.',
    tipEn: 'Honoring an ally Call to Arms awards +65 Honor; abandoning marks you Oathbreaker for 20d.',
  },
  war_break_alliance: {
    id: 'war_break_alliance',
    categoryAr: 'التحالفات والدبلوماسية',
    categoryEn: 'Alliances & Diplomacy',
    titleAr: 'فسخ تحالف الدم',
    titleEn: 'Break Blood Alliance',
    descAr: 'يُنهي تحالف الدم رسميًا مع هذا الدون ويحرّر مقعد تحالف جديد.',
    descEn: 'Dissolves your active Blood Alliance with this Don and frees an alliance slot.',
    costOrRuleAr: 'العقوبة: -45 علاقة، -100 سمعة سفلية، ووصمة غادر (Oathbreaker) 12 يومًا.',
    costOrRuleEn: 'Penalty: -45 relation, -100 Standing & 12d Oathbreaker mark.',
  },
  war_call_ally: {
    id: 'war_call_ally',
    categoryAr: 'التحالفات والدبلوماسية',
    categoryEn: 'Alliances & Diplomacy',
    titleAr: 'نداء الدم — استدعاء الحليف للحرب',
    titleEn: 'Call Blood Ally to Arms',
    descAr: 'يستدعي حليفك في الدم لدخول حربك الحالية مجانًا وفتح جبهة ثانية حية ضد خصمك في War Theater 2.0.',
    descEn: 'Summons your Blood Ally into your active war for FREE, opening a live second front in War Theater 2.0.',
    costOrRuleAr: 'مجاني لحلفاء الدم (يشترط ألا يكون حليفك متحالفًا أيضًا مع عدوك).',
    costOrRuleEn: 'Free for Blood Allies (ally cannot also be allied to your target).',
  },
  war_don_recon: {
    id: 'war_don_recon',
    categoryAr: 'الاستخبارات وضباب الحرب',
    categoryEn: 'Intel & Fog of War',
    titleAr: 'استطلاع ميداني (Field Recon)',
    titleEn: 'Field Recon',
    descAr: 'يرفع ضباب الحرب عن الدون لمدة 6 أيام (Intel Lv.2)، يكشف قوته الحقيقية ونقطة ضعفه، ويفتح عقود الاغتيال عن بُعد ضده.',
    descEn: 'Lifts Fog of War for 6 days (Intel Lv.2), reveals exact FP & vulnerabilities, and unlocks Remote Assassination Contracts.',
    costOrRuleAr: '2% من ثروة الدون (حد أدنى $6,000) • يخفض دفاع العدو -8%.',
    costOrRuleEn: '2% of Don Net Worth ($6,000 floor) • Cuts enemy defense -8%.',
  },
  war_don_mole: {
    id: 'war_don_mole',
    categoryAr: 'الاستخبارات وضباب الحرب',
    categoryEn: 'Intel & Fog of War',
    titleAr: 'زرع مخبر كارتيل (Cartel Mole)',
    titleEn: 'Plant Cartel Mole',
    descAr: 'اختراق عميق لعائلة الدون لمدة 12 يومًا (Intel Lv.3): يكشف حرارته ومطلوبيته، يخفض دفاعه -18%، ويحذّرك قبل أي كمين منه (-25% قوة كمينه و+15% هروبك)!',
    descEn: 'Deep 12-day infiltration (Intel Lv.3): reveals Heat/WP, cuts enemy defense -18%, and warns you ahead of incoming ambushes (-25% enemy FP & +15% escape)!',
    costOrRuleAr: '6% من ثروة الدون (حد أدنى $18,000).',
    costOrRuleEn: '6% of Don Net Worth ($18,000 floor).',
  },
  war_strike_planner: {
    id: 'war_strike_planner',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'مُصمّم العمليات التكتيكية (Plan Strike)',
    titleEn: 'Tactical Strike Planner',
    descAr: 'يفتح غرفة تخطيط مخصّصة تختار فيها نوع العملية، حجم الفرقة، قواعد الاشتباك، و4 أساليب: جراحي صامت، صدمة وترويع، اختراق بالرشوة (-35% دفاع)، أو علم زائف (False Flag) يشعل الحرب بين دونين آخرين.',
    descEn: 'Opens the Strike Planner to customize op type, Task Force scale, ROE, and 4 Approaches: Surgical, Shock & Awe, Inside Job (-35% def), or False Flag (sparks AI-vs-AI war).',
    costOrRuleAr: 'تكاليف نسبية (2%–5% من ثروة الدون) حسب الأسلوب المختار.',
    costOrRuleEn: 'Ratio-scaled prep cost (2%–5% of Don NW) by chosen approach.',
  },
  war_ultimatum: {
    id: 'war_ultimatum',
    categoryAr: 'دبلوماسية الإكراه',
    categoryEn: 'Coercive Diplomacy',
    titleAr: 'صياغة إنذار حربي مخصّص',
    titleEn: 'Custom War Ultimatum',
    descAr: 'تختار مطالبك بدقة (إتاوة حتى 15% من ثروة الدون، حصة سوقية، صوت انتخابي، جزية يومية، أو فك رعاية تابع) — فإن رضخ نفّذها فورًا وإن رفض اشتعلت حرب مفتوحة.',
    descEn: 'Choose exact demands (cash up to 15% of Don NW, turf share, Council vote, daily indemnity, or vassal release) — target either folds or defies into open war.',
  },
  war_police_leak: {
    id: 'war_police_leak',
    categoryAr: 'حرب الظل',
    categoryEn: 'Shadow Warfare',
    titleAr: 'تسريب أمني للشرطة (Police Leak)',
    titleEn: 'Anonymous Police Leak',
    descAr: 'يسرّب عمليات الدون للشرطة والـ FBI (+25% حرارة و+120 WP وتعطيل يومين على الدون) بدون الحاجة لكرسي العرّاب.',
    descEn: 'Exposes rival Don operations to Police/FBI (+25% Don Heat, +120 WP & 2d disruption) without holding the Godfather Chair.',
    costOrRuleAr: '3% من ثروة الهدف (حد أدنى $5,000) • يخصم -110 سمعة عليك ويمنح الضحية Casus Belli.',
    costOrRuleEn: '3% of target NW ($5,000 floor) • Costs -110 Standing & grants victim Casus Belli.',
  },
  war_joint_pact: {
    id: 'war_joint_pact',
    categoryAr: 'التحالفات والدبلوماسية',
    categoryEn: 'Alliances & Diplomacy',
    titleAr: 'حلف حربي مشترك (Joint War Pact)',
    titleEn: 'Joint War Pact',
    descAr: 'يموّل دونًا ودودًا (علاقة 25+) لفتح جبهة حرب فورية ضد خصمك الحالي لمدة 15 يومًا.',
    descEn: 'Funds a friendly Don (25+ relation) to open an immediate 15-day war front against your active enemy.',
    costOrRuleAr: '6% من ثروة العدو المستهدف (حد أدنى $15,000) • أو مجانًا تمامًا عبر تحالف الدم!',
    costOrRuleEn: '6% of target enemy NW ($15,000 floor) — or completely FREE via a Blood Alliance!',
  },
  war_convoy: {
    id: 'war_convoy',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'اعتراض قافلة (Intercept Convoy)',
    titleEn: 'Intercept Rival Convoy',
    descAr: 'غارة سريعة على قافلة تجارية للدون في مدينته الحالية لنهب كاش وبضاعة وتعطيل خطوط إمداده يومين.',
    descEn: 'Rapid strike on a rival Don trade convoy in their current city to loot cash & cargo and disrupt convoys for 2d.',
  },
  war_turf_ambush: {
    id: 'war_turf_ambush',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'كمين إقليمي (Turf Ambush)',
    titleEn: 'Turf Ambush',
    descAr: 'كمين مسلح ضد رجال دون في حرب مفتوحة معك؛ يخفض قوته النارية -22% ويعطّله 3 أيام (بميزة +20% إذا كان في أرضك).',
    descEn: 'Armed street ambush during active war; slashes enemy firepower -22% & disrupts 3d (+20% bonus on your home turf).',
  },
  war_sitdown: {
    id: 'war_sitdown',
    categoryAr: 'دبلوماسية السلام',
    categoryEn: 'Peace Diplomacy',
    titleAr: 'طاولة مفاوضات السلام (Sit-Down Treaty)',
    titleEn: 'Sit-Down Peace Treaty',
    descAr: 'تفاوض على إنهاء الحرب بشروط مخصّصة حسب نفوذك وزخمك الحربي: تعويضات، جزية يومية، حصة سوقية، صوت انتخابي، ومعاهدة عدم اعتداء 15 يومًا.',
    descEn: 'Negotiate a custom war-ending treaty using your War Leverage: cash reparations, daily War Indemnities, turf share, Council vote & 15d Non-Aggression Pact.',
  },
  war_stance: {
    id: 'war_stance',
    categoryAr: 'عقيدة الحرب',
    categoryEn: 'War Doctrine',
    titleAr: 'تغيير عقيدة الحرب (War Stance)',
    titleEn: 'Switch War Stance',
    descAr: 'حصار اقتصادي (يستنزف كاش العدو ويدعم اعتراض القوافل) • حرب عصابات (يخفض خسائرك ويرفع إرهاق العدو) • حرب شاملة (+16% قوة هجومية مقابل تسارع الإرهاق).',
    descEn: 'Blockade (drains enemy cash & boosts convoy hits) • Guerrilla (cuts your KIA & raises enemy Exhaustion) • Total War (+16% attack FP with faster Exhaustion).',
    costOrRuleAr: 'يمكن تغيير العقيدة مرة كل 3 أيام.',
    costOrRuleEn: 'Stance can be switched once every 3 days.',
  },
  council_incite_coup: {
    id: 'council_incite_coup',
    categoryAr: 'مجلس العرّاب',
    categoryEn: 'Godfather Council',
    titleAr: 'تحريض على انقلاب المجلس (Incite Coup)',
    titleEn: 'Incite Commission Coup',
    descAr: 'يُضعف شرعية العرّاب الـ AI بمقدار -18%، وإذا هبطت الشرعية إلى ≤20% يُعزل فورًا بانتخابات طارئة!',
    descEn: 'Slashes the seated AI Godfather’s legitimacy by -18%; dropping to ≤20% triggers an immediate Emergency Snap Election!',
    costOrRuleAr: '5% من ثروة العرّاب الـ AI (حد أدنى $15,000) • يتطلب شرعية ≤65% أو 2+ دونات مؤيدين.',
    costOrRuleEn: '5% of AI Godfather NW ($15,000 floor) • Requires legitimacy ≤65% or 2+ friendly/lobbied Dons.',
  },
  crew_poach: {
    id: 'crew_poach',
    categoryAr: 'العصابات الصاعدة',
    categoryEn: 'Rising Crews',
    titleAr: 'تحريض تابع على الانشقاق (Poach Vassal)',
    titleEn: 'Poach Rival Vassal',
    descAr: 'يدفع مبلغًا سريًا لإقناع عصابة صاعدة تابعة لدون منافس بفك ارتباطها به والتحوّل لمستقلة.',
    descEn: 'Covertly convinces a rival Don’s sponsored Rising Crew to break away and go independent.',
  },
  vassal_proxy: {
    id: 'vassal_proxy',
    categoryAr: 'حروب الوكالة',
    categoryEn: 'Proxy Warfare',
    titleAr: 'ضربة بالوكالة (Proxy Strike)',
    titleEn: 'Vassal Proxy Strike',
    descAr: 'تأمر عصابتك التابعة بضرب دون منافس نيابةً عنك — 0% حرارة و0 مطلوبية FBI عليك!',
    descEn: 'Orders your sponsored vassal to strike a rival Don on your behalf — 0% Heat & 0 FBI WP on you!',
  },
  topbar_end_day: {
    id: 'topbar_end_day',
    categoryAr: 'إدارة الوقت',
    categoryEn: 'Turn Control',
    titleAr: 'إنهاء اليوم (+1 Day)',
    titleEn: 'End Day (+1 Day)',
    descAr: 'يتقدم بالزمن يومًا واحدًا: تتغير أسعار السوق، تنتج المصانع، تُحصّل الفوائد والجزيات، وتتحرك العائلات والشرطة.',
    descEn: 'Advances time by 1 day: market prices refresh, facilities produce, yields/indemnities settle, and rival Dons & police act.',
  },
  topbar_heat: {
    id: 'topbar_heat',
    categoryAr: 'الأمن والتمويه',
    categoryEn: 'Security & Stealth',
    titleAr: 'غرفة التمويه (Heat Ops)',
    titleEn: 'Counter-Surveillance (Heat Ops)',
    descAr: 'افتح غرفة التمويه للاختفاء في المخبأ (Go Dark)، طمس الملفات الفيدرالية (Burn Dossier)، أو تقديم كبش فداء لخفض الحرارة قبل المداهمات.',
    descEn: 'Open Heat Ops to Go Dark in your Safe House, Burn Federal Dossiers, or deploy a Preemptive Scapegoat before raids strike.',
  },
  topbar_ledger: {
    id: 'topbar_ledger',
    categoryAr: 'السجل المالي',
    categoryEn: 'Financial Audit',
    titleAr: 'السجل الأسود (Audit Ledger v3)',
    titleEn: 'Black Ledger (Audit Ledger v3)',
    descAr: 'يعرض التقرير اليومي المطابق 100%، تشخيص المدير المالي (CFO)، معدل النزيف اليومي، أرباح كل سلعة ومدينة، وتصدير البيانات.',
    descEn: 'Shows 100%-reconciled Daily Journals, CFO Strategy diagnostics, Burn Rate/Runway, per-commodity P&L & CSV/JSON export.',
  },
  bank_offshore: {
    id: 'bank_offshore',
    categoryAr: 'البنك والأوفشور',
    categoryEn: 'Offshore Vault',
    titleAr: 'حساب الأوفشور (Offshore Vault)',
    titleEn: 'Zurich Offshore Vault',
    descAr: 'خزنة محصّنة تمامًا ضد التجميد الفيدرالي والمداهمات؛ الاحتفاظ بـ $10,000+ فيها يحميك من الـ Game Over عند خسارة محاكمة FBI.',
    descEn: '100% FBI-proof offshore vault; keeping $10,000+ inside converts an FBI Trial defeat into prison time instead of Game Over.',
  },
  hold_inspect_toggle: {
    id: 'hold_inspect_toggle',
    categoryAr: 'مساعدة تفاعلية',
    categoryEn: 'Interactive Help',
    titleAr: 'الاستعلام بالضغط المطوّل (Hold-to-Inspect)',
    titleEn: 'Hold-to-Inspect Mode',
    descAr: 'اضغط مطوّلًا (نصف ثانية) بالإصبع أو بزر الماوس الأيسر على أي زر — حتى الأزرار المقفولة — لقراءة شرحه وتكلفته وسبب قفله بدون تنفيذه.',
    descEn: 'Press and hold (450ms) with touch or left-click on any button—even disabled ones—to inspect its role, ratio cost & lock reason without triggering it.',
  },
};

export function resolveButtonHelpEntry(el: InspectableElement): ButtonHelpEntry | null {
  const explicit = el.getAttribute('data-help');
  if (explicit && BUTTON_HELP_CATALOG[explicit]) {
    return BUTTON_HELP_CATALOG[explicit];
  }
  if (el.hasAttribute('data-war-field-assassination')) return BUTTON_HELP_CATALOG.war_assassination;
  if (el.hasAttribute('data-war-blood-alliance')) return BUTTON_HELP_CATALOG.war_blood_alliance;
  if (el.hasAttribute('data-war-break-alliance')) return BUTTON_HELP_CATALOG.war_break_alliance;
  if (el.hasAttribute('data-war-call-ally')) return BUTTON_HELP_CATALOG.war_call_ally;
  if (el.hasAttribute('data-don-recon-btn')) return BUTTON_HELP_CATALOG.war_don_recon;
  if (el.hasAttribute('data-don-mole-btn')) return BUTTON_HELP_CATALOG.war_don_mole;
  if (el.hasAttribute('data-war-strike-planner')) return BUTTON_HELP_CATALOG.war_strike_planner;
  if (el.hasAttribute('data-war-send-ultimatum')) return BUTTON_HELP_CATALOG.war_ultimatum;
  if (el.hasAttribute('data-war-police-leak')) return BUTTON_HELP_CATALOG.war_police_leak;
  if (el.hasAttribute('data-war-joint-pact')) return BUTTON_HELP_CATALOG.war_joint_pact;
  if (el.hasAttribute('data-war-intercept-convoy')) return BUTTON_HELP_CATALOG.war_convoy;
  if (el.hasAttribute('data-war-turf-ambush')) return BUTTON_HELP_CATALOG.war_turf_ambush;
  if (el.hasAttribute('data-war-theater-sitdown')) return BUTTON_HELP_CATALOG.war_sitdown;
  if (el.hasAttribute('data-war-stance-btn')) return BUTTON_HELP_CATALOG.war_stance;
  if (el.hasAttribute('data-council-incite-coup')) return BUTTON_HELP_CATALOG.council_incite_coup;
  if (el.hasAttribute('data-crew-poach-btn')) return BUTTON_HELP_CATALOG.crew_poach;
  if (el.hasAttribute('data-vassal-proxy-btn')) return BUTTON_HELP_CATALOG.vassal_proxy;
  if (el.hasAttribute('data-hold-inspect-toggle')) return BUTTON_HELP_CATALOG.hold_inspect_toggle;
  const tour = el.getAttribute('data-tour');
  if (tour === 'topbar-ledger') return BUTTON_HELP_CATALOG.topbar_ledger;
  if (tour === 'topbar-heat') return BUTTON_HELP_CATALOG.topbar_heat;
  if (tour === 'bank-offshore-card') return BUTTON_HELP_CATALOG.bank_offshore;
  return null;
}

export function buildInspectSnapshot(
  el: InspectableElement,
  lang: Lang
): HoldInspectSnapshot | null {
  const isAr = lang === 'ar';
  const entry = resolveButtonHelpEntry(el);
  const rawLabel = (el.getAttribute('aria-label') || el.textContent || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
  const titleAttr = (el.getAttribute('title') || '').trim();
  const isDisabled =
    Boolean(el.disabled) ||
    el.hasAttribute('disabled') ||
    el.getAttribute('aria-disabled') === 'true';

  if (!entry && !titleAttr && !rawLabel) return null;

  if (entry) {
    return {
      title: isAr ? entry.titleAr : entry.titleEn,
      category: isAr ? entry.categoryAr : entry.categoryEn,
      description: isAr ? entry.descAr : entry.descEn,
      costOrRule: isAr ? entry.costOrRuleAr : entry.costOrRuleEn,
      tip: isAr ? entry.tipAr : entry.tipEn,
      isDisabled,
      lockReason: isDisabled && titleAttr ? titleAttr : undefined,
      rawLabel,
    };
  }

  return {
    title: rawLabel || (isAr ? 'تفاصيل الزر' : 'Control Info'),
    category: isAr ? 'استعلام سريع' : 'Quick Inspect',
    description:
      titleAttr ||
      (isDisabled
        ? isAr
          ? 'هذا الخيار مقفل حاليًا حتى تتحقق شروطه (السيولة، التبريد، أو الحالة التشغيلية).'
          : 'This control is currently locked until its requirements (funds, cooldown, or state) are met.'
        : isAr
        ? 'اضغط ضغطة قصيرة عادية لتنفيذ هذا الإجراء.'
        : 'Tap or click normally to execute this action.'),
    isDisabled,
    lockReason: isDisabled && titleAttr ? titleAttr : undefined,
    rawLabel,
  };
}
