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
  // ================= 1. TOPBAR, NAVIGATION & TIME CONTROLS =================
  topbar_end_day: {
    id: 'topbar_end_day',
    categoryAr: 'إدارة الوقت',
    categoryEn: 'Turn Control',
    titleAr: 'التقدم بالزمن (+1 / +7 أيام / تلقائي)',
    titleEn: 'Advance Time (+1d / +7d / Auto)',
    descAr: 'يتقدم باليوم في اللعبة: تتغير الأسعار، تُنتج المصانع، تُحصَّل الفوائد والجزيات والإيجارات، وتتحرك العائلات المنافسة والشرطة.',
    descEn: 'Advances time: market prices update, facilities produce, yields/indemnities/upkeep settle, and rival Dons & police act.',
    tipAr: 'راقب شريط التنبيهات قبل إنهاء اليوم حتى لا يفوتك موعد استحقاق قرض أو تهديد مداهمة!',
    tipEn: 'Check the Alert Center before ending the day so you never miss loan maturities or imminent raids.',
  },
  topbar_rewind: {
    id: 'topbar_rewind',
    categoryAr: 'إدارة الوقت',
    categoryEn: 'Turn Control',
    titleAr: 'العودة بالزمن (Day Rewind)',
    titleEn: 'Rewind Time (Previous Day)',
    descAr: 'يعيدك ليوم واحد سابق بكامل حالته الدقيقة للتراجع عن قرار مكلف.',
    descEn: 'Reverts the campaign back 1 day with its exact prior state to undo a costly mistake.',
    costOrRuleAr: 'ملاحظة: استخدام العودة بالزمن يلغي وسام الـ Pure Ironman في هذه الجولة.',
    costOrRuleEn: 'Note: Using Day Rewind forfeits the Pure Ironman seal for this run.',
  },
  topbar_heat: {
    id: 'topbar_heat',
    categoryAr: 'الأمن والتمويه',
    categoryEn: 'Security & Stealth',
    titleAr: 'غرفة التمويه ومكافحة المراقبة (Heat Ops)',
    titleEn: 'Counter-Surveillance (Heat Ops)',
    descAr: 'افتح غرفة التمويه للاختفاء في المخبأ (Go Dark)، طمس الملفات الفيدرالية (Burn Dossier)، أو تقديم كبش فداء قبل اشتعال المداهمات.',
    descEn: 'Open Heat Ops to Go Dark in your Safe House, Burn Federal Dossiers, or deploy a Preemptive Scapegoat before raids strike.',
  },
  topbar_ledger: {
    id: 'topbar_ledger',
    categoryAr: 'السجل المالي',
    categoryEn: 'Financial Audit',
    titleAr: 'الدفتر المالي والتحليلات (Audit Ledger 4.0)',
    titleEn: 'Audit Ledger & CFO Analytics',
    descAr: 'يعرض المحاسبة اليومية المطابقة 100%، تشخيص المدير المالي (CFO)، معدل النزيف اليومي، أرباح كل سلعة ومدينة، وتصدير CSV/JSON.',
    descEn: 'Displays 100%-reconciled Daily Journals, CFO Strategy diagnostics, Burn Rate/Runway, per-commodity P&L & CSV/JSON export.',
  },
  topbar_cargo: {
    id: 'topbar_cargo',
    categoryAr: 'اللوجستيات والشحن',
    categoryEn: 'Logistics & Cargo',
    titleAr: 'بيان الشحنة والشنطة (Cargo Manifest)',
    titleEn: 'Cargo Manifest & Weight',
    descAr: 'يعرض البضائع المحمولة حاليًا، متوسط تكلفة الشراء، النقاء، الوزن المستخدم، وخيار رمي البضاعة الساخنة لتقليل خطر الجمارك.',
    descEn: 'Inspects carried stock, average cost, purity, used weight, and lets you jettison hot cargo to cut customs risk.',
  },
  topbar_debt: {
    id: 'topbar_debt',
    categoryAr: 'الديون والمرابي',
    categoryEn: 'Debt & Loan Shark',
    titleAr: 'سداد دين المرابي (Pay Debt)',
    titleEn: 'Repay Loan Shark Debt',
    descAr: 'يفتح نافذة سداد دين المرابي لتقليل الفائدة اليومية وتفادي هجوم محصّلي الديون ومصادرة البضائع.',
    descEn: 'Opens debt repayment to eliminate daily compound interest and prevent Loan Shark Debt Collector strikes.',
  },
  topbar_reputation: {
    id: 'topbar_reputation',
    categoryAr: 'الرتب والسمعة',
    categoryEn: 'Ranks & Standing',
    titleAr: 'الرتبة والهيبة وسمعة العالم السفلي',
    titleEn: 'Syndicate Rank & Underworld Standing',
    descAr: 'يعرض رتبتك الحالية (Rank 1–10)، مكافآت الرُتب، ومسارك بين الشرف (The Untouchable) أو الرهبة (The Infamous).',
    descEn: 'Shows your Syndicate Rank (1–10), rank perks, and alignment between Honor (The Untouchable) or Fear (The Infamous).',
  },
  topbar_alerts: {
    id: 'topbar_alerts',
    categoryAr: 'مركز التنبيهات',
    categoryEn: 'Alert Center',
    titleAr: 'مركز الإشعارات والتنبيهات التشغيلية',
    titleEn: 'Operational Alert Center',
    descAr: 'يجمع كل المخاطر والفرص الحية (مداهمات، استحقاقات، عروض سلام، نداءات دم، انقلابات) مع زر انتقال مباشر لمكان الحل.',
    descEn: 'Consolidates all live hazards & opportunities (raids, maturities, peace offers, Call to Arms, coups) with one-click jump links.',
  },
  topbar_codex: {
    id: 'topbar_codex',
    categoryAr: 'المعرفة والتعلم',
    categoryEn: 'Knowledge & Codex',
    titleAr: 'الموسوعة التفاعلية (16 فصلًا)',
    titleEn: 'Interactive Codex (16 Chapters)',
    descAr: 'مرجع كامل لكل معادلات اللعبة والمدن والسلع والمصانع وقوانين الحرب والدبلوماسية مع جداول بيانات حية.',
    descEn: 'Complete reference covering all formulas, cities, commodities, facilities, warfare & diplomacy with live data tables.',
  },
  topbar_academy: {
    id: 'topbar_academy',
    categoryAr: 'المعرفة والتعلم',
    categoryEn: 'Knowledge & Academy',
    titleAr: 'أكاديمية القيادة التفاعلية (5 فصول)',
    titleEn: 'Interactive Command Academy',
    descAr: 'تدريب عملي تفاعلي معزول تمامًا عن حفظك الحقيقي لتعلّم التجارة والغسيل والمصانع والاحتكار والحروب خطوة بخطوة.',
    descEn: 'Hands-on interactive training isolated from your real save covering trade, laundering, facilities, monopolies & war.',
  },
  topbar_save_load: {
    id: 'topbar_save_load',
    categoryAr: 'إدارة الحفظ',
    categoryEn: 'Save Management',
    titleAr: 'حفظ وتحميل وتصدير الجولة',
    titleEn: 'Save, Load & Export Run',
    descAr: 'احفظ تقدّمك في 6 فتحات مستقلة أو صدّر/استورد ملف الحفظ بصيغة JSON للاحتفاظ بنسخة احتياطية.',
    descEn: 'Save across 6 slots or export/import JSON snapshots as backup.',
  },
  topbar_profile: {
    id: 'topbar_profile',
    categoryAr: 'ملف الزعيم',
    categoryEn: 'Boss Profile',
    titleAr: 'ملف الزعيم والإنجازات الـ 140',
    titleEn: 'Boss Profile & 140 Achievements',
    descAr: 'استعرض هويتك، استوديو المظهر بـ 264 إكسسوارًا (24 خلفية، 48 صورة وشعار، 36 إطارًا، 48 لقبًا، 60 خط اسم موحّد، 48 شارة)، قاعة المشاهير، وتقدّم الإنجازات الـ 140 والـ Career XP.',
    descEn: 'View your identity, 264 Wardrobe Studio accessories (24 Banners, 48 Portraits & Crests, 36 Frames, 48 Titles, 60 Uniform Name Styles & 48 Badges), Hall of Fame, Career XP, and all 140 achievements.',
  },
  topbar_victory_goal: {
    id: 'topbar_victory_goal',
    categoryAr: 'أهداف الحملة',
    categoryEn: 'Campaign Goals',
    titleAr: 'تخصيص أهداف الفوز ومتابعة التقدّم',
    titleEn: 'Victory Goals & Milestone Tracker',
    descAr: 'حدد هدفًا مخصّصًا للفوز (ثروة، رتبة، احتكار، عرّاب، أو تصفية كل الدونز) وتابع نسبتك الحية نحو النصر.',
    descEn: 'Configure custom Victory Goals (Net Worth, Rank, Monopoly, Godfather, or Last Don Standing) and track live completion.',
  },
  topbar_theme: {
    id: 'topbar_theme',
    categoryAr: 'المظهر والإعدادات',
    categoryEn: 'Theme & Settings',
    titleAr: 'تبديل الثيم (Classic Noir / Neon Synthwave)',
    titleEn: 'Switch Visual Theme (Classic / Neon)',
    descAr: 'يبدّل بين المظهر الكلاسيكي الفاخر للمافيا (Classic Noir) ومظهر النيون السايبربانك (The Neon) فورًا.',
    descEn: 'Switches instantly between Classic Mafia Noir and Neon Synthwave aesthetics.',
  },
  topbar_lang: {
    id: 'topbar_lang',
    categoryAr: 'المظهر والإعدادات',
    categoryEn: 'Theme & Settings',
    titleAr: 'تبديل لغة اللعبة (عربي / English)',
    titleEn: 'Toggle Language (Arabic / English)',
    descAr: 'يبدّل كامل واجهة اللعبة والسجلات والموسوعة بين العربية (RTL) والإنجليزية (LTR) فورًا.',
    descEn: 'Switches the entire interface, logs, and Codex between Arabic (RTL) and English (LTR) instantly.',
  },
  topbar_updates: {
    id: 'topbar_updates',
    categoryAr: 'سجل الإصدارات',
    categoryEn: 'Release Notes',
    titleAr: 'سجل تحديثات اللعبة (Updates)',
    titleEn: 'Game Updates & Patch Notes',
    descAr: 'يعرض تفاصيل أحدث إصدارات DISORDER والتوازنات والأنظمة الجديدة.',
    descEn: 'Displays detailed release notes, balance changes, and newly added systems.',
  },
  topbar_sandbox: {
    id: 'topbar_sandbox',
    categoryAr: 'مختبر التجارب',
    categoryEn: 'Sandbox Lab',
    titleAr: 'وضع المختبر الحر (Sandbox Mode)',
    titleEn: 'Sandbox Lab Mode',
    descAr: 'يفتح أدوات المطور والتجربة الحرة لاختبار الأموال والمصانع والحروب والمداهمات فورًا.',
    descEn: 'Opens free-play developer tools to test cash, facilities, wars, intel, and raids instantly.',
    costOrRuleAr: 'معزول تمامًا عن الإنجازات وقاعة المشاهير ووسام Pure Ironman.',
    costOrRuleEn: 'Strictly isolated from Achievements, Hall of Fame, and Pure Ironman.',
  },
  topbar_surrender: {
    id: 'topbar_surrender',
    categoryAr: 'إدارة الجولة',
    categoryEn: 'Run Controls',
    titleAr: 'إنهاء الجولة / إعادة البدء / القائمة الرئيسية',
    titleEn: 'Surrender / Restart / Main Menu',
    descAr: 'يتيح إنهاء الحملة الحالية بأمان (بخطوتَي تأكيد) أو بدء جولة جديدة أو العودة للقائمة الرئيسية.',
    descEn: 'Safely ends the current campaign (2-step confirm), starts a fresh run, or returns to the Main Menu.',
  },
  hold_inspect_toggle: {
    id: 'hold_inspect_toggle',
    categoryAr: 'مساعدة تفاعلية',
    categoryEn: 'Interactive Help',
    titleAr: 'الاستعلام بالضغط المطوّل (Hold-to-Inspect)',
    titleEn: 'Hold-to-Inspect Mode',
    descAr: 'اضغط مطوّلًا (0.45 ثانية) بالإصبع أو بزر الماوس الأيسر على أي زر — حتى الأزرار المقفولة — لقراءة شرحه وتكلفته وسبب قفله بدون تنفيذه.',
    descEn: 'Press and hold (450ms) via touch or left-click on any button—even disabled ones—to read its purpose, elastic cost & lock reason safely.',
  },
  nav_tab: {
    id: 'nav_tab',
    categoryAr: 'التنقل الرئيسي',
    categoryEn: 'Primary Navigation',
    titleAr: 'تبويبات إمبراطوريتك السبعة',
    titleEn: 'Empire Command Tabs',
    descAr: 'تنقّل بين السوق (التجارة والمخازن والـ Bulk)، السفر (24 مدينة)، المصانع، العصابة والترسانة، البنك والغسيل، المافيا والحروب، والقانون والاختراق.',
    descEn: 'Navigate across Market (Trade/Stash/Bulk), Travel (24 Cities), Assets, Gang & Arsenal, Bank & Front, Mafia & War, and Law Enforcement.',
  },

  // ================= 2. MARKET, STASH HOUSES & CARTEL BULK =================
  market_buy: {
    id: 'market_buy',
    categoryAr: 'سوق الشارع',
    categoryEn: 'Street Market',
    titleAr: 'شراء فوري من السوق (+1 / +10 / +50 / Max)',
    titleEn: 'Instant Street Buy (+1 / +10 / +50 / Max)',
    descAr: 'يشتري الكمية المحددة إلى شنطتك المحمولة فورًا بالسعر الحالي للمدينة. الشراء الضخم يرفع عطش السوق (Thirst) والطلب.',
    descEn: 'Purchases the selected quantity into carried cargo at current city prices. Heavy buying tightens supply & raises city Thirst.',
    tipAr: 'اشترِ السلع الخضراء (أقل من متوسطها العالمي) في مدن الإنتاج وبِعها في المدن الفاخرة والمواني!',
    tipEn: 'Buy green discounted lots in producer cities and flip them in Luxury Hubs or Ports.',
  },
  market_sell: {
    id: 'market_sell',
    categoryAr: 'سوق الشارع',
    categoryEn: 'Street Market',
    titleAr: 'بيع فوري في السوق (-1 / -10 / Sell All)',
    titleEn: 'Instant Street Sell (-1 / -10 / Sell All)',
    descAr: 'يبيع من شنطتك مقابل كاش قذر (Dirty Cash) حسب الطلب المحلي المتبقي اليوم. الإغراق الكثيف يرفع التشبّع ويخفض السعر مؤقتًا.',
    descEn: 'Sells carried stock for Dirty Cash up to today’s remaining city demand. Dumping heavily raises Saturation and softens price.',
    tipAr: 'إذا امتلأ الطلب المحلي (No Demand)، استخدم المخزن السري أو عقود Cartel Bulk أو سافر لمدينة أخرى.',
    tipEn: 'When local demand hits 0, offload via Stash Smart Orders, Cartel Bulk, or travel to another city.',
  },
  market_hoard: {
    id: 'market_hoard',
    categoryAr: 'الاحتكار والمخزن السري',
    categoryEn: 'Monopoly & Stash',
    titleAr: 'شفط السوق للمخزن السري (Hoard)',
    titleEn: 'Hoard Directly into Stash House',
    descAr: 'يشتري المعروض المحلي مباشرةً إلى مخزنك السري بالمدينة لتجفيف السوق ورفع العطش (Thirst حتى 2.6×) تمهيدًا لتفريغ الذروة.',
    descEn: 'Sweeps street stock directly into your local Stash House to starve the city and push Drought Thirst (up to 2.6×) for Peak Dumps.',
    tipAr: 'تحتاج فتح مخزن سري في نفس المدينة أولًا لتفعيل زر Hoard.',
    tipEn: 'Open a local Stash House in this city first to unlock Hoard.',
  },
  market_stash_upgrade: {
    id: 'market_stash_upgrade',
    categoryAr: 'المخازن السرية',
    categoryEn: 'Stash Houses',
    titleAr: 'فتح / ترقية / تخفيض المخزن السري',
    titleEn: 'Open / Upgrade / Downgrade Stash House',
    descAr: 'يفتح أو يوسّع مخزنك السري في المدينة (حتى 1,400w عند Lv.3) لتخزين البضائع دون حملها، وإعداد أوامر البيع الذكية، وشن الغارات المحلية.',
    descEn: 'Opens or expands a city Stash House (up to 1,400w at Lv.3) for off-person storage, Smart Orders, and local Cartel Raid staging.',
  },
  market_stash_transfer: {
    id: 'market_stash_transfer',
    categoryAr: 'المخازن السرية',
    categoryEn: 'Stash Houses',
    titleAr: 'نقل البضاعة بين الشنطة والمخزن (Deposit / Withdraw)',
    titleEn: 'Stash Transfer (Deposit / Withdraw)',
    descAr: 'يُودع البضائع من شنطتك داخل المخزن لحمايتها عند السفر، أو يسحبها من المخزن لشنطتك للبيع أو التهريب.',
    descEn: 'Deposits carried goods into your Stash before crossing borders, or withdraws stored goods back into cargo.',
  },
  market_peak_dump: {
    id: 'market_peak_dump',
    categoryAr: 'الاحتكار والمخزن السري',
    categoryEn: 'Monopoly & Stash',
    titleAr: 'تفريغ الذروة (Peak Dump)',
    titleEn: 'Execute Peak Dump Liquidation',
    descAr: 'يفرّغ مخزون السلعة من مخزنك السري دفعة واحدة عند ذروة عطش المدينة لتحقيق أرباح مضاعفة هائلة ثم يهبط العطش.',
    descEn: 'Liquidates your Stash commodity in one surge at peak city Drought Thirst for massive multiplier profits.',
  },
  market_smart_orders: {
    id: 'market_smart_orders',
    categoryAr: 'أوامر المخزن الذكية',
    categoryEn: 'Stash Smart Orders',
    titleAr: 'أوامر البيع الآلي الذكية (Auto-Drip / Heat Breaker / Spoilage Guard)',
    titleEn: 'Smart Stash Orders (Auto-Drip / Heat Breaker / Spoilage Guard)',
    descAr: 'يضبط البيع اليومي التلقائي عبر موزعيك، التوقف التلقائي عند ارتفاع الحرارة (Heat Breaker)، تصريف المحاصيل قبل الفساد، وحد الاحتياطي.',
    descEn: 'Configures automated daily runner sales, Heat Breaker safety pauses, agricultural Spoilage Guards, and reserve floors.',
  },
  market_precursors: {
    id: 'market_precursors',
    categoryAr: 'سلاسل الإمداد',
    categoryEn: 'Supply Chains',
    titleAr: 'شراء وبيع براميل السلائف الكيميائية (Precursors)',
    titleEn: 'Buy & Sell Chemical Precursors',
    descAr: 'المادة الخام الأساسية لتشغيل المعامل الكيميائية (Meth / Ecstasy / Cocaine / Fentanyl). يمكن المتاجرة بها بين المدن الصناعية والمواني.',
    descEn: 'Essential raw input for synthetic & chemical labs (Meth, Ecstasy, Cocaine, Fentanyl). Also profitable to trade between hubs.',
  },
  market_cartel_policy: {
    id: 'market_cartel_policy',
    categoryAr: 'الاحتكار والتسعير',
    categoryEn: 'Monopoly Policy',
    titleAr: 'سياسة تسعير الاحتكار (Undercut / Balanced / Squeeze)',
    titleEn: 'Monopoly Pricing Policy (Undercut / Balanced / Squeeze)',
    descAr: 'عندما تسيطر على 75%+ من سوق سلعة في مدينة: Undercut يحمي حصتك، Balanced متوازن، وSqueeze يضاعف الأسعار والأرباح مقابل ارتفاع الحرارة.',
    descEn: 'At 75%+ city market share: Undercut defends share, Balanced steadies margins, and Squeeze maximizes price spikes at extra Heat.',
  },
  market_bulk_order: {
    id: 'market_bulk_order',
    categoryAr: 'بورصة الكارتيل (Cartel Bulk)',
    categoryEn: 'Cartel Bulk Exchange',
    titleAr: 'عقود الحاويات وتحديث الصفقات (Cartel Bulk)',
    titleEn: 'Cartel Bulk Contracts & Refresh',
    descAr: 'صفقات جملة ضخمة (20+ وحدة) بأسعار مفتوحة للبيع أو الشراء عبر القارات، مع خيار تأمين القافلة بالمقاتلين الأحرار.',
    descEn: 'High-volume container deals (20+ units) with open-price buy/sell postings and optional Armed Convoy Escort.',
    costOrRuleAr: 'التكلفة المرنة: حراسة القافلة 2.2% من قيمة الشحنة (حد أدنى $6K)، وتحديث الصفقات $8K (مرن فوق $1M ثروة).',
    costOrRuleEn: 'Elastic pricing: Convoy Escort = 2.2% of shipment value ($6K floor); Manual Refresh = $8K (scales above $1M NW).',
  },
  market_wholesale: {
    id: 'market_wholesale',
    categoryAr: 'سوق الجملة السفلي',
    categoryEn: 'Underworld Wholesale',
    titleAr: 'شراء عروض جملة الدونز (Rival Wholesale)',
    titleEn: 'Buy Rival Don Wholesale Lot',
    descAr: 'شراء شحنات جملة يطرحها الدونز المنافسون بخصم كمي — يرفع علاقتك بالدون البائع لكنه يضخ له سيولة.',
    descEn: 'Buys discounted bulk lots listed by rival Dons—improves relation with the seller while funding their treasury.',
  },
  market_filter: {
    id: 'market_filter',
    categoryAr: 'عرض السوق',
    categoryEn: 'Market View',
    titleAr: 'تصفية الفئات وتبديل العرض (Matrix / Cards)',
    titleEn: 'Filter Categories & Switch View',
    descAr: 'يصفّي السلع حسب الفئة أو المملوك فقط، ويبدّل بين مصفوفة التداول السريع (Matrix) وبطاقات التحليل التفصيلية.',
    descEn: 'Filters commodities by category or owned stock, and switches between Rapid Matrix and detailed Card view.',
  },

  // ================= 3. TRAVEL & WORLD ATLAS =================
  travel_city: {
    id: 'travel_city',
    categoryAr: 'أطلس السفر (24 مدينة)',
    categoryEn: 'World Atlas Travel',
    titleAr: 'السفر والتهريب عبر الحدود',
    titleEn: 'Travel & Cross-Border Smuggling',
    descAr: 'ينقلك للمدينة المختارة بعدد الأيام وتذكرة السفر الموضحة؛ الرحلات الدولية تمر بتفتيش جمركي يعتمد على وزن البضاعة والتمويه وحرارة المسار.',
    descEn: 'Moves you to the selected city for the listed days & fare; international flights trigger customs checks based on cargo, masking & route heat.',
    tipAr: 'راقب شارة «أرض معادية» و«منطقة حرب» وتقدير المصاريف اليومية (~-$X) قبل الإقلاع!',
    tipEn: 'Watch Hostile Turf, City Warzone badges, and estimated trip upkeep (~-$X) before departing.',
  },
  travel_customs_bribe: {
    id: 'travel_customs_bribe',
    categoryAr: 'أطلس السفر والجمارك',
    categoryEn: 'Customs Bribe',
    titleAr: 'رشوة ضابط الجمارك المسبقة',
    titleEn: 'Preemptive Customs Bribe',
    descAr: 'دفع رشوة مسبقة لتقليل خطر المصادرة الجمركية على الرحلات الدولية — تتناسب تلقائيًا مع قيمة الشحنة وشدة المدينة.',
    descEn: 'Pre-pays customs officers to slash international seizure risk—scales automatically with cargo value and border strictness.',
  },

  // ================= 4. PRODUCTION ASSETS & INDUSTRY =================
  assets_build: {
    id: 'assets_build',
    categoryAr: 'المصانع والإنتاج',
    categoryEn: 'Production Facilities',
    titleAr: 'بناء منشأة إنتاج جديدة (Build Facility)',
    titleEn: 'Construct Production Facility',
    descAr: 'يبني مصنعًا أو مزرعة تنتج بضاعة عالية النقاء بتكلفة أقل بكثير من السوق وتمنحك هيمنة احتكارية في مدينتها.',
    descEn: 'Constructs a farm or lab producing high-purity batches far below street price while building city market control.',
    tipAr: 'بناء المصنع في مدينة تتخصص في سلعته يمنحك مضاعف كفاءة وإنتاج أعلى!',
    tipEn: 'Build facilities inside cities that specialize in their output for bonus efficiency.',
  },
  assets_upgrade: {
    id: 'assets_upgrade',
    categoryAr: 'المصانع والإنتاج',
    categoryEn: 'Production Facilities',
    titleAr: 'ترقية المصنع (Tier 1 → Tier 4)',
    titleEn: 'Upgrade Facility Tier (T1 → T4)',
    descAr: 'يرفع سعة التخزين، كمية الإنتاج في كل دورة، ونقاء المنتج حتى 99% نقاء معملي (+38% سعر) مما يرفع سعر البيع وفرص ملء الـ Bulk.',
    descEn: 'Boosts storage cap, batch output, and product purity up to 99% Lab-Pure (+38% price), raising sale prices & Bulk fill odds.',
  },
  assets_collect: {
    id: 'assets_collect',
    categoryAr: 'المصانع والإنتاج',
    categoryEn: 'Production Facilities',
    titleAr: 'استلام إنتاج المصنع (Collect Output)',
    titleEn: 'Collect Facility Output',
    descAr: 'ينقل الدفعات المنتَجة من مخزن المصنع إلى شنطتك (حتى سعة الشحن الفارغة المتاحة حاليًا) بشرط وجودك في نفس مدينة المصنع.',
    descEn: 'Transfers produced batches into your carried cargo (up to free cargo weight) while you are in the facility’s city.',
  },
  assets_method: {
    id: 'assets_method',
    categoryAr: 'تشغيل المصانع',
    categoryEn: 'Facility Operations',
    titleAr: 'تغيير أسلوب التشغيل (Dirty / Standard / Shell Cover / Overdrive)',
    titleEn: 'Production Method (Dirty / Standard / Shell / Overdrive)',
    descAr: 'Dirty يقلل التكلفة ويرفع الحرارة • Shell Cover يبرد حرارة المصنع مقابل تكلفة أعلى • Overdrive يسرّع الإنتاج بحرارة وتكلفة مضاعفة.',
    descEn: 'Dirty cuts OpEx with extra Heat • Shell Cover cools site Heat for higher OpEx • Overdrive surges output at high Heat & cost.',
  },
  assets_contract: {
    id: 'assets_contract',
    categoryAr: 'خامات المصانع',
    categoryEn: 'Input Contracts',
    titleAr: 'تغيير عقد الخامات (Black Market / Standard / Shell Import)',
    titleEn: 'Input Contract (Black Market / Standard / Shell Import)',
    descAr: 'يحدد مصدر خامات المصنع بين الأرخص والأكثر سخونة (Black Market) أو الأكثر أمانًا ونظافة (Shell Import).',
    descEn: 'Selects raw material sourcing between cheap/hot Black Market or clean/stealthy Shell Import.',
  },
  assets_garrison: {
    id: 'assets_garrison',
    categoryAr: 'حماية المصانع',
    categoryEn: 'Site Security',
    titleAr: 'توزيع حامية المصنع (Garrison +/-)',
    titleEn: 'Assign Facility Garrison (+/-)',
    descAr: 'يخصّص مقاتلين لحراسة المصنع ضد غارات الدونز والمداهمات؛ الحراس المرابطون لا يدخلون في هجماتك الخارجية حتى تسحبهم.',
    descEn: 'Stations fighters to defend this facility from rival raids; stationed guards stay on-site until recalled.',
  },
  assets_mothball: {
    id: 'assets_mothball',
    categoryAr: 'إدارة المصانع',
    categoryEn: 'Facility Control',
    titleAr: 'تجميد / استئناف المصنع (Mothball)',
    titleEn: 'Mothball / Resume Facility',
    descAr: 'يوقف الإنتاج مؤقتًا لتقليص المصاريف اليومية وتبريد حرارة المصنع دون بيعه.',
    descEn: 'Pauses production temporarily to slash daily OpEx and cool facility Heat without selling it.',
  },
  assets_liquidate: {
    id: 'assets_liquidate',
    categoryAr: 'إدارة المصانع',
    categoryEn: 'Facility Control',
    titleAr: 'تصفية وبيع المصنع (Liquidate)',
    titleEn: 'Liquidate Facility',
    descAr: 'يبيع المصنع نهائيًا لاسترداد نسبة من رأس المال المستثمر عند الحاجة لسيولة عاجلة أو إعادة هيكلة.',
    descEn: 'Sells the facility permanently to recover part of its invested CapEx for liquidity or restructuring.',
  },

  // ================= 5. GANG, ARSENAL & INNER CIRCLE =================
  gang_recruit: {
    id: 'gang_recruit',
    categoryAr: 'تجنيد العصابة',
    categoryEn: 'Syndicate Recruitment',
    titleAr: 'تجنيد المقاتلين والموزعين (×1 / ×5 / Max)',
    titleEn: 'Recruit Fighters & Runners (×1 / ×5 / Max)',
    descAr: 'يجنّد عناصر قتالية (تزيد القوة النارية FP والردع) أو موزعين (يزيدون سعة الشحن ومبيعات Auto-Drip). كل عنصر له أجر يومي.',
    descEn: 'Recruits combat units (boosts Firepower & raid deterrence) or distribution runners (boosts cargo cap & Auto-Drip sales).',
  },
  gang_dismiss: {
    id: 'gang_dismiss',
    categoryAr: 'إدارة العصابة',
    categoryEn: 'Crew Management',
    titleAr: 'تسريح عنصر (Dismiss)',
    titleEn: 'Dismiss Crew Member',
    descAr: 'يسرّح عنصرًا لخفض مصاريف الأجور اليومية وتقليل النزيف النقدي.',
    descEn: 'Dismisses a crew member to cut daily payroll burn.',
  },
  gang_doctrine: {
    id: 'gang_doctrine',
    categoryAr: 'عقيدة وتطوير العصابة',
    categoryEn: 'Syndicate Doctrines',
    titleAr: 'ترقية / تخفيض أجنحة العصابة (Paramilitary / Distribution)',
    titleEn: 'Upgrade / Step Down Crew Wings',
    descAr: 'ترقية الجناح القتالي أو التوزيعي ترفع سقف القوة والأداء (وتزيد الأجور)، ويمكن التخفيض مؤقتًا لتوفير النفقات.',
    descEn: 'Upgrading Paramilitary or Distribution tiers multiplies combat/cargo efficiency (higher wages); step down anytime to save OpEx.',
  },
  gang_bonus: {
    id: 'gang_bonus',
    categoryAr: 'ولاء العصابة',
    categoryEn: 'Gang Loyalty',
    titleAr: 'صرف مكافأة ولاء (+20% Loyalty)',
    titleEn: 'Pay Loyalty Bonus (+20%)',
    descAr: 'يرفع ولاء العصابة فورًا لمنع انشقاقهم أو الوشاية بك (Snitch) أثناء الأزمات والمداهمات.',
    descEn: 'Boosts crew loyalty immediately to prevent desertion or snitching during high-heat crises.',
    costOrRuleAr: 'التكلفة ديناميكية تتناسب مع حجم الرواتب وصافي ثروتك.',
    costOrRuleEn: 'Cost scales dynamically with active payroll and Net Worth.',
  },
  gang_weapon_buy: {
    id: 'gang_weapon_buy',
    categoryAr: 'الترسانة والذخيرة',
    categoryEn: 'Armory & Ammo',
    titleAr: 'شراء / بيع / صيانة الأسلحة والذخيرة',
    titleEn: 'Buy / Sell / Maintain Weapons & Ammo',
    descAr: 'الأسلحة المشحونة بالذخيرة تضاعف قوة مقاتليك النارية (FP). قناصة .50 Cal تمنح +18% في الاغتيالات، وRPG-7 يمنح +35% في حرق مصانع المنافسين!',
    descEn: 'Loaded weapons multiply fighter Firepower. Loaded .50 Cal Snipers add +18% to Assassinations; RPG-7 adds +35% to Loot & Burn raids!',
    tipAr: 'حافظ على حالة السلاح فوق 50% والذخيرة ممتلئة — السلاح المعطّل أو الفارغ لا يُحتسب في المعركة!',
    tipEn: 'Keep weapon condition above 50% and ammo stocked—jammed or empty guns add 0 FP in firefights.',
  },
  gang_armory_upgrade: {
    id: 'gang_armory_upgrade',
    categoryAr: 'الترسانة والذخيرة',
    categoryEn: 'Armory & Depot',
    titleAr: 'ترقية الترسانة ومخزن الذخيرة (Lv.1–Lv.6)',
    titleEn: 'Upgrade Armory & Ammo Depot',
    descAr: 'يفتح فئات الأسلحة الثقيلة ويرفع سعة تخزين البنادق والذخيرة ويخفض تكلفة إعادة التذخير.',
    descEn: 'Unlocks heavier weapon tiers, expands weapon/ammo storage capacity, and discounts ammo restocks.',
  },
  gang_inner_circle: {
    id: 'gang_inner_circle',
    categoryAr: 'الدائرة المقرّبة (Inner Circle)',
    categoryEn: 'Inner Circle & Escape Gear',
    titleAr: 'الحاشية ومعدات الهروب (سائق، محامي، مخبأ، جواز، سيارة هروب)',
    titleEn: 'Inner Circle & Escape Assets',
    descAr: 'السائق (+22% هروب) • المحامي الفاسد (-35% غرامات وكفالات ودفاع محكمة) • المخبأ السري (يفتح Go Dark) • الجواز المزوّر وسيارة الهروب (حماية قصوى من الاعتقال).',
    descEn: 'Driver (+22% escape) • Corrupt Lawyer (-35% fines/bail & trial defense) • Safe House (unlocks Go Dark) • Fake Passport & Escape Vehicle.',
  },

  // ================= 6. BANK, FRONT, CREDIT & UNDERWORLD LENDING =================
  bank_launder: {
    id: 'bank_launder',
    categoryAr: 'البنك والغسيل',
    categoryEn: 'Bank & Laundering',
    titleAr: 'غسيل الأموال (Launder / Safe Max)',
    titleEn: 'Launder Dirty Cash / Safe Max',
    descAr: 'يحوّل الكاش القذر إلى كاش نظيف عبر واجهتك الشرعية. زر «الحد الآمن» يغسل المتبقي اليوم بـ 0% شك مالي، أما تجاوز السقف فيرفع الشك (Suspicion).',
    descEn: 'Washes Dirty Cash into Clean Cash via your Legal Front. Safe Max washes remaining safe cap at 0% Suspicion; exceeding it spikes Audit Suspicion.',
  },
  bank_front_mode: {
    id: 'bank_front_mode',
    categoryAr: 'الواجهة الشرعية',
    categoryEn: 'Legal Front Policy',
    titleAr: 'سياسة تشغيل الواجهة (Legit / Balanced / Skim)',
    titleEn: 'Legal Front Mode (Legit / Balanced / Skim)',
    descAr: 'Legit يبرد الشك المالي بسرعة • Balanced متوازن • Skim يرفع سقف الغسيل الآمن والدخل مقابل زيادة الشك.',
    descEn: 'Legit rapidly cools Audit Suspicion • Balanced is neutral • Skim boosts safe launder cap & income at extra Suspicion.',
  },
  bank_upgrade: {
    id: 'bank_upgrade',
    categoryAr: 'الواجهة وأسطول الشحن',
    categoryEn: 'Front & Cargo Fleet',
    titleAr: 'ترقية / تخفيض الواجهة الشرعية وأسطول الشحن',
    titleEn: 'Upgrade / Downgrade Front & Cargo',
    descAr: 'ترقية الواجهة ترفع سقف الغسيل الآمن وتقلل العمولة وتزيد سقف المقاتلين؛ وترقية الأسطول توسّع سعة الشحن وتخفض خطر الجمارك وتزيد سقف الموزعين.',
    descEn: 'Upgrading Front expands safe launder cap, cuts fees & raises fighter cap; upgrading Cargo expands weight cap, cuts customs risk & raises runner cap.',
  },
  bank_transfer: {
    id: 'bank_transfer',
    categoryAr: 'الحسابات المصرفية',
    categoryEn: 'Private Banking',
    titleAr: 'التحويل بين الحسابات (نظيف ↔ جاري ↔ أوفشور)',
    titleEn: 'Account Transfer (Clean ↔ Checking ↔ Offshore)',
    descAr: 'ينقل الأموال النظيفة بين جيبك والحساب الجاري وحساب الأوفشور المحصّن مع معاينة الرسوم قبل التأكيد.',
    descEn: 'Moves clean funds between Clean Cash, Checking, and FBI-proof Offshore Vault with upfront fee preview.',
  },
  bank_offshore: {
    id: 'bank_offshore',
    categoryAr: 'البنك والأوفشور',
    categoryEn: 'Offshore Vault',
    titleAr: 'حساب الأوفشور (Zurich Offshore Vault)',
    titleEn: 'Zurich Offshore Vault',
    descAr: 'خزنة محصّنة 100% ضد التجميد الفيدرالي والمداهمات؛ الاحتفاظ بـ $10K+ فيها يحميك من الـ Game Over عند خسارة محاكمة FBI.',
    descEn: '100% FBI-proof offshore vault; holding $10K+ converts an FBI trial defeat into prison instead of Game Over.',
    costOrRuleAr: 'سقف السحب الآمن يوميًا يتسع تلقائيًا مع مستوى الواجهة أو 15% من رصيد الأوفشور أيهما أكبر.',
    costOrRuleEn: 'Safe daily repatriation cap scales with Legal Front tier OR 15% of Offshore balance, whichever is higher.',
  },
  bank_credit: {
    id: 'bank_credit',
    categoryAr: 'الائتمان البنكي',
    categoryEn: 'Bank Credit Line',
    titleAr: 'قروض خط الائتمان البنكي والسداد',
    titleEn: 'Custom Bank Credit & Repayment',
    descAr: 'اقتراض أموال نظيفة بضمان واجهتك الشرعية (Lv.2+) لمدة 5–60 يومًا. يُسحب السداد الآلي عند الاستحقاق من الحساب الجاري فقط!',
    descEn: 'Borrows clean Checking funds backed by your Legal Front (Lv.2+) for 5–60d. Auto-settlement at maturity draws from Checking ONLY!',
  },
  bank_lombard: {
    id: 'bank_lombard',
    categoryAr: 'ائتمان لومبارد السويسري',
    categoryEn: 'Swiss Lombard Offshore Credit',
    titleAr: 'قرض لومبارد بضمان الأوفشور (Swiss Lombard)',
    titleEn: 'Offshore-Backed Swiss Lombard Credit',
    descAr: 'يقرضك حتى 70% من رصيد الأوفشور غير المرهون بفائدة منخفضة جدًا و0% رسوم تحويل أو شك مالي، مع قفل الضمان في الأوفشور حتى السداد.',
    descEn: 'Borrows up to 70% of unpledged Offshore funds at ultra-low rates with 0% repatriation fee or Suspicion, locking collateral until repaid.',
  },
  bank_lending: {
    id: 'bank_lending',
    categoryAr: 'مكتب الإقراض السفلي',
    categoryEn: 'Underworld Lending Desk',
    titleAr: 'إقراض العالم السفلي والتحصيل (Enforce / Extend / Seize)',
    titleEn: 'Underworld Lending & Default Collection',
    descAr: 'أقرض التجار والعصابات والكارتيلات بفائدة مربحة وحدد وجهة السداد، وإذا تعثّر المقترض أرسل رجالك للتحصيل أو التمديد أو مصادرة أصوله.',
    descEn: 'Lend to merchants, crews & cartels at custom rates and routing; on default, Enforce collection, Extend term, or Seize collateral.',
  },
  bank_emergency: {
    id: 'bank_emergency',
    categoryAr: 'سيولة الطوارئ',
    categoryEn: 'Emergency Liquidity',
    titleAr: 'قرض المرابي وشغلانة الشارع',
    titleEn: 'Loan Shark & Street Hustle',
    descAr: 'قرض المرابي يمنحك سيولة سريعة بفائدة متصاعدة ومهلة محصّلين؛ وشغلانة الشارع (+$1,000) متاحة في Easy/Medium عند الإفلاس التام فقط.',
    descEn: 'Loan Shark gives emergency cash with escalating fees & collector deadlines; Street Hustle (+$1K) unlocks on Easy/Medium only when broke.',
  },

  // ================= 7. HEAT OPS, RAIDS, TRIALS & MAFIA AMBUSHES =================
  heat_go_dark: {
    id: 'heat_go_dark',
    categoryAr: 'غرفة التمويه (Heat Ops)',
    categoryEn: 'Heat Ops — Go Dark',
    titleAr: 'الاختفاء في المخبأ السري (Go Dark)',
    titleEn: 'Go Dark (Safe House Lay-Low)',
    descAr: 'يبرد الحرارة فورًا ويزيد التبريد اليومي ويخفض خطر المداهمات بشكل كبير لمدة 4 أيام مقابل تجميد السوق والسفر والمصانع مؤقتًا.',
    descEn: 'Drops Heat instantly, boosts daily cooling, and slashes raid chance for 4d while pausing street trade, travel & production.',
    costOrRuleAr: 'التكلفة اليومية مرنة: $600/يوم في البداية وتتناسب مع ثروة إمبراطوريتك (0.25%/يوم فوق $200K).',
    costOrRuleEn: 'Elastic upkeep: $600/d early game, scaling at 0.25%/d above $200K Net Worth.',
  },
  heat_burn_dossier: {
    id: 'heat_burn_dossier',
    categoryAr: 'غرفة التمويه (Heat Ops)',
    categoryEn: 'Heat Ops — Burn Dossier',
    titleAr: 'طمس الملفات الفيدرالية (Burn Dossier)',
    titleEn: 'Burn Federal Dossier',
    descAr: 'خفض فوري كبير للحرارة ونقاط المطلوبية (WP) باستخدام أموال نظيفة عبر المحامي الفاسد وواجهة Lv.2+.',
    descEn: 'Instant major drop in Heat & Wanted Points paid in clean funds via Corrupt Lawyer + Front Lv.2+.',
    costOrRuleAr: 'التكلفة مرنة تتناسب مع ثروتك وتتصاعد مع التكرار المتتالي (بلا سقف منخفض جامد).',
    costOrRuleEn: 'Elastic cost scales progressively with Net Worth & repeat escalation (no low flat ceiling).',
  },
  heat_scapegoat: {
    id: 'heat_scapegoat',
    categoryAr: 'غرفة التمويه (Heat Ops)',
    categoryEn: 'Heat Ops — Scapegoat',
    titleAr: 'كبش فداء استباقي (Preemptive Scapegoat)',
    titleEn: 'Preemptive Scapegoat',
    descAr: 'يُسقط الحرارة والمطلوبية بشكل ضخم فورًا مقابل التضحية بكوادر من عصابتك وجزء من بضاعتك وخسارة الولاء والسمعة.',
    descEn: 'Plunges Heat & Wanted Points immediately by sacrificing crew operatives, pocket cargo, Loyalty & Standing.',
  },
  crisis_fight: {
    id: 'crisis_fight',
    categoryAr: 'اشتباك حاسم',
    categoryEn: 'Tactical Firefight',
    titleAr: 'الاشتباك المسلح (Fight / Stand Ground)',
    titleEn: 'Engage in Armed Firefight',
    descAr: 'يعتمد على قوتك النارية الفعلية (المقاتلين + الأسلحة المشحونة + حامية المصنع) مقابل قوة الخصم. الفوز يمنحك غنائم وهيبة؛ الخسارة في كمين اغتيال قاتل تعني Game Over!',
    descEn: 'Uses your active Firepower (fighters + loaded guns + site garrison) vs enemy strength. Victory awards spoils & RP; losing a lethal assassination means Game Over!',
  },
  crisis_bribe: {
    id: 'crisis_bribe',
    categoryAr: 'أزمة أمنية / كمين',
    categoryEn: 'Crisis Bribe / Tribute',
    titleAr: 'دفع الرشوة أو الإتاوة (Bribe / Pay Tribute)',
    titleEn: 'Pay Bribe or War Tribute',
    descAr: 'يُنهي المواجهة فورًا بالمال دون قتال. الرشاوى والإتاوات تتصاعد بمرونة مع صافي ثروتك (ويخفضها المحامي الفاسد -35% في مداهمات القانون).',
    descEn: 'Resolves the encounter with cash instead of bloodshed. Scales elastically with Net Worth (Corrupt Lawyer discounts law bribes -35%).',
  },
  crisis_escape: {
    id: 'crisis_escape',
    categoryAr: 'أزمة أمنية / كمين',
    categoryEn: 'Tactical Escape',
    titleAr: 'محاولة الهروب والانسحاب (Escape / Run)',
    titleEn: 'Attempt Tactical Escape',
    descAr: 'فرصة النجاة تعتمد على السائق وسيارة الهروب والجواز المزوّر (ويزيدها مخبر الكارتيل +15% في الكمائن)، لكن قد تفقد جزءًا من الكاش والبضاعة المحمولة.',
    descEn: 'Escape odds depend on Driver, Escape Vehicle & Fake Passport (+15% with Cartel Mole in ambushes), dropping a share of carried cash/cargo.',
  },
  crisis_fall_guy: {
    id: 'crisis_fall_guy',
    categoryAr: 'أزمة أمنية / كمين',
    categoryEn: 'Bodyguard Sacrifice',
    titleAr: 'تضحية الحرس الشخصي / كبش فداء (Fall Guy)',
    titleEn: 'Bodyguard Sacrifice / Fall Guy',
    descAr: 'يضحّي بعدد من مقاتليك لتأمين خروجك سالمًا فورًا، مقابل هبوط حاد في ولاء العصابة وسمعة الشرف.',
    descEn: 'Sacrifices fighters to guarantee immediate survival at a steep Gang Loyalty & Honor cost.',
  },
  trial_choice: {
    id: 'trial_choice',
    categoryAr: 'المحكمة الفيدرالية',
    categoryEn: 'Federal / Police Trial',
    titleAr: 'خيارات المحاكمة (دفاع قانوني / كفالة / صفقة / وشاية)',
    titleEn: 'Trial Options (Defense / Bail / Plea / Flip)',
    descAr: 'الدفاع القانوني يعتمد على المحامي والملفات؛ الكفالة مرنة مع ثروتك؛ صفقة الإقرار تخفف العقوبة؛ والوشاية تنجيك مقابل خسارة الشرف وعداوة العائلات.',
    descEn: 'Legal Defense scales with Lawyer & evidence; Bail scales elastically with Net Worth; Plea softens sentences; Flipping spares you at heavy Mafia backlash.',
  },

  // ================= 8. LAW ENFORCEMENT & KOMPROMAT =================
  law_gather_intel: {
    id: 'law_gather_intel',
    categoryAr: 'القانون والاختراق',
    categoryEn: 'Law Enforcement Intel',
    titleAr: 'جمع ملفات ابتزاز (Gather Kompromat)',
    titleEn: 'Gather Agency Kompromat',
    descAr: 'يجمع ملفات سرية (Tier 1–3) ضد الشرطة أو الجمارك أو FBI أو الإنتربول لاستخدامها في المسح أو زرع مخبر داخل الجهاز.',
    descEn: 'Acquires Tier 1–3 Kompromat files on Local PD, Customs/DEA, FBI, or Interpol to expunge WP or plant an agency Mole.',
    costOrRuleAr: 'التكلفة مرنة تتناسب مع ثروتك ومستوى نجوم المطلوبية (★) والحرارة — وتخفضها شبكة التنصت -25%.',
    costOrRuleEn: 'Elastic cost scales with Net Worth, Wanted Stars & Heat—discounted -25% by Wiretap Network.',
  },
  law_perk: {
    id: 'law_perk',
    categoryAr: 'البنية الاستخباراتية للقانون',
    categoryEn: 'Law Perks Infrastructure',
    titleAr: 'تفعيل أداة نفوذ قانوني (Wiretap / Media Fixer / Iron Nerve)',
    titleEn: 'Unlock Law Perk (Wiretap / Fixer / Iron Nerve)',
    descAr: 'ترقيات دائمة تضمن ملفات T2+ وتخفض تكلفة جمع الاستخبارات وتضعف التغطية الإعلامية والضغط الفيدرالي.',
    descEn: 'Permanent upgrades guaranteeing Tier 2+ files, discounting intel ops, and softening federal pressure.',
    costOrRuleAr: 'السعر مرن فوق $500K صافي ثروة (مع حد أدنى ثابت للبداية).',
    costOrRuleEn: 'Elastic pricing above $500K Net Worth (with fixed early-game floor).',
  },
  law_blackmail: {
    id: 'law_blackmail',
    categoryAr: 'ابتزاز الأجهزة الأمنية',
    categoryEn: 'Agency Blackmail',
    titleAr: 'توظيف ملف الابتزاز (مسح ملفات / زرع مخبر)',
    titleEn: 'Execute Blackmail (Expunge / Plant Mole)',
    descAr: 'يستهلك ملف Kompromat لمسح نقاط مطلوبية وحرارة فورًا أو لزرع مخبر داخل الجهاز يخفض المداهمات ويفتح خدمات سرية لمدة 18 يومًا.',
    descEn: 'Spends a Kompromat file to wipe Wanted Points & Heat immediately or compromise an official for 18d suppression & favors.',
  },
  law_threat: {
    id: 'law_threat',
    categoryAr: 'الترهيب الأمني',
    categoryEn: 'Direct Threat',
    titleAr: 'التهديد المباشر لمسؤول أمني',
    titleEn: 'Direct Threat on Official',
    descAr: 'يستغل قوتك النارية لترهيب مسؤول أمني دون ملفات ابتزاز — يخفض المطلوبية ويدفع سمعتك نحو الرهبة (Infamy) مع مخاطرة اشتعال الحرارة.',
    descEn: 'Leverages your Firepower to intimidate officials without Kompromat—cuts WP & shifts Infamy with Heat blowback risk.',
  },
  law_mole_manage: {
    id: 'law_mole_manage',
    categoryAr: 'إدارة المخبرين',
    categoryEn: 'Mole Network Ops',
    titleAr: 'خدمات المخبر / طمس الأثر / فصل المخبر',
    titleEn: 'Mole Favors / Cover Tracks / Cut Loose',
    descAr: 'اطلب خدمة خاصة من مخبرك، أو ادفع لطمس أثر التدقيق (بتكلفة مرنة حسب ثروتك والنجوم) لخفض انكشافه قبل افتضاحه، أو افصله بأمان.',
    descEn: 'Call covert favors, pay elastic hush money to scrub Internal Affairs exposure before compromise, or cut the mole loose safely.',
  },

  // ================= 9. WARFARE, ASSASSINATIONS, ALLIANCES & COUNCIL =================
  war_assassination: {
    id: 'war_assassination',
    categoryAr: 'الحرب والاغتيال',
    categoryEn: 'War & Assassination',
    titleAr: 'اغتيال مباشر / عقد اغتيال عن بُعد',
    titleEn: 'Direct / Remote Assassination Contract',
    descAr: 'يفتح مُصمّم العمليات مباشرةً على وضع الاغتيال لتختار الأسلوب (جراحي / صدمة / اختراق بالرشوة / علم زائف يلبّس التهمة لدون ثالث) وحجم الفرقة وقواعد الاشتباك، مع احتساب قناصة .50 Cal (+18%) ورد الاغتيال (+12%) وإرهاق العدو!',
    descEn: 'Opens the Tactical Strike Planner directly on Assassinate so you pick Approach (Surgical / Shock & Awe / Inside Job / False Flag framing a 3rd Don), Task Force scale & ROE, with .50 Cal Sniper (+18%), Counter-Hit (+12%) & War Exhaustion active!',
    costOrRuleAr: 'التكلفة نسبية (4.5%–8% من ثروة الهدف + 1%–2% من ثروتك) • 3+ مقاتلين • قناصة .50 Cal تمنح +18% قوة.',
    costOrRuleEn: 'Ratio-scaled (4.5%–8% target NW + 1%–2% your NW) • 3+ fighters • Loaded .50 Cal Sniper adds +18% FP.',
    tipAr: 'النجاة من محاولة اغتيال ضدك تفتح نافذة «رد اغتيال» (+12% فرصة و+90 شرف) لمدة 5 أيام!',
    tipEn: 'Surviving an AI hit unlocks a 5-day Counter-Hit window (+12% odds & +90 Honor)!',
  },
  war_blood_alliance: {
    id: 'war_blood_alliance',
    categoryAr: 'التحالفات والدبلوماسية',
    categoryEn: 'Alliances & Diplomacy',
    titleAr: 'عقد تحالف دم (Blood Alliance)',
    titleEn: 'Forge Blood Alliance',
    descAr: 'تحالف استراتيجي رسمي (سقف حليفيْن لكل عائلة): استخبارات Lv.3 كاملة ونداء دم مجاني لإدخال حليفك حروبك.',
    descEn: 'Formal strategic alliance (max 2 per family): automatic Lv.3 Intel and free Call to Arms into your active wars.',
    costOrRuleAr: '2.5% من الثروة المشتركة وعلاقة 45+ — تنخفض إلى 25+ وخصم 50% عند وجود «عدو مشترك»!',
    costOrRuleEn: '2.5% of combined Net Worth & 45+ relation — drops to 25+ & 50% discount with a Common Enemy!',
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
    titleAr: 'نداء الدم — استدعاء الحليف أو الرد على ندائه',
    titleEn: 'Call Blood Ally to Arms / Respond',
    descAr: 'يستدعي حليفك في الدم لدخول حربك مجانًا؛ وعندما يستدعيك حليفك، الوقوف معه يمنحك +65 شرف و+20 علاقة، والتخلّي يوسمك بالغادر 20 يومًا.',
    descEn: 'Summons your Blood Ally into war for FREE; when called by an ally, honoring grants +65 Honor & +20 rel while abandoning triggers 20d Oathbreaker.',
  },
  war_don_recon: {
    id: 'war_don_recon',
    categoryAr: 'الاستخبارات وضباب الحرب',
    categoryEn: 'Intel & Fog of War',
    titleAr: 'استطلاع ميداني (Field Recon)',
    titleEn: 'Field Recon',
    descAr: 'يرفع ضباب الحرب 6 أيام (Intel Lv.2)، يكشف القوة ونقطة الضعف، ويفتح عقود الاغتيال عن بُعد.',
    descEn: 'Lifts Fog of War for 6d (Intel Lv.2), reveals exact FP & vulnerabilities, and unlocks Remote Hit Contracts.',
    costOrRuleAr: '2% من ثروة الدون (حد أدنى $6,000) • يخفض دفاع العدو -8%.',
    costOrRuleEn: '2% of Don Net Worth ($6,000 floor) • Cuts enemy defense -8%.',
  },
  war_don_mole: {
    id: 'war_don_mole',
    categoryAr: 'الاستخبارات وضباب الحرب',
    categoryEn: 'Intel & Fog of War',
    titleAr: 'زرع مخبر كارتيل (Cartel Mole)',
    titleEn: 'Plant Cartel Mole',
    descAr: 'اختراق 12 يومًا (Intel Lv.3): يكشف الحرارة والـ WP، يخفض دفاع العدو -18%، ويحذّرك قبل كمائنه (-25% قوة كمينه و+15% هروبك)!',
    descEn: '12d deep infiltration (Intel Lv.3): reveals Heat/WP, cuts enemy defense -18%, and warns ahead of ambushes (-25% enemy FP & +15% escape)!',
    costOrRuleAr: '6% من ثروة الدون (حد أدنى $18,000).',
    costOrRuleEn: '6% of Don Net Worth ($18,000 floor).',
  },
  war_strike_planner: {
    id: 'war_strike_planner',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'مُصمّم العمليات التكتيكية (Plan Strike)',
    titleEn: 'Tactical Strike Planner',
    descAr: 'المدخل الموحد لكل العمليات العسكرية: نهب سريع (أعلى غنيمة: 90% بضاعة + 16% كاش و+10% قوة)، حرق مصنع (أرض محروقة + RPG-7 وتدمير T2+)، اعتراض قافلة، كمين إقليمي (+20% على أرضك)، أو اغتيال/عقد، مع اختيار الأسلوب وحجم الفرقة وقواعد الاشتباك.',
    descEn: 'Unified military command deck: Smash & Grab (Max Loot: 90% cargo + 16% cash, +10% FP), Loot & Burn (Scorched Earth + RPG-7 T2+ demolition), Convoy Hit, Turf Ambush (+20% Home Turf), or Assassinate — with Approach, Task Force & ROE.',
    costOrRuleAr: 'تكاليف نسبية مرنة (2%–5% من ثروة الدون) حسب الأسلوب المختار.',
    costOrRuleEn: 'Ratio-scaled prep cost (2%–5% of Don NW) by chosen approach.',
  },
  war_ultimatum: {
    id: 'war_ultimatum',
    categoryAr: 'دبلوماسية الإكراه',
    categoryEn: 'Coercive Diplomacy',
    titleAr: 'صياغة إنذار حربي مخصّص',
    titleEn: 'Custom War Ultimatum',
    descAr: 'اطلب إتاوة حتى 15% من ثروة الدون، حصة سوقية، صوت انتخابي، جزية يومية، أو فك تابع — فإن رضخ نفّذها وإن رفض اشتعلت حرب.',
    descEn: 'Demand cash up to 15% of Don NW, turf share, Council vote, daily indemnity, or vassal release—fold or fight.',
  },
  war_police_leak: {
    id: 'war_police_leak',
    categoryAr: 'حرب الظل',
    categoryEn: 'Shadow Warfare',
    titleAr: 'تسريب أمني للشرطة (Police Leak)',
    titleEn: 'Anonymous Police Leak',
    descAr: 'يسرّب عمليات الدون للشرطة والـ FBI (+25% حرارة و+120 WP وتعطيل يومين) بدون كرسي العرّاب.',
    descEn: 'Exposes rival Don operations to Police/FBI (+25% Don Heat, +120 WP & 2d disruption) without needing the Godfather Chair.',
    costOrRuleAr: '3% من ثروة الهدف (حد أدنى $5,000) • يخصم -110 سمعة ويمنح الضحية Casus Belli.',
    costOrRuleEn: '3% of target NW ($5,000 floor) • Costs -110 Standing & grants victim Casus Belli.',
  },
  war_joint_pact: {
    id: 'war_joint_pact',
    categoryAr: 'التحالفات والدبلوماسية',
    categoryEn: 'Alliances & Diplomacy',
    titleAr: 'حلف حربي مشترك (Joint War Pact)',
    titleEn: 'Joint War Pact',
    descAr: 'يموّل دونًا ودودًا (علاقة 25+) لفتح جبهة حرب فورية لمدة 15 يومًا ضد عدوك الحالي.',
    descEn: 'Funds a friendly Don (25+ relation) to open an immediate 15-day war front against your active enemy.',
    costOrRuleAr: '6% من ثروة العدو المستهدف (حد أدنى $15,000) — أو مجانًا تمامًا مع حلفاء الدم!',
    costOrRuleEn: '6% of target enemy NW ($15,000 floor)—or completely FREE with Blood Allies!',
  },
  war_convoy: {
    id: 'war_convoy',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'اعتراض قافلة (Intercept Convoy)',
    titleEn: 'Intercept Rival Convoy',
    descAr: 'غارة سريعة على قافلة تجارية للدون في مدينته الحالية لنهب كاش وبضاعة وتعطيله يومين.',
    descEn: 'Rapid strike on a rival Don trade convoy in their city to loot cash & cargo and disrupt convoys for 2d.',
  },
  war_turf_ambush: {
    id: 'war_turf_ambush',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'كمين إقليمي (Turf Ambush)',
    titleEn: 'Turf Ambush',
    descAr: 'كمين مسلح أثناء الحرب؛ يخفض قوة العدو -22% ويعطّله 3 أيام (+20% ميزة في أرضك).',
    descEn: 'Armed ambush during war; cuts enemy FP -22% & disrupts 3d (+20% bonus on your home turf).',
  },
  war_raid_site: {
    id: 'war_raid_site',
    categoryAr: 'الحرب التكتيكية',
    categoryEn: 'Tactical Warfare',
    titleAr: 'غارة منشأة (Smash & Grab / Loot & Burn / Stronghold)',
    titleEn: 'Facility Raid / Loot & Burn / Stronghold Strike',
    descAr: 'Smash & Grab ينهب مخزون المصنع بسرعة • Loot & Burn يحرق المصنع ويغلقه 12 يومًا (بميزة +35% لـ RPG-7) • وضربة المقر تقضي نهائيًا على دون بلا مصانع.',
    descEn: 'Smash & Grab loots stored stock • Loot & Burn torches the site for 12d (+35% RPG-7 bonus) • Stronghold Strike permanently eliminates a 0-site Don.',
  },
  war_sitdown: {
    id: 'war_sitdown',
    categoryAr: 'دبلوماسية السلام',
    categoryEn: 'Peace Diplomacy',
    titleAr: 'طاولة السلام والهدنة والتعويضات (Sit-Down / Truce / Reparations)',
    titleEn: 'Sit-Down Treaty, Truce & War Reparations',
    descAr: 'أنهِ الحرب عبر طاولة مفاوضات مخصّصة، أو هدنة مرنة مع الزخم، أو افرض تعويضات فورية عند التفوق الكاسح (+45+ زخم).',
    descEn: 'End war via custom Sit-Down Treaties, momentum-adjusted elastic Truces, or demand instant Reparations when Dominant (+45+ momentum).',
  },
  war_stance: {
    id: 'war_stance',
    categoryAr: 'عقيدة الحرب',
    categoryEn: 'War Doctrine',
    titleAr: 'عقيدة الحرب (Blockade / Guerrilla / Total War)',
    titleEn: 'War Stance (Blockade / Guerrilla / Total War)',
    descAr: 'حصار يستنزف 1.5% مرن يوميًا للطرفين • عصابات تخفض قتلاك -35% وترفع هروبك +12% في الكمائن • حرب شاملة (+16% هجوم). الإرهاق ≥50%/80% يخفض القوة النارية -10%/-22%!',
    descEn: 'Blockade drains elastic 1.5%/d symmetrically • Guerrilla cuts KIA -35% & adds +12% ambush escape • Total War adds +16% attack FP. Exhaustion ≥50%/80% cuts combat FP -10%/-22%!',
  },
  council_incite_coup: {
    id: 'council_incite_coup',
    categoryAr: 'مجلس العرّاب',
    categoryEn: 'Godfather Council',
    titleAr: 'تحريض على انقلاب المجلس (Incite Coup)',
    titleEn: 'Incite Commission Coup',
    descAr: 'يخفض شرعية العرّاب الـ AI بـ -18% ويشعل انتخابات طارئة فورية عند هبوطها إلى ≤20%!',
    descEn: 'Drops the AI Godfather’s legitimacy by -18% and triggers an Emergency Snap Election at ≤20%!',
    costOrRuleAr: '5% مرنة من ثروة العرّاب الـ AI (حد أدنى $15K) • يتطلب شرعية ≤65% أو 2+ دونات مؤيدين.',
    costOrRuleEn: 'Elastic 5% of AI Godfather NW ($15K floor) • Requires legitimacy ≤65% or 2+ friendly Dons.',
  },
  council_decree: {
    id: 'council_decree',
    categoryAr: 'مراسيم العرّاب العليا',
    categoryEn: 'Godfather Decrees',
    titleAr: 'مراسيم العرّاب وسياسة المجلس (Council 2.0)',
    titleEn: 'Godfather & Council 2.0 Decrees',
    descAr: 'إتاوة السوق، رشوة الشرطة، بلاغ FBI، حظر سوق، تثبيت أسعار، توجيه سلائف، ممر جمركي، Pax Mafiosa، وعقوبة المجلس — متاحة للعرّاب الحالي.',
    descEn: 'Market Tax, Bribe Precinct, FBI Tip-Off, Embargo, Price Floor, Precursor Quota, Customs Corridor, Pax Mafiosa & Sanction.',
    costOrRuleAr: 'التكاليف مرنة مع ثروة العرّاب وشرعية المجلس (الشرعية ≥85% تمنح خصم -10%؛ الشرعية <45% تضيف +22%–35%).',
    costOrRuleEn: 'Costs scale elastically with Godfather NW & Legitimacy (≥85% earns -10%; <45% pays +22%–35%).',
  },
  council_diplomacy: {
    id: 'council_diplomacy',
    categoryAr: 'دبلوماسية العائلات',
    categoryEn: 'Family Diplomacy',
    titleAr: 'اللوبي الانتخابي، الهدايا، التخريب، والخاوة',
    titleEn: 'Lobby Vote, Family Gift, Sabotage & Extort',
    descAr: 'اللوبي يضمن صوت الدون بالانتخابات • الهدية تحسّن العلاقة (+الشرف) • التخريب يعطّل قوافل الدون 4 أيام • الخاوة تنتزع كاش من الضعفاء (-شرف).',
    descEn: 'Lobby secures election votes • Gift improves relation (+Honor) • Sabotage halts convoys 4d • Extort extracts cash from weaker Dons (-Honor).',
    costOrRuleAr: 'كلها مسعّرة بمرونة كنسبة من ثروة الدون المستهدف (بلا أسقف منخفضة جامدة).',
    costOrRuleEn: 'All scale elastically as a percentage of the target Don’s Net Worth (zero low flat ceilings).',
  },
  council_underworld_wash: {
    id: 'council_underworld_wash',
    categoryAr: 'سمعة العالم السفلي',
    categoryEn: 'Underworld Standing',
    titleAr: 'توزيعات الشرف / استعراض القوة الدموي',
    titleEn: 'Underworld Tribute (+Honor) / Blood Statement (+Infamy)',
    descAr: 'توزيعات الشرف تدفع سمعتك نحو The Untouchable وتحسّن علاقات العائلات؛ واستعراض القوة يدفعك نحو The Infamous ويرفع الولاء والحرارة.',
    descEn: 'Honor Tribute shifts standing toward The Untouchable & boosts relations; Blood Statement shifts toward The Infamous (+Loyalty, +Heat).',
    costOrRuleAr: 'التكلفة مرنة تتصاعد مع ثروتك حتى تظل قرارًا ذا وزن في أواخر الحملة.',
    costOrRuleEn: 'Cost scales elastically with your wealth so standing shifts stay meaningful late-game.',
  },
  crew_sponsor: {
    id: 'crew_sponsor',
    categoryAr: 'العصابات الصاعدة',
    categoryEn: 'Rising Crews',
    titleAr: 'رعاية وتبنّي عصابة صاعدة (Sponsor Vassal)',
    titleEn: 'Sponsor Rising Crew',
    descAr: 'تموّل عصابة صاعدة فتصبح تابعة لك (Vassal) تدفع إتاوة يومية وتدعمك في المجلس وتنفّذ ضربات بالوكالة بـ 0% حرارة عليك.',
    descEn: 'Sponsors a Rising Crew as your loyal Vassal paying daily tribute, backing Council votes & executing 0-Heat Proxy Strikes.',
    costOrRuleAr: 'التكلفة مرنة ($35K حد أدنى + نسبة من حجم العصابة وثروة الراعي).',
    costOrRuleEn: 'Elastic cost ($35K floor + ratio of crew size & patron Net Worth).',
  },
  crew_poach: {
    id: 'crew_poach',
    categoryAr: 'العصابات الصاعدة',
    categoryEn: 'Rising Crews',
    titleAr: 'تحريض تابع على الانشقاق (Poach Vassal)',
    titleEn: 'Poach Rival Vassal',
    descAr: 'يدفع مبلغًا سريًا لإضعاف ولاء عصابة تابعة لدون منافس ودفعها للانشقاق والاستقلال.',
    descEn: 'Covertly undermines a rival Don’s vassal loyalty to trigger their breakaway.',
    costOrRuleAr: 'التكلفة مرنة ($20K حد أدنى + 3.5% فوق $300K من ثروة الدون الراعي).',
    costOrRuleEn: 'Elastic cost ($20K floor + 3.5% above $300K of current patron Don NW).',
  },
  vassal_proxy: {
    id: 'vassal_proxy',
    categoryAr: 'حروب الوكالة',
    categoryEn: 'Proxy Warfare',
    titleAr: 'ضربة بالوكالة (Proxy Strike)',
    titleEn: 'Vassal Proxy Strike',
    descAr: 'تأمر عصابتك التابعة بضرب دون منافس نيابةً عنك — 0% حرارة و0 مطلوبية FBI عليك!',
    descEn: 'Orders your sponsored vassal to strike a rival Don on your behalf—0% Heat & 0 FBI WP on you!',
    costOrRuleAr: '2.5% مرنة من ثروة الدون المستهدف (حد أدنى $10K).',
    costOrRuleEn: 'Elastic 2.5% of target Don Net Worth ($10K floor).',
  },
  crew_petition_vote: {
    id: 'crew_petition_vote',
    categoryAr: 'مجلس العرّاب',
    categoryEn: 'Commission Admission',
    titleAr: 'التصويت على انضمام عصابة صاعدة للمجلس',
    titleEn: 'Vote on Rising Crew Admission',
    descAr: 'صوّت بقبول العصابة الصاعدة كـ Don جديد في المجلس (يتطلب أغلبية صارمة >50%) أو رفضها وتأجيل طلبها 15 يومًا.',
    descEn: 'Vote Yes to admit the qualified crew as a full Commission Don (>50% strict majority) or No to defer 15 days.',
  },
  election_vote: {
    id: 'election_vote',
    categoryAr: 'انتخابات العرّاب',
    categoryEn: 'Godfather Election',
    titleAr: 'التصويت لانتخاب عرّاب المجلس',
    titleEn: 'Cast Commission Election Vote',
    descAr: 'اختر مرشحك لكرسي العرّاب (أو رشّح نفسك!). العرّاب يتحكم في المراسيم العليا وضرائب السوق وحماية القوافل.',
    descEn: 'Cast your Commission ballot for yourself or an allied Don to claim the Godfather Chair and its strategic decrees.',
  },
  sandbox_control: {
    id: 'sandbox_control',
    categoryAr: 'مختبر التجارب (Sandbox)',
    categoryEn: 'Sandbox Lab Control',
    titleAr: 'أداة تحكم فورية في مختبر Sandbox',
    titleEn: 'Sandbox Lab Instant Control',
    descAr: 'تعدّل حالة العالم فورًا لتجربة الاقتصاد أو الحروب أو المداهمات بحرية تامة دون التأثير على إنجازاتك الحقيقية.',
    descEn: 'Instantly modifies live simulation state for free-play testing with zero impact on real achievements or Hall of Fame.',
  },
  spectator_control: {
    id: 'spectator_control',
    categoryAr: 'وضع المشاهد (AI vs AI)',
    categoryEn: 'Spectator Observer',
    titleAr: 'أدوات مراقبة العالم الحي (Spectator Mode)',
    titleEn: 'Live AI-vs-AI Spectator Controls',
    descAr: 'شاهد الدونز الـ AI يتنافسون ويتحالفون ويتحاربون تلقائيًا، وتفحّص أسواقهم وملفاتهم ومصانعهم في وضع القراءة فقط.',
    descEn: 'Watch AI Dons trade, ally, and wage wars automatically, and inspect their dossiers, facilities, and city markets read-only.',
  },
  modal_close_confirm: {
    id: 'modal_close_confirm',
    categoryAr: 'تحكم النافذة',
    categoryEn: 'Dialog Control',
    titleAr: 'تأكيد أو إغلاق النافذة',
    titleEn: 'Confirm or Close Panel',
    descAr: 'يغلق النافذة الحالية أو يؤكد الإجراء المعروض بأمان.',
    descEn: 'Safely closes the current modal or confirms the highlighted action.',
  },
};

/**
 * 3-Tier Universal Button Help Resolver (v5.2.0):
 * 1) Explicit `data-help="..."`
 * 2) Semantic `data-*` / `data-tour` attributes across tabs & modals
 * 3) Intelligent bilingual label & context matcher so EVERY single button across all 51 UI files
 *    returns a clear, helpful explanation tailored for new players!
 */
export function resolveButtonHelpEntry(el: InspectableElement): ButtonHelpEntry | null {
  const explicit = el.getAttribute('data-help');
  if (explicit && BUTTON_HELP_CATALOG[explicit]) {
    return BUTTON_HELP_CATALOG[explicit];
  }

  // Tier 2: Semantic data-* attribute matching
  if (el.hasAttribute('data-war-field-assassination')) return BUTTON_HELP_CATALOG.war_assassination;
  if (el.hasAttribute('data-war-blood-alliance')) return BUTTON_HELP_CATALOG.war_blood_alliance;
  if (el.hasAttribute('data-war-break-alliance')) return BUTTON_HELP_CATALOG.war_break_alliance;
  if (el.hasAttribute('data-war-call-ally') || el.hasAttribute('data-cta-accept') || el.hasAttribute('data-cta-decline')) {
    return BUTTON_HELP_CATALOG.war_call_ally;
  }
  if (el.hasAttribute('data-don-recon-btn')) return BUTTON_HELP_CATALOG.war_don_recon;
  if (el.hasAttribute('data-don-mole-btn')) return BUTTON_HELP_CATALOG.war_don_mole;
  if (el.hasAttribute('data-war-strike-planner') || el.hasAttribute('data-strike-approach')) return BUTTON_HELP_CATALOG.war_strike_planner;
  if (el.hasAttribute('data-war-send-ultimatum') || el.hasAttribute('data-ult-clause')) return BUTTON_HELP_CATALOG.war_ultimatum;
  if (el.hasAttribute('data-war-police-leak')) return BUTTON_HELP_CATALOG.war_police_leak;
  if (el.hasAttribute('data-war-joint-pact')) return BUTTON_HELP_CATALOG.war_joint_pact;
  if (el.hasAttribute('data-war-intercept-convoy')) return BUTTON_HELP_CATALOG.war_convoy;
  if (el.hasAttribute('data-war-turf-ambush')) return BUTTON_HELP_CATALOG.war_turf_ambush;
  if (
    el.hasAttribute('data-war-theater-sitdown') ||
    el.hasAttribute('data-war-theater-truce') ||
    el.hasAttribute('data-war-theater-reparations') ||
    el.hasAttribute('data-warfare-reparations') ||
    el.hasAttribute('data-peace-offer-accept') ||
    el.hasAttribute('data-peace-offer-reject')
  ) {
    return BUTTON_HELP_CATALOG.war_sitdown;
  }
  if (el.hasAttribute('data-war-stance-btn')) return BUTTON_HELP_CATALOG.war_stance;
  if (el.hasAttribute('data-council-incite-coup')) return BUTTON_HELP_CATALOG.council_incite_coup;
  if (el.hasAttribute('data-crew-sponsor-btn')) return BUTTON_HELP_CATALOG.crew_sponsor;
  if (el.hasAttribute('data-crew-poach-btn')) return BUTTON_HELP_CATALOG.crew_poach;
  if (el.hasAttribute('data-vassal-proxy-btn')) return BUTTON_HELP_CATALOG.vassal_proxy;
  if (el.hasAttribute('data-hold-inspect-toggle')) return BUTTON_HELP_CATALOG.hold_inspect_toggle;
  if (el.hasAttribute('data-topbar-profile')) return BUTTON_HELP_CATALOG.topbar_profile;
  if (el.hasAttribute('data-topbar-updates')) return BUTTON_HELP_CATALOG.topbar_updates;
  if (el.hasAttribute('data-topbar-main-menu')) return BUTTON_HELP_CATALOG.topbar_surrender;
  if (el.hasAttribute('data-desktop-bell') || el.hasAttribute('data-mobile-bell')) return BUTTON_HELP_CATALOG.topbar_alerts;
  if (el.hasAttribute('data-sandbox-reveal-intel') || el.hasAttribute('data-sandbox-peace-offer') || el.hasAttribute('data-sandbox-spike-warzone')) {
    return BUTTON_HELP_CATALOG.sandbox_control;
  }
  if (el.hasAttribute('data-bank-subtab')) return BUTTON_HELP_CATALOG.bank_launder;
  if (el.hasAttribute('data-lending-tier') || el.hasAttribute('data-lending-source') || el.hasAttribute('data-lending-dest')) {
    return BUTTON_HELP_CATALOG.bank_lending;
  }
  if (el.hasAttribute('data-gang-bulk-btn')) return BUTTON_HELP_CATALOG.gang_recruit;

  const desktopBtn = el.getAttribute('data-desktop-btn');
  if (desktopBtn === 'codex') return BUTTON_HELP_CATALOG.topbar_codex;
  if (desktopBtn === 'academy') return BUTTON_HELP_CATALOG.topbar_academy;
  if (desktopBtn === 'ledger') return BUTTON_HELP_CATALOG.topbar_ledger;
  if (desktopBtn === 'save') return BUTTON_HELP_CATALOG.topbar_save_load;

  const tour = el.getAttribute('data-tour') || '';
  if (tour === 'topbar-ledger') return BUTTON_HELP_CATALOG.topbar_ledger;
  if (tour === 'topbar-heat') return BUTTON_HELP_CATALOG.topbar_heat;
  if (tour === 'topbar-cargo') return BUTTON_HELP_CATALOG.topbar_cargo;
  if (tour === 'topbar-debt') return BUTTON_HELP_CATALOG.topbar_debt;
  if (tour === 'bank-offshore-card') return BUTTON_HELP_CATALOG.bank_offshore;
  if (tour === 'bank-upgrade-front') return BUTTON_HELP_CATALOG.bank_upgrade;
  if (tour === 'heat-godark-btn') return BUTTON_HELP_CATALOG.heat_go_dark;
  if (tour === 'heat-dossier-btn') return BUTTON_HELP_CATALOG.heat_burn_dossier;
  if (tour === 'heat-scapegoat-btn') return BUTTON_HELP_CATALOG.heat_scapegoat;
  if (tour.startsWith('travel-city-')) return BUTTON_HELP_CATALOG.travel_city;
  if (tour.startsWith('nav-tab-')) return BUTTON_HELP_CATALOG.nav_tab;

  // Tier 3: Universal Bilingual Label & Context Pattern Matching (zero silent buttons!)
  const raw = `${el.getAttribute('aria-label') || ''} ${el.textContent || ''}`
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (!raw) return null;

  if (/\+1\s*d|\+7\s*d|\+30|end day|إنهاء اليوم|تقدم|auto\s*end|تلقائي/.test(raw)) return BUTTON_HELP_CATALOG.topbar_end_day;
  if (/rewind|العودة بالزمن|تراجع يوم/.test(raw)) return BUTTON_HELP_CATALOG.topbar_rewind;

  if (/hoard|شفط|تخزين بالمخزن/.test(raw)) return BUTTON_HELP_CATALOG.market_hoard;
  if (/peak dump|تفريغ الذروة/.test(raw)) return BUTTON_HELP_CATALOG.market_peak_dump;
  if (/auto-drip|heat breaker|spoilage|التصريف الآلي|أوامر ذكية/.test(raw)) return BUTTON_HELP_CATALOG.market_smart_orders;
  if (/stash|مخزن سري|فتح مخزن|ترقية المخزن/.test(raw)) return BUTTON_HELP_CATALOG.market_stash_upgrade;
  if (/deposit to stash|withdraw from stash|إيداع بالمخزن|سحب من المخزن/.test(raw)) return BUTTON_HELP_CATALOG.market_stash_transfer;
  if (/precursor|سلائف|برميل/.test(raw)) return BUTTON_HELP_CATALOG.market_precursors;
  if (/undercut|squeeze|سياسة الاحتكار/.test(raw)) return BUTTON_HELP_CATALOG.market_cartel_policy;
  if (/refresh tenders|تحديث العقود|bulk|حاوية|escort|تأمين القافلة|post order|نشر عرض/.test(raw)) return BUTTON_HELP_CATALOG.market_bulk_order;
  if (/wholesale|جملة/.test(raw)) return BUTTON_HELP_CATALOG.market_wholesale;
  if (/^\+\d|^max\b|^أقصى|^الأقصى|شراء|buy\b/.test(raw)) return BUTTON_HELP_CATALOG.market_buy;
  if (/^-\d|sell all|بيع الكل|no demand|لا طلب|^بيع|^sell\b/.test(raw)) return BUTTON_HELP_CATALOG.market_sell;
  if (/matrix|cards|المصفوفة|البطاقات|all \(|الكل \(/.test(raw)) return BUTTON_HELP_CATALOG.market_filter;

  if (/collect|استلام/.test(raw)) return BUTTON_HELP_CATALOG.assets_collect;
  if (/mothball|تجميد|استئناف/.test(raw)) return BUTTON_HELP_CATALOG.assets_mothball;
  if (/liquidate|تصفية المصنع|بيع المصنع/.test(raw)) return BUTTON_HELP_CATALOG.assets_liquidate;
  if (/shell cover|overdrive|dirty dumping|تغطية واجهة|التشغيل الأقصى/.test(raw)) return BUTTON_HELP_CATALOG.assets_method;
  if (/shell import|black market|استيراد نظيف|سوق سوداء/.test(raw)) return BUTTON_HELP_CATALOG.assets_contract;
  if (/garrison|حامية/.test(raw)) return BUTTON_HELP_CATALOG.assets_garrison;
  if (/build|بناء|إنشاء مصنع|refinery|microlab|estate|complex/.test(raw)) return BUTTON_HELP_CATALOG.assets_build;

  if (/loyalty bonus|مكافأة ولاء/.test(raw)) return BUTTON_HELP_CATALOG.gang_bonus;
  if (/armory|ammo depot|الترسانة|مخزن الذخيرة/.test(raw)) return BUTTON_HELP_CATALOG.gang_armory_upgrade;
  if (/ammo|ذخيرة|maintain|صيانة|pistol|smg|rifle|ak|sniper|hmg|rpg|سلاح/.test(raw)) return BUTTON_HELP_CATALOG.gang_weapon_buy;
  if (/driver|lawyer|safe house|passport|escape vehicle|سائق|محامي|مخبأ|جواز|سيارة هروب/.test(raw)) return BUTTON_HELP_CATALOG.gang_inner_circle;
  if (/dismiss|تسريح/.test(raw)) return BUTTON_HELP_CATALOG.gang_dismiss;
  if (/recruit|hire|تجنيد|soldier|sicario|militia|specops|dealer|courier|capo/.test(raw)) return BUTTON_HELP_CATALOG.gang_recruit;
  if (/doctrine|عقيدة الجناح|tier \d|step down/.test(raw)) return BUTTON_HELP_CATALOG.gang_doctrine;

  if (/safe max|launder|غسيل|الحد الآمن/.test(raw)) return BUTTON_HELP_CATALOG.bank_launder;
  if (/legit|balanced|skim|شرعي|متوازن|شفط/.test(raw)) return BUTTON_HELP_CATALOG.bank_front_mode;
  if (/offshore|أوفشور|zurich/.test(raw)) return BUTTON_HELP_CATALOG.bank_offshore;
  if (/transfer|تحويل|deposit|withdraw|إيداع|سحب/.test(raw)) return BUTTON_HELP_CATALOG.bank_transfer;
  if (/credit|ائتمان|repay|سداد القرض/.test(raw)) return BUTTON_HELP_CATALOG.bank_credit;
  if (/lombard|لومبارد/.test(raw)) return BUTTON_HELP_CATALOG.bank_lombard;
  if (/issue loan|enforce|extend|seize|إقراض|تحصيل|تمديد|مصادرة/.test(raw)) return BUTTON_HELP_CATALOG.bank_lending;
  if (/loan shark|street hustle|مرابي|شغلانة شارع/.test(raw)) return BUTTON_HELP_CATALOG.bank_emergency;
  if (/upgrade|downgrade|ترقية|تخفيض/.test(raw)) return BUTTON_HELP_CATALOG.bank_upgrade;

  if (/go dark|اختفاء|abort lay-low|إلغاء الاختفاء/.test(raw)) return BUTTON_HELP_CATALOG.heat_go_dark;
  if (/burn dossier|طمس الملفات/.test(raw)) return BUTTON_HELP_CATALOG.heat_burn_dossier;
  if (/scapegoat|كبش فداء/.test(raw)) return BUTTON_HELP_CATALOG.heat_scapegoat;
  if (/fight|stand ground|اشتباك|قتال|مواجهة/.test(raw)) return BUTTON_HELP_CATALOG.crisis_fight;
  if (/bribe|tribute|رشوة|إتاوة/.test(raw)) return BUTTON_HELP_CATALOG.crisis_bribe;
  if (/escape|flee|هروب|انسحاب/.test(raw)) return BUTTON_HELP_CATALOG.crisis_escape;
  if (/fall guy|bodyguard|تضحية الحرس/.test(raw)) return BUTTON_HELP_CATALOG.crisis_fall_guy;
  if (/legal defense|bail|plea|flip|دفاع قانوني|كفالة|صفقة|وشاية/.test(raw)) return BUTTON_HELP_CATALOG.trial_choice;

  if (/gather|استخبارات|kompromat|ملف ابتزاز/.test(raw)) return BUTTON_HELP_CATALOG.law_gather_intel;
  if (/wiretap|media fixer|iron nerve|تنصت|إعلامي|أعصاب/.test(raw)) return BUTTON_HELP_CATALOG.law_perk;
  if (/blackmail|expunge|plant mole|ابتزاز|مسح ملف|زرع مخبر/.test(raw)) return BUTTON_HELP_CATALOG.law_blackmail;
  if (/direct threat|تهديد مباشر/.test(raw)) return BUTTON_HELP_CATALOG.law_threat;
  if (/cover tracks|cut loose|call favor|طمس الأثر|فصل المخبر|خدمة/.test(raw)) return BUTTON_HELP_CATALOG.law_mole_manage;

  if (/smash & grab|loot & burn|stronghold|حرق المصنع|نهب المصنع|تصفية المقر|capitulation|استسلام/.test(raw)) return BUTTON_HELP_CATALOG.war_raid_site;
  if (/truce|sit-down|reparations|هدنة|سلام|تعويضات/.test(raw)) return BUTTON_HELP_CATALOG.war_sitdown;
  if (/sabotage|lobby|gift|extort|تخريب|لوبي|هدية|خاوة/.test(raw)) return BUTTON_HELP_CATALOG.council_diplomacy;
  if (/embargo|price floor|precursor quota|corridor|pax mafiosa|sanction|market tax|fbi tip|حظر|تثبيت|ممر جمركي|عقوبة|إتاوة السوق/.test(raw)) return BUTTON_HELP_CATALOG.council_decree;
  if (/honor tribute|blood statement|توزيعات شرف|استعراض قوة/.test(raw)) return BUTTON_HELP_CATALOG.council_underworld_wash;
  if (/vote yes|vote no|approve seat|reject|تصويت:/.test(raw)) return BUTTON_HELP_CATALOG.crew_petition_vote;
  if (/vote|صوّت|انتخاب/.test(raw)) return BUTTON_HELP_CATALOG.election_vote;
  if (/travel|fly|سفر|سافر|طيران/.test(raw)) return BUTTON_HELP_CATALOG.travel_city;

  if (/codex|الدليل|الموسوعة/.test(raw)) return BUTTON_HELP_CATALOG.topbar_codex;
  if (/academy|تدريب|الأكاديمية/.test(raw)) return BUTTON_HELP_CATALOG.topbar_academy;
  if (/ledger|السجل الأسود|تصدير csv|export/.test(raw)) return BUTTON_HELP_CATALOG.topbar_ledger;
  if (/save|load|حفظ|تحميل/.test(raw)) return BUTTON_HELP_CATALOG.topbar_save_load;
  if (/profile|achievements|ملف الزعيم|الإنجازات/.test(raw)) return BUTTON_HELP_CATALOG.topbar_profile;
  if (/theme|classic|neon|الثيم|نيون|كلاسيك/.test(raw)) return BUTTON_HELP_CATALOG.topbar_theme;
  if (/english|العربية|لغة/.test(raw)) return BUTTON_HELP_CATALOG.topbar_lang;
  if (/sandbox|المختبر|spawn|preset|dry-run/.test(raw)) return BUTTON_HELP_CATALOG.sandbox_control;
  if (/spectator|مشاهد|observer/.test(raw)) return BUTTON_HELP_CATALOG.spectator_control;
  if (/surrender|restart|new game|main menu|استسلام|إعادة|القائمة الرئيسية/.test(raw)) return BUTTON_HELP_CATALOG.topbar_surrender;
  if (/close|cancel|got it|إغلاق|إلغاء|فهمت/.test(raw)) return BUTTON_HELP_CATALOG.modal_close_confirm;
  if (/market|travel|assets|gang|bank|mafia|law|السوق|السفر|المصانع|العصابة|البنك|المافيا|القانون/.test(raw)) return BUTTON_HELP_CATALOG.nav_tab;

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
