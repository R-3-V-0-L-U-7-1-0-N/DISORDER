export type UpdateChangeKind = 'feature' | 'improvement' | 'fix';

export interface GameUpdateChange {
  kind: UpdateChangeKind;
  ar: string;
  en: string;
}

export interface GameUpdateRelease {
  version: string;
  date: string;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  highlights: GameUpdateChange[];
}

export const GAME_UPDATES: readonly GameUpdateRelease[] = [
  {
    version: 'v6.10.1',
    date: '2026-12-31',
    badgeAr: 'أحدث إصدار',
    badgeEn: 'LATEST',
    titleAr: 'صقل ما بعد فحص الـ QA الشامل وإصلاح شريط القائمة الرئيسية على الموبايل — v6.10.1',
    titleEn: 'v6.10.1 — Post-QA Stress Audit Polish, MainMenu Mobile Header Fit & Go Dark Manhunt Floor',
    summaryAr:
      'إصدار صقل جراحي مبني على نتائج حزمة فحص الـ QA الشاملة على v6.10.0 (versionCode 22): تصغير شارة REVOLUTION GAMES في الشريط العلوي للقائمة الرئيسية على الشاشات الضيقة لمنح رقم الإصدار v6.10.1 مساحة واضحة تمامًا دون تداخل مع زر الثيم أو اللغة، إزالة تكرار لقب «Don Don / الدون الدون» من 6 مواضع في رسائل الاغتيال والكمائن والمجلس والـ RICO عبر الدالة الموحّدة withDonTitleAr/En، سدّ ثغرة EXPLOIT_GODARK_FBI_DODGE بفرض حد أدنى واقعي لمخاطرة مداهمة الـ FBI أثناء الاختباء عند حرارة 90%+ أو لائحة اتهام 95%+ حتى على Easy، وتحسين منطق نجاة بوت playtest-2m.ts على Legendary.',
    summaryEn:
      'Surgical QA polish release based on the full v6.10.0 stress audit (`versionCode 22`): shrinks the `REVOLUTION GAMES` studio pill in `MainMenu` on compact mobile viewports so the `v6.10.1` version badge always renders with clean breathing room and zero overlap against the Theme/Language toggles; eliminates duplicate `"Don Don"` / `"الدون الدون"` titles across 6 engine log/gameover sites (`mafiaAmbush.ts`, `dayAdvancer.ts`, `warfareCore.ts`, `warfareDepth.ts`) via `withDonTitleAr/En`; hardens `EXPLOIT_GODARK_FBI_DODGE` with a real minimum federal sweep floor during 90%+ Heat Manhunts or 95%+ Indictments even on Easy; and tunes `scripts/playtest-2m.ts` crisis defense.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'شريط القائمة الرئيسية على الموبايل (`MainMenu`): استبدال أيقونة النجمة بشعار الاستوديو الرسمي (`logo-revolution-games.webp`) داخل شارة `REVOLUTION GAMES` وموازنة أبعاد الشريط العلوي وتوسيط رقم الإصدار `v6.10.1` تلقائيًا دون فراغ أو قصّ على كل شاشات الهواتف.',
        en: 'Balanced Mobile Header & Studio Emblem (`MainMenu`): Replaced the star icon inside the `REVOLUTION GAMES` pill with the official developer emblem (`logo-revolution-games.webp`) and balanced mobile spacing so `v6.10.1` centers cleanly with zero clipping or awkward gap.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح تكرار لقب «Don Don / الدون الدون» في 6 مواضع بالمحرك: توحيد صياغة ألقاب الدونز عبر `withDonTitleAr` و`withDonTitleEn` في رسائل الاغتيال والكمائن وخلافة مجلس العرّاب وإحباط ملفات الـ RICO.',
        en: 'Zero Duplicate "Don Don" Titles: Unified all 6 remaining manual `Don ${name}` / `الدون ${name}` strings in `mafiaAmbush.ts`, `dayAdvancer.ts`, `warfareCore.ts`, and `warfareDepth.ts` through `withDonTitleAr/En`.',
      },
      {
        kind: 'fix',
        ar: 'تشديد مطاردة الـ FBI أثناء الاختباء (`Go Dark` عند حرارة 90%+ أو لائحة اتهام 95%+): فرض حد أدنى فعلي لمخاطرة المداهمة الفيدرالية يغلق ثغرة `EXPLOIT_GODARK_FBI_DODGE` على صعوبة Easy مع الحفاظ الكامل على تبريد الاختباء في الحالات العادية.',
        en: 'Go Dark 90%+ Manhunt Floor (`EXPLOIT_GODARK_FBI_DODGE` Seal): Enforces a real minimum federal sweep floor when hiding under 90%+ Heat or a 95%+ Indictment (even on Easy), keeping normal Go Dark cooling intact.',
      },
    ],
  },
  {
    version: 'v6.10.0',
    date: '2026-12-31',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'اقتصاد العالم الحي 5.0 (الموجة 2): إنهاء الـ Ping-Pong، الجغرافيا الإقليمية، ذاكرة المخزون وتكافؤ الـ 4 وكالات — v6.10.0',
    titleEn: 'v6.10.0 — Living World Trade 5.0 (Wave 2): Regional Travel Matrix, Supply Depletion Memory, Trade Circuits & Full AI Parity',
    summaryAr:
      'إعادة هندسة كاملة لتدفق التجارة العالمية والترحال عبر الـ 24 مدينة واستكمال عقيدة التكافؤ الشامل (Wave 2 • versionCode 18): إنهاء حلقة الـ Ping-Pong (A ↔ B) بالمنطق الاقتصادي البحت عبر ذاكرة استنزاف المخزون المستمرة (supplyDepletion بتعافٍ تدريجي 20%/يوم وعلاوة ندرة حتى +25% مع تشبّع ألصق 0.90)، خريطة سفر جغرافية من 6 أقاليم (getRouteTravelMetrics: 1 يوم و65% تذكرة داخل نفس الإقليم، يومان للمجاور، 3 أيام عبر القارات)، حلقات تجارية موجّهة بدون رحلات عودة فاضية عبر سلع تصدير ثانوية للمدن الفاخرة (0.70×–0.74×)، إقليمية الـ 75% Market Makers (1.45× داخل نفس الإقليم)، إطالة أعمار الأحداث العالمية (5–8 أيام) وعقود Bulk (7 أيام على 6 موانئ) وإضافة إشارات السوق الحية في TravelTab، مع سفر فعلي متعدد الأيام للدونز (inTransitDaysLeft) ومطاردة الـ 4 وكالات القانونية وتآكل الحصص الخاملة وحماية الأونلاين ضد تخطي النشرة الحمراء 5★.',
    summaryEn:
      'Complete Living World Trade 5.0 & Grand Symmetry Wave 2 overhaul (`versionCode 18`): eliminates repetitive `A ↔ B` Ping-Pong travel through pure emergent economics with persistent city shelf depletion (`supplyDepletion`, ~20%/day refill + up to +25% scarcity lift + stickier `0.90` saturation retention), a 6-region geographic travel matrix (`getRouteTravelMetrics`: 1d @ 65% fare intra-region, 2d adjacent, 3d long-haul), Directed Trade Circuits giving all 6 Luxury hubs non-reciprocal export goods (`0.70x–0.74x`), regionalized 75% Market Maker physical supply (`1.45x` regional weight), longer chaseable World Events (5–8d) & 6-slot 7d Bulk Tenders, Live Market Intel badges in `TravelTab`, multi-day AI Don transit (`inTransitDaysLeft`), AI No-Fly & Council Decree parity, 4-agency AI Law Enforcement (`local_pd`/`fbi`/`customs_dea`/`interpol`), idle AI Market Share decay & Monopoly Skim, Rising Crew OpEx/wages/heat busts, and an Online MP 5★ Red Notice Fake Passport security fix.',
    highlights: [
      {
        kind: 'feature',
        ar: 'ذاكرة المخزون الحقيقية (Supply Depletion) + الحلقات التجارية الموجّهة (Directed Trade Circuits): سحب مخزون أي مدينة (شراء أو تكديس أو شراء دون AI) يفرّغ أرففها فعليًا وتتعافى تدريجيًا (+20%/يوم) مع تشبّع ألصق (0.90)، بينما تضيف المدن الفاخرة الـ 6 سلع تصدير ثانوية غير متبادلة (0.70×–0.74×) لإنهاء الرحلات الفاضية وتحويل الخريطة لحلقات A → B → C.',
        en: 'Persistent Supply Depletion & Directed Trade Circuits: Buying or hoarding genuinely draws down city shelves (refilling ~20%/day with up to +25% scarcity lift & stickier `0.90` saturation), while all 6 Luxury hubs gain non-reciprocal secondary export commodities (`0.70x–0.74x`) to eliminate empty return legs.',
      },
      {
        kind: 'feature',
        ar: 'خريطة المسافات الجغرافية (6 أقاليم) + رادار السوق الحي + إقليمية الـ 75% Market Makers: حساب زمن وتكلفة السفر حسب القارة بين مدينتك والوجهة (`getRouteTravelMetrics`)، ترجيح مصانع نفس الإقليم بـ 1.45×، تمديد الأحداث العالمية إلى 5–8 أيام وعقود Bulk إلى 7 أيام (6 عقود متنوعة)، وإظهار شارات المخزون والتشبّع والعطش في أطلس السفر حتى مع الشنطة الفاضية.',
        en: '6-Region Travel Matrix, Live Atlas Intel & Regionalized 75% Supply: Dynamic `from -> to` transit days & fares (`getRouteTravelMetrics`), `1.45x` regional weight on Asset-Backed Market Maker supply, longer 5–8d Global Events & 7d 6-slot Bulk Tenders, plus compact Stock/Saturated/Thirst intel badges on `TravelTab`.',
      },
      {
        kind: 'fix',
        ar: 'استكمال التكافؤ الشامل 5.0 وإصلاح ثغرة الأونلاين 5★: سفر فعلي متعدد الأيام للدونز (`inTransitDaysLeft`) واحترام حظر الطيران ومراسيم العرّاب الاقتصادية، توسيع ملفات الدونز لجميع الوكالات الأربع (`customs_dea` و`interpol`)، تآكل حصص الدونز الخاملة (-2%/يوم) + Street Skim متماثل، مصاريف وأجور وحرارة حقيقية للعصابات الصاعدة، وسدّ ثغرة تخطي النشرة الحمراء 5★ بالجواز المزور في سيرفر الأونلاين.',
        en: 'Full Grand Symmetry 5.0 & Online 5★ Security Seal: Multi-day AI Don transit (`inTransitDaysLeft`), AI No-Fly & Council Decree profit parity, 4-agency AI Law cases (`customs_dea`/`interpol`), idle AI market-share decay (-2%/d) & Monopoly Skim, Rising Crew OpEx/wages/heat busts, and Online MP 5★ Red Notice / Interpol Indictment Fake Passport bypass fix.',
      },
    ],
  },
  {
    version: 'v6.9.0',
    date: '2026-12-31',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'التكافؤ الاقتصادي الشامل 5.0: خزائن الدونز الحقيقية، سيولة حاويات الكارتيل، وتنفيذ مؤامرات الـ AI — v6.9.0',
    titleEn: 'v6.9.0 — Grand Symmetry Economy 5.0: Real Don Treasuries, Counterparty Cartel Bulk, Real Syndicate Loans & Live AI Plots',
    summaryAr:
      'أكبر عملية تطهير لمبدأ التكافؤ الشامل في المحرك (Wave 1 • versionCode 17): إلغاء التصفير الصباحي لكاش الدونز (netWorth × 65%) وبناء دفتر خزينة حقيقي موحّد (adjustSyndicateDonTreasury) يخصم مصاريف المصانع وأجور المقاتلين وتكلفة السلائف والاستطلاع والمؤامرات ومعاهدات الـ AI وإتاوة التابعين ومرسوم ضريبة السوق فعليًا بدون طباعة أموال، ربط إنتاج مصانع الدونز (storedQty) بتصريف يومي حقيقي في مدنهم مع تشبّع سوقي وسحب عروض الجملة منه، تحويل بورصة Cartel Bulk إلى نظام أطراف مقابلة حقيقي (75% دونز يشترون من كاشهم الفعلي + 25% سقف وسطاء الميناء + بيع جزئي تدريجي Partial Fills + تشبّع وتبريد عطش حقيقي)، ربط كاش الدونز فعليًا في قروض المافيا والإقراض وهدايا العائلات ورشاوى المجلس، وتفعيل تنفيذ مؤامرات الـ AI السرية (buy_capo) ضد اللاعب مع عزل المؤامرات غير المكشوفة عن واجهة Shadow Plots.',
    summaryEn:
      'Comprehensive Grand Symmetry Economy 5.0 audit seal (Wave 1 • `versionCode 17`): eliminates the daily 65% Don cash reset and introduces atomic Don treasury accounting (`adjustSyndicateDonTreasury`) so facility OpEx, gang wages, chemical precursors, Field Recon, Shadow Plots, AI-to-AI Treaties, Vassal Don Tributes, and Godfather `market_tax` genuinely debit and credit real Don treasuries with zero thin-air cash printing; connects AI Don facility `storedQty` to real daily market liquidation (with city saturation) and physical wholesale lots; upgrades `Cartel Bulk` to real counterparty matching (75% AI Dons spending real liquid cash + 25% bounded Port Broker floor + Partial Fills + city saturation & thirst relief, while Buy Orders pay supplying Dons); wires real Don liquidity into Syndicate Loans, Loan Shark Desk lending, Family Gifts, Council Lobbying & Wholesale buys; and activates live AI `buy_capo` conspiracies against the player while keeping unexposed enemy plots hidden in `ShadowPlotsPanel`.',
    highlights: [
      {
        kind: 'fix',
        ar: 'دفتر خزينة حقيقي للدونز وإغلاق كل ثغرات طباعة الأموال: إلغاء إعادة ضبط don.cash اليومية، وربط كل التدفقات المالية بين اللاعب والدونز بخصم وإيداع حقيقي متماثل عبر adjustSyndicateDonTreasury (مصاريف المصانع، الأجور، السلائف الكيميائية، إتاوة الدون التابع، مرسوم market_tax، هدايا العائلات، رشوة الانتخابات، وشراء الجملة).',
        en: 'Real Don Treasury Accounting (Zero Thin-Air Cash): Eliminated the daily `netWorth * 0.65` cash overwrite and routed Facility OpEx, Gang Wages, Chemical Precursors, Vassal Don Tributes, `market_tax`, Family Gifts, Council Lobbying, Field Recon, AI Treaties & Wholesale buys through atomic `adjustSyndicateDonTreasury`.',
      },
      {
        kind: 'feature',
        ar: 'بورصة حاويات الكارتيل الحقيقية (Cartel Bulk 3.0 — 75%/25% + البيع الجزئي): الدونز النشطون يشترون عروضك من كاشهم الحقيقي بحد 35% من سيولتهم وتُخصم فعليًا بأسمائهم، مع سقف سيولة يومي لوسطاء الميناء (الـ 25%) وبيع جزئي تدريجي (Partial Fills) للشحنات الضخمة وتطبيق تشبّع سوقي وتبريد عطش حقيقي على المدينة، مع تحويل ضمان أوامر الشراء للدون المورّد.',
        en: 'Real Counterparty Cartel Bulk 3.0 (75% Dons / 25% Port Floor + Partial Fills): Active Dons purchase your Sell Orders using real liquid cash (up to 35% per Don, named in Pager/Ledger), backed by a bounded 25% Port Broker floor, gradual Partial Fills for mega-lots, real city Saturation & Thirst relief, and real Escrow payouts to supplying Dons on Buy Orders.',
      },
      {
        kind: 'fix',
        ar: 'تكافؤ بنك المافيا وتنفيذ مؤامرات الـ AI السرية: سحب وإعادة أصل وفائدة قروض الدونز وإقراض الدونز من خزائنهم الفعلية (مع تعثّر حقيقي للدون المفلس)، وتفعيل تنفيذ مؤامرات buy_capo المعادية ضد اللاعب عند اكتمالها (أو إحباط سرقة الكاش عند كشفها بمخبرك) مع إخفاء المؤامرات غير المكشوفة وفصل خاناتها في ShadowPlotsPanel.',
        en: 'Syndicate Banking Parity & Live AI Conspiracies: Wired real Don cash disbursement/repayment and insolvency defaults across `borrowFromSyndicateDon`, `repaySyndicateLoan`, and Loan Shark Desk lending; fixed AI `buy_capo` plots so they mature and strike the player (or get foiled by Cartel Moles) while isolating unexposed enemy plots in `ShadowPlotsPanel`.',
      },
    ],
  },
  {
    version: 'v6.8.2',
    date: '2026-12-30',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إصلاح الفراغ الأسود مع لوحة المفاتيح على أندرويد وتوحيد امتدادات الحفظ (.dsave / .dprofile) — v6.8.2',
    titleEn: 'v6.8.2 — Android Keyboard Double-IME Fix, Scrollable Confirm Modals & Official .dsave / .dprofile Rebrand',
    summaryAr:
      'إصلاح جذري لمظهر لوحة المفاتيح على أندرويد وتوحيد هوية ملفات الحفظ (versionCode 16): إلغاء الخصم المزدوج لارتفاع الكيبورد (Double IME Inset) الذي كان يُظهر مساحة سوداء فوق لوحة المفاتيح ويضغط النوافذ عبر جعل MainActivity المصدر الوحيد لحساب WindowInsetsCompat (Math.max(sysBars.bottom, ime.bottom)) مع ضبط overlaysWebView: true وadjustMarginsForEdgeToEdge: disable وadjustResize، نقل نافذة تأكيد حذف الحساب إلى OverlayPortal وجعلها قابلة للتمرير (max-h + overflow-y-auto) مع ترقية StoreModal وLegalModal إلى dvh، وتحديث امتدادات ملفات التصدير الرسمية إلى .dsave و.dprofile.json مع الحفاظ الكامل على استيراد الملفات القديمة (.blsave و.blprofile).',
    summaryEn:
      'Eliminates the Android soft-keyboard black gap and unifies DISORDER backup extensions (`versionCode 16`): resolves double-IME inset subtraction by making `MainActivity` the single Edge-to-Edge inset authority (`WindowCompat.setDecorFitsSystemWindows(window, false)`, `Math.max(sysBars.bottom, ime.bottom)` + `CONSUMED`, `StatusBar.overlaysWebView: true`, `android.adjustMarginsForEdgeToEdge: "disable"`, and `adjustResize`), portals and enables vertical scrolling on the Account Deletion confirmation modal (`OverlayPortal` + `max-h-[calc(100dvh-1.5rem)] overflow-y-auto`) alongside `dvh` sizing for `StoreModal` & `LegalModal`, and rebrands exported saves/profiles to `.dsave` (`.dsave.json` on Android) and `.dprofile.json` while keeping 100% backward-compatible import support for legacy `.blsave` & `.blprofile` files.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إصلاح الفراغ الأسود فوق الكيبورد على أندرويد (Single-Pass IME Insets): توحيد التحكم في Edge-to-Edge داخل MainActivity (onCreate + onResume) باستخدام Math.max(sysBars.bottom, ime.bottom)، ضبط overlaysWebView: true في capacitor.config.json وnativeBridge.ts، تعطيل adjustMarginsForEdgeToEdge في Capacitor، وإضافة adjustResize في AndroidManifest لمنع خصم ارتفاع الكيبورد مرتين.',
        en: 'Android Keyboard Black-Gap Fix (Single-Pass IME Insets): Unified Edge-to-Edge inset handling inside `MainActivity` (`onCreate` + `onResume`) using `Math.max(sysBars.bottom, ime.bottom)`, switched `StatusBar.overlaysWebView` to `true`, disabled Capacitor’s competing `adjustMarginsForEdgeToEdge`, and set `windowSoftInputMode="adjustResize"` so the keyboard never double-shrinks the WebView.',
      },
      {
        kind: 'fix',
        ar: 'منع قصّ نافذة تأكيد حذف الحساب والنوافذ المنبثقة عند فتح الكيبورد: نقل نافذة تأكيد الحذف (delete) في ProfileModal إلى OverlayPortal وتزويدها بتمرير رأسي كامل (max-h-[calc(100dvh-1.5rem)] overflow-y-auto) لضمان ظهور العنوان وحقل الكتابة وأزرار الإلغاء والتأكيد دائمًا، مع ترقية StoreModal وLegalModal لاستخدام dvh.',
        en: 'Keyboard-Safe Scrollable Modals: Portaled the `ProfileModal` account deletion confirmation dialog into `OverlayPortal` with `max-h-[calc(100dvh-1.5rem)] overflow-y-auto` so its header, input, and Cancel/Confirm buttons never clip under the soft keyboard, and upgraded `StoreModal` & `LegalModal` to `dvh`.',
      },
      {
        kind: 'improvement',
        ar: 'توحيد امتدادات ملفات التصدير إلى .dsave و.dprofile.json بتوافق رجعي 100%: تحويل تصدير الجولات إلى .dsave (.dsave.json على أندرويد) والنسخ الاحتياطي للبروفايل إلى .dprofile.json عبر المتجر والخزنة وFileExportPlugin وسياسة الخصوصية، مع استمرار قبول استيراد كل ملفات .blsave و.blprofile القديمة وختم السلامة FNV-1a دون أي فقدان.',
        en: 'Official .dsave & .dprofile.json Rebrand (100% Backward-Compatible): Switched campaign save exports to `.dsave` (`.dsave.json` on Android SAF/Share) and profile backups to `.dprofile.json` across `SaveLoadModal`, `MainMenu`, `ProfileAccountTab`, `FileExportPlugin`, Privacy Policy & Codex, while retaining full legacy `.blsave`/`.blprofile` import & FNV-1a integrity support.',
      },
    ],
  },
  {
    version: 'v6.8.1',
    date: '2026-12-29',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'تصدير نيتف لملفات الحفظ والبروفايل والتقارير على أندرويد وتنقية نافذة الحفظ — v6.8.1',
    titleEn: 'v6.8.1 — Native Android File Export (Save to Device & Share Sheet) & Streamlined Save Vault',
    summaryAr:
      'إصلاح تصدير الملفات بالكامل داخل تطبيق أندرويد (versionCode 15): إضافة بلجن Capacitor نيتف جديد (FileExportPlugin) يتجاوز تجاهل Android WebView لتحميلات blob: ويمنح اللاعب خيارين رسميين عند تصدير أي جولة (.blsave.json) أو ملف بروفايل (.blprofile.json) أو تقرير الدفتر المالي (CSV/JSON) — إما الحفظ المباشر في الجهاز عبر نافذة أندرويد الرسمية (Storage Access Framework / Downloads) أو المشاركة الفورية عبر Android Share Sheet وFileProvider، مع إزالة زر التصدير المكرر من بطاقة الحفظ التلقائي (Auto-Save) وتحديث رسائل تأكيد التصدير في الدفتر المالي وحساب الزعيم والموسوعة والأكاديمية.',
    summaryEn:
      'Complete native Android file export fix (`versionCode 15`): adds a dedicated Capacitor `FileExportPlugin` that replaces silently ignored WebView `blob:` `<a download>` clicks with a localized native Android chooser offering **Save to Device** (Storage Access Framework `ACTION_CREATE_DOCUMENT` into Downloads/Documents) or **Share File** (native Android Share Sheet via `FileProvider`), covering `.blsave.json` saves, `.blprofile.json` backups, and Ledger CSV/JSON reports; removes the duplicate Export button from the live Auto-Save card in `SaveLoadModal` (keeping top Export Current + per-manual-slot Export); and awaits accurate export feedback across Ledger, Profile, Codex, Academy & README.',
    highlights: [
      {
        kind: 'fix',
        ar: 'تصدير نيتف كامل على أندرويد عبر FileExportPlugin: حفظ مباشر في Downloads/Documents عبر نظام Storage Access Framework الرسمي (ACTION_CREATE_DOCUMENT) أو مشاركة عبر Android Share Sheet وFileProvider مع حفظ ملفات الحفظ بصيغة .blsave.json (application/json) لضمان قبولها الفوري عند الاستيراد والمشاركة.',
        en: 'Native Android FileExportPlugin (Save to Device & Share Sheet): Routes Android exports through `ACTION_CREATE_DOCUMENT` (Downloads/Files) or `FileProvider` Share Sheet with `.blsave.json` (`application/json`) normalization so backups are always importable and shareable.',
      },
      {
        kind: 'improvement',
        ar: 'تنقية نافذة الحفظ (Save Vault) وإزالة التكرار: حذف زر التصدير المكرر من بطاقة الحفظ التلقائي (Auto-Save) واستبداله بشارة حالة «حفظ تلقائي حيّ»، مع الإبقاء على زر «تصدير الجولة (.blsave)» في الأعلى وزر «تصدير» المستقل على كل خانة يدوية (#1–#10).',
        en: 'Streamlined Save Vault UX: Removed the redundant Export button from the live Auto-Save card (replaced with a crisp LIVE AUTO status pill) while retaining top Export Current and individual Manual Slot (#1–#10) export controls.',
      },
      {
        kind: 'improvement',
        ar: 'إشعارات تصدير دقيقة في الدفتر المالي والبروفايل: ربط تصدير تقارير CSV وJSON في Audit Ledger 4.0 وملف .blprofile.json في تبويب الحساب بنتائج التصدير الفعلية (إظهار اسم الملف المحفوظ أو تجاهل الإشعار عند الإلغاء) مع قاعدة حفظ ProGuard لـ FileExportPlugin.',
        en: 'Accurate Ledger & Profile Export Telemetry: Awaited `exportSaveFileSmart` results in `LedgerModal` (CSV/JSON) and `ProfileAccountTab` (`.blprofile.json`) to surface exact saved filenames, suppress false success toasts on cancel, and added R8 keep rules for `FileExportPlugin`.',
      },
    ],
  },
  {
    version: 'v6.8.0',
    date: '2026-12-29',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إصدار إطلاق أندرويد: تحقق سيرفري للمشتريات، Play Games v2، ودخول آمن عبر Chrome Custom Tabs — v6.8.0',
    titleEn: 'v6.8.0 — Android Launch Seal: Server-Verified Play Billing 8, Play Games v2, Custom Tabs OAuth & GDPR/UMP',
    summaryAr:
      'تحديث الجاهزية النهائية لإطلاق أندرويد (versionCode 14): ترقية الفوترة إلى Google Play Billing 8.0.0 مع التحقق السيرفري الصارم عبر دالة Supabase Edge Function (verify-play-purchase) أمام Google Play Android Publisher API وتأجيل استهلاك الألماس حتى تأكيد الحفظ السحابي (Verify-Before-Consume) وعرض الأسعار بالعملة المحلية لكل لاعب، دمج Google Play Games Services v2 بـ 25 إنجازًا رسميًا (1,000 نقطة) و5 لوحات متصدرين عالمية وبطاقة ربط مخصّصة في تبويب الحساب، إصلاح تسجيل الدخول عبر Google وDiscord على أندرويد باستخدام Chrome Custom Tabs مع PKCE والعودة التلقائية للتطبيق، تفعيل موافقة إعلانات GDPR/UMP لـ AdMob، فرض سقف يومي (6 جولات/يوم UTC بفاصل 3 دقائق) لمكافآت نهاية الجولة، وتحديث سياسة الخصوصية والموسوعة والأكاديمية.',
    summaryEn:
      'Production Android launch seal (`versionCode 14`): upgrades billing to Google Play Billing Library 8.0.0 with server-authoritative receipt verification (`verify-play-purchase` Supabase Edge Function calling Google Play Android Publisher API v3 + service-role-only `wallet_record_play_purchase_verified` RPC), Verify-Before-Consume (`deferConsume` + `consumePurchase`) so paid Diamonds can never be lost on network drops, and live localized store pricing (`queryPlayProducts`); integrates Google Play Games Services v2 with 25 official Achievements (1,000 pts), 5 global Leaderboards, and a dedicated Android Connect card in Profile → Account; fixes Google & Discord sign-in on Android via native Chrome Custom Tabs (`OAuthBrowserPlugin`) with PKCE & deep-link callback error feedback; adds AdMob GDPR/UMP consent before ad initialization; caps end-of-run coin claims at 6/UTC day (3m cooldown); and updates Privacy Policy, Codex, Academy & README.',
    highlights: [
      {
        kind: 'feature',
        ar: 'التحقق السيرفري من مشتريات Google Play 8.0.0 والأسعار المحلية: إغلاق استدعاء RPC المباشر من العميل وتوجيه كل مشتريات Google Play عبر Edge Function (verify-play-purchase) للتحقق من purchaseToken أمام Google Play API ومنع تكرار الإيصال بين حسابين، مع تأجيل الاستهلاك (Verify-Before-Consume) لحماية الألماس عند انقطاع الشبكة وعرض أسعار المتجر بالعملة المحلية تلقائيًا.',
        en: 'Server-Verified Google Play Billing 8.0.0 & Localized Pricing: Locked down client purchase RPCs, routed every purchase & restore through `verify-play-purchase` (Google Play Android Publisher API v3 + cross-account replay guard), implemented Verify-Before-Consume (`deferConsume` + `consumePurchase`), and wired live localized Play Store pricing via `queryPlayProducts()`.',
      },
      {
        kind: 'feature',
        ar: 'دمج Google Play Games Services v2 الكامل على أندرويد: ربط 25 إنجازًا رسميًا (1,000 نقطة) و5 لوحات متصدرين عالمية بمزامنة تلقائية صامتة مع تقدم ملف الزعيم، وإضافة بطاقة «خدمات Google Play Games» في البروفايل ← الحساب لعرض حالة الاتصال واسم اللاعب (GamerTag) وفتح شاشات الإنجازات والمتصدرين مباشرة.',
        en: 'Google Play Games Services v2 Integration: Wired 25 official Android Achievements (1,000 pts) and 5 global Leaderboards with silent progress sync, plus a dedicated Android Connect card inside Profile → Account displaying live connection status, GamerTag, and one-tap Achievements/Leaderboards launchers.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح تسجيل الدخول بـ Google وDiscord على أندرويد (Chrome Custom Tabs + PKCE): إضافة OAuthBrowserPlugin لفتح المتصفح الآمن الداكن وتجاوز قيود WebView، وتفعيل تدفق PKCE ورابط العودة العميق (com.revolutiongames.disorder://auth-callback) مع عرض رسائل الخطأ بوضوح في تبويب الحساب.',
        en: 'Native Android Google & Discord OAuth (Chrome Custom Tabs + PKCE): Added `OAuthBrowserPlugin` launching dark Chrome Custom Tabs to bypass WebView OAuth restrictions, enabled PKCE with `com.revolutiongames.disorder://auth-callback` deep-link exchange, and surfaced callback error feedback in Profile → Account.',
      },
      {
        kind: 'improvement',
        ar: 'امتثال GDPR/UMP وحماية مكافآت الجولات وتحديث الخصوصية: إضافة فحص وعرض نموذج موافقة AdMob UMP قبل تهيئة الإعلانات، فرض حد يومي (6 جولات/يوم UTC + 3 دقائق فاصل) في wallet_credit_run_reward، تحديث سياسة الخصوصية ومركز الوثائق بإفصاح Play Games Services، وترتيب تهيئة PlayGamesSdk بعد super.onCreate.',
        en: 'AdMob GDPR/UMP Consent, Run Reward Anti-Farm Cap & Legal Parity: Added UMP consent flow prior to `AdMob.initialize()`, enforced a 6/UTC day cap + 3-minute cooldown in `wallet_credit_run_reward`, added bilingual Play Games Services disclosures to `privacy.html` & `legal.ts`, and moved `PlayGamesSdk.initialize()` safely after `super.onCreate()`.',
      },
    ],
  },
  {
    version: 'v6.7.5',
    date: '2026-12-28',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إصلاح أندرويد Edge-to-Edge، فوترة Google Play Billing 7، AdMob، ومزامنة الخزنة — v6.7.5',
    titleEn: 'v6.7.5 — Android Play Billing 7, WindowInsets Edge-to-Edge Fix, AdMob Integration & Run Coins Cloud Sync',
    summaryAr:
      'تحديث إطلاق أندرويد الكامل (versionCode 7): دمج مكتبة Google Play Billing 7.1.1 عبر بلجن Capacitor نيتف (PlayBillingPlugin) لشراء واستعادة الباقات وحزم الألماس ومزامنتها مع Supabase، تطبيق WindowInsetsCompat في MainActivity لمنع تداخل شريط الإشعارات وأزرار النظام مع الهيدر، توسيع المسافة السفلية (.pb-mobile-dock) وحذف زر LAB المكرر من صف الهيدر الأول للموبايل، تحديث معرّفات AdMob الرسمية وapp-ads.txt مع إظهار تفاصيل أخطاء الإعلانات، فرض الحد اليومي لإعلانات المستهلكات (4 يوميًا) قبل تشغيل الفيديو، ومزامنة عملات نهاية الجولة واستهلاك مضاعِف 2× سحابيًا عبر wallet_credit_run_reward.',
    summaryEn:
      'Complete Android release build (`versionCode 7`): integrates Google Play Billing Library 7.1.1 via a native Capacitor `PlayBillingPlugin` (supporting permanent unlocks, consumable Diamond packs, restore & Supabase receipt sync via `wallet_record_play_purchase`), applies `WindowInsetsCompat` in `MainActivity` with `overlaysWebView: false` to eliminate status/navigation bar overlap, adds `.pb-mobile-dock` spacing and removes the duplicate mobile Row-1 `LAB` button so menu/bell icons never clip, updates production AdMob IDs & `app-ads.txt` (with Vercel static passthrough and surfaced AdMob error diagnostics), pre-checks the 4/day consumable ad cap before video playback, and syncs end-of-run Coins & 2× Multiplier consumption to Supabase via `wallet_credit_run_reward`.',
    highlights: [
      {
        kind: 'feature',
        ar: 'دمج Google Play Billing 7.1.1 النيتف ومزامنة الإيصالات السحابية: إضافة PlayBillingPlugin وتصريح com.android.vending.BILLING للشراء الدائم والاستهلاكي واستعادة المشتريات داخل تطبيق أندرويد، مع مزامنة فورية لـ user_wallets وuser_entitlements عبر دالة wallet_record_play_purchase.',
        en: 'Native Google Play Billing 7.1.1 & Cloud Receipt Sync: Added `PlayBillingPlugin` and `com.android.vending.BILLING` for permanent & consumable Play Store purchases and Restore Purchases, synced to `user_wallets` & `user_entitlements` via `wallet_record_play_purchase`.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح واجهة أندرويد والهيدر والشريط السفلي: تطبيق WindowInsetsCompat في MainActivity وضبط overlaysWebView: false، توسيع المسافة السفلية (.pb-mobile-dock) لمنع تغطية كروت السوق والقانون، وضبط صف الهيدر الأول على الشاشات الضيقة.',
        en: 'Android Edge-to-Edge, HUD & Bottom Dock Fixes: Enforced native `WindowInsetsCompat` padding in `MainActivity` (`overlaysWebView: false`), added `.pb-mobile-dock` clearance so bottom cards never clip behind the dock, and refined mobile TopBar Row 1 width.',
      },
      {
        kind: 'improvement',
        ar: 'تحديث AdMob وحد إعلانات المستهلكات ومزامنة عملات نهاية الجولة: ربط وحدات Interstitial وRewarded الرسمية وapp-ads.txt (مع استثناء Vercel)، فحص حد 4 إعلانات مستهلكات يوميًا قبل عرض الإعلان، وحفظ عملات نهاية الجولة وخصم مضاعِف 2× ذريًا في Supabase عبر wallet_credit_run_reward.',
        en: 'AdMob Production IDs, 4/Day Consumable Ad Guard & End-of-Run Cloud Sync: Wired production Interstitial/Rewarded IDs, `app-ads.txt` Vercel passthrough, and surfaced AdMob error details; pre-gated the 4/day consumable ad cap before playback; and added `wallet_credit_run_reward` RPC for end-of-run Coins & 2× token sync.',
      },
    ],
  },
  {
    version: 'v6.7.4',
    date: '2026-12-26',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إصلاحات واجهة الديسكتوب وأندرويد (QA UI/UX & Accessibility Seal) — v6.7.4',
    titleEn: 'v6.7.4 — Desktop & Android QA UI/UX Polish, Velvet Menu, Landscape HUD & Accessibility Seal',
    summaryAr:
      'تحديث مصقول يعالج جميع ملاحظات فحص الـ QA الاستكشافي على الديسكتوب وأندرويد (7 إصلاحات كاملة): منع تداخل زر Gold مع Ledger في الهيدر الكلاسيكي، إصلاح اختفاء قائمة الحملة الجانبية في ثيم Velvet على أندرويد، تحسين وضع الشاشة بالعرض (Landscape) بفك تثبيت الهيدر وضغط الشريط السفلي، إزالة طلب إذن الكاميرا عند استيراد ملفات .blsave، تثبيت أزرار Back/Skip وضبط التمرير في الخطوة الثانية من الأكاديمية، منع تحديد النص العرضي عند الضغط المطوّل على Hold-to-Inspect، وإضافة focus trap كامل للوحة المفاتيح داخل الموسوعة (Codex).',
    summaryEn:
      'Targeted polish release resolving all 7 Desktop & Android exploratory QA findings: eliminates Gold/Ledger overlap in the classic desktop header, fixes the blank Velvet mobile campaign drawer on Android Chrome, unsticks the mobile header and compacts the bottom dock in short landscape viewports, removes the Android camera permission prompt on `.blsave` import, pins Back/Skip and aligns tall spotlight targets in Academy Step 2, prevents accidental text selection from blocking Hold-to-Inspect `Got it`, and adds full keyboard focus trapping to the Codex dialog.',
    highlights: [
      {
        kind: 'fix',
        ar: 'الهيدر الكلاسيكي للديسكتوب وثيم Velvet على أندرويد: تثبيت عرض صف العملات (min-w-fit shrink-0) لمنع تداخل Gold مع Ledger، وتعطيل backdrop-filter المتداخل على قوائم ثيم Velvet السفلية لضمان ظهور قائمة الحملة بوضوح كامل على أندرويد.',
        en: 'Desktop Classic Header & Android Velvet Menu: Locked desktop wallet row width (`min-w-fit shrink-0`) so Gold never overlaps Ledger, and disabled nested `backdrop-filter` on Velvet bottom sheets so the Android campaign drawer always renders crisply.',
      },
      {
        kind: 'improvement',
        ar: 'وضع الشاشة بالعرض (Landscape) واستيراد ملفات الحفظ: فك تثبيت الهيدر وضغط الشريط السفلي تلقائيًا في شاشات الموبايل العرضية (≤540px ارتفاع)، وإزالة */* من حقل استيراد `.blsave` حتى لا يطلب أندرويد إذن الكاميرا.',
        en: 'Mobile Landscape Layout & Clean Save Import: Unsticks the top HUD and compacts the bottom dock in short landscape viewports (≤540px height), and removes `*/*` from the `.blsave` file picker so Android Chrome never prompts for camera access.',
      },
      {
        kind: 'improvement',
        ar: 'أكاديمية DISORDER والضغط المطوّل (Hold-to-Inspect) والموسوعة: تثبيت أزرار Back/Skip أسفل بطاقة الشرح وضبط التمرير لأعلى السوق، منع تحديد النص عند الضغط المطوّل لاستجابة زر Got it من أول لمسة، وإضافة ARIA dialog مع focus trap كامل في CodexModal.',
        en: 'Academy Step 2, Hold-to-Inspect & Codex Focus Trap: Pinned the Academy coachmark footer (`Back`/`Skip`) with start-aligned scroll on tall market panels, disabled accidental touch text selection on Hold-to-Inspect & bottom nav, and added full `Tab`/`Shift+Tab` keyboard focus trapping to `CodexModal`.',
      },
    ],
  },
  {
    version: 'v6.7.3',
    date: '2026-12-25',
    badgeAr: 'تحديث أمني',
    badgeEn: 'SECURITY',
    titleAr: 'تحصين الخزنة السحابية ومزامنة الإعلانات، إصلاح محرك الأوفلاين، وتجهيز أندرويد وPWA — v6.7.3',
    titleEn: 'v6.7.3 — Cloud Wallet Ad Sync, Offline Engine Deep Fixes, Supabase Hardening & Android/PWA Release',
    summaryAr:
      'تحديث شامل للاستقرار والأمان وتجهيز الإطلاق على الويب وأندرويد (v6.7.1 → v6.7.3): سدّ كل ثغرات مزامنة المحفظة السحابية (حفظ مكافآت الإعلانات وتجارب الـ 24 ساعة في Supabase عبر wallet_credit_ad_reward، استهلاك تذاكر Rewind وSecond Chance بانتظار تأكيد السيرفر، وتفعيل خصم تذكرة تغيير @Username المدفوعة داخل claim_username)، تحصين المحرك الأوفلاين في dayAdvancer وwarfareOperations وtrialResolution وbulkMarket وvictory وbankingOverhaul (إغلاق ثغرة غسيل النقاء، شمول قروض Bank 2.0 في هدف تصفير الديون، تطبيق نقاط FBI في كل مسارات السداد)، وإعداد نسخة أندرويد وPWA (تفعيل زر الرجوع في nativeBridge، قواعد R8/ProGuard، فصل أيقونات maskable، وترقية Service Worker v3).',
    summaryEn:
      'A comprehensive security, offline-engine, and Android/PWA release hardening pass (v6.7.1 → v6.7.3): syncs rewarded ads, ad-skip tickets, consumable ads, and 24h cosmetic trials directly to `public.user_wallets` via `wallet_credit_ad_reward`, enforces server-awaited token consumption on Rewind & Second Chance, wires paid `@Username` rename tokens atomically inside `claim_username()`, hardens daily contract eligibility & admin-badge guards, seals offline engine bugs across `dayAdvancer`, `warfareOperations`, `trialResolution`, `bulkMarket` (agricultural purity laundering fix), `victory` (Bank 2.0 debt parity), and `bankingOverhaul` (FBI WP on all repayment paths), and readies Android/PWA release packaging (Capacitor back-button & chrome bridge, R8/ProGuard keep rules, `targetSdk`, Service Worker v3 & Permissions-Policy).',
    highlights: [
      {
        kind: 'feature',
        ar: 'مزامنة مكافآت الإعلانات وتجارب الـ 24 ساعة وتذكرة @Username في Supabase: إضافة دالة wallet_credit_ad_reward لحفظ عملات وألماس ومستهلكات الإعلانات وتجارب المظاهر (24 ساعة) مباشرةً في user_wallets بدل ضياعها عند إعادة التحميل، وربط خصم تذكرة تغيير @Username (100 ألماس) ذريًا داخل claim_username().',
        en: 'Server-Synced Ad Rewards, 24h Trials & Atomic @Username Rename Tokens: Added `wallet_credit_ad_reward` RPC so rewarded ads, ad-skip tickets, and 24h cosmetic trials persist in `user_wallets` across reloads, and wired paid `username_rename_tokens` atomically inside `claim_username()`.',
      },
      {
        kind: 'fix',
        ar: 'تحصين أمان المحفظة والبروفايل وتذاكر الإنقاذ: اشتراط انتظار تأكيد السيرفر قبل تنفيذ Rewind وSecond Chance، حماية المهمة اليومية للألماس من الحسابات الفارغة/المجهولة، تصفير عدادات اليوم في wallet_claim_daily_streak، ومنع تزوير شارة admin داخل preferences.equippedBadges.',
        en: 'Wallet, Profile & Token Security Hardening: Enforced awaited server confirmation on Rewind & Second Chance rescues, hardened `wallet_claim_daily_contract` against anonymous/zero-play farming, synced UTC rollover in `wallet_claim_daily_streak`, and blocked unauthorized `admin` badge spoofing in `profiles`.',
      },
      {
        kind: 'fix',
        ar: 'تدقيق وإصلاح محرك اللعب الفردي (Offline Engine Deep Seal): إغلاق ثغرة غسيل النقاء الزراعي في السوق الجملة (bulkMarket)، ضمّ قروض الرهن والزعماء (Bank 2.0) إلى هدف الفوز «تصفير الديون»، تطبيق نقاط مطاردة FBI في مسارات سداد القروض (weekly_vig/workout/enlist)، وإصلاح حالات dayAdvancer وwarfareOperations وtrialResolution.',
        en: 'Offline Engine Deep Audit Fixes: Closed the agricultural purity laundering exploit in `bulkMarket`, included Bank 2.0 pawn/syndicate loans in `requireDebtFree` victory checks, applied FBI `extraWp` across `weekly_vig`/`workout`/`enlist` repayments, and sealed edge cases in `dayAdvancer`, `warfareOperations`, and `trialResolution`.',
      },
      {
        kind: 'improvement',
        ar: 'تجهيز إطلاق أندرويد وPWA والواجهة: استعادة دعم Capacitor لزر الرجوع وشريط الحالة في nativeBridge، إضافة قواعد R8/ProGuard وtargetSdk وإعداد التوقيع لنسخة Release، تحسين نقاء useAutoAdvance وتنظيف مؤقت HoldInspectOverlay، ترقية Service Worker إلى v3 مع حفظ حزم /assets/ و/banners/، وإضافة Permissions-Policy.',
        en: 'Android, PWA & React Polish: Restored Capacitor native Android back-button & chrome support in `nativeBridge`, added R8/ProGuard keep rules, `targetSdk` & release signing support, fixed React updater purity in `useAutoAdvance` & timer cleanup in `HoldInspectOverlay`, upgraded Service Worker to v3 with `/assets/` preservation & `/banners/` SWR, and added `Permissions-Policy`.',
      },
    ],
  },
  {
    version: 'v6.7.0',
    date: '2026-12-25',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'خزنة المتجر السحابية المحمية (Coins & Diamonds)، تسريع الموبايل، وتحصين الأونلاين والـ SQL — v6.7.0',
    titleEn: 'v6.7.0 — Server-Authoritative Store Vault, Mobile Perf, Crisis Locks, Online Sync & SQL Hardening',
    summaryAr:
      'تحديث شامل للأمان والأداء والاقتصاد الحقيقي عبر 4 موجات متكاملة: نقل المحفظة (العملات والألماس والمقتنيات) إلى جدول Supabase محمي (public.user_wallets — قراءة فقط بـ RLS و7 دوال RPC ذرية)، إغلاق ثغرة الإعلانات المجانية وتزوير ملفات البروفايل، إصلاح ثغرة SECURITY INVOKER في Trigger قاعدة البيانات، تفعيل كل عناصر المتجر القابلة للاستهلاك (توسيع خانات الحفظ من 5 إلى 10، تذكرة «فرصة ثانية» للإنقاذ، مضاعِف نهاية الجولة 2×، وتذكرة تغيير @Username)، إتاحة الدخول المباشر ببريد الاسترداد، تسريع الموبايل عبر Auto-Save المؤجل وفصل حفظ Rewind، قفل الأزمات لإنذارات الحرب (pendingUltimatum)، عزل حالة الحرب الخاصة في سيرفر الأونلاين ومنع تجميد الغرفة، و10 اختبارات تثبيت جديدة (532 اختبارًا ناجحًا).',
    summaryEn:
      'A comprehensive 4-wave release hardening monetization, cloud security, mobile responsiveness, and multiplayer parity: migrates Coins, Diamonds & purchases to a read-only RLS `public.user_wallets` table with 7 atomic Supabase RPCs; closes production rewarded-ad & profile-import wallet exploits; fixes the Supabase column-guard trigger to SECURITY INVOKER with JSONB DoS caps; wires all 4 store consumables end-to-end (5→10 expandable Save Slots, Second Chance Rescue, 2× End-of-Run Multiplier & @Username Rename Tokens); enables direct recovery-email sign-in; eliminates mobile storage jank via debounced Auto-Save & decoupled Rewind writes; enforces `pendingUltimatum` crisis locks; preserves per-player private warfare & skips >60s offline players in online rooms; and seals all fixes with 10 new Vitest regression tests (532 passing).',
    highlights: [
      {
        kind: 'feature',
        ar: 'خزنة المتجر السحابية المحمية (public.user_wallets + 7 RPCs) وتفعيل كل عناصر المتجر: حماية أرصدة العملات والألماس وأسعار الـ 92 مظهرًا فاخرًا على السيرفر بـ RLS قراءة فقط، إغلاق ثغرة الإعلانات المجانية (Fail-Closed) وتجريد wallet عند استيراد JSON، وتفعيل خانات الحفظ 5←10، وزر «فرصة ثانية» للإنقاذ، ومضاعِف 2× لنهاية الجولة، وتذكرة تغيير @Username.',
        en: 'Server-Authoritative Store Vault (`user_wallets` + 7 Atomic RPCs) & Full Consumables: Protects Coins, Diamonds & all 92 premium cosmetic prices via read-only RLS, seals production rewarded-ad & JSON-import wallet exploits, and activates 5→10 Manual Save Slots, Second Chance Rescue, 2× Run Multipliers & @Username Rename Tokens.',
      },
      {
        kind: 'feature',
        ar: 'إعادة تصميم شريط الـ PC وتوسعة 334 إكسسوارًا (Remaster & Expansion): نقل الألماس والعملات للمساحة الوسطى في الصف الأول وتكبير بطاقة الزعيم، ترقية كل الخلفيات بـ 9 نقوش Noir معمارية والشارات إلى دبابيس مينا معدنية، وإضافة 70 إكسسوارًا جديدًا معبّرًا عن اللعبة (منها 6 بورتريهات مرسومة جديدة) ليصل الإجمالي إلى 334 إكسسوارًا.',
        en: 'PC TopBar Redesign & 334-Accessory Artistic Remaster: Relocated Desktop Diamonds & Coins into the central Tier-1 bar while expanding the Boss Card, upgraded all banners with 9 Noir architectural pattern overlays & badges into Metallic Enamel Pins, and added +70 DISORDER-themed accessories (including 6 new illustrated Noir portraits) for 334 total accessories.',
      },
      {
        kind: 'fix',
        ar: 'تحصين حسابات السحابة وSupabase SQL: إصلاح Trigger حماية أسماء المستخدمين إلى SECURITY INVOKER مع حدود حجم JSONB، منع قفل حسابات @Username بعد ربط بريد الاسترداد عبر إتاحة الدخول بالبريد مباشرة وتوضيح رسائل استعادة كلمة المرور، وإصلاح مزامنة خلفية الزعيم (bannerId) وتصفير جلسة السحابة عند تسجيل الخروج.',
        en: 'Cloud Auth & Supabase SQL Hardening: Switched `guard_profiles_sensitive_columns` to SECURITY INVOKER with JSONB size caps, prevented recovery-email lockouts via direct email sign-in & clearer password-reset guidance, fixed `bannerId` cloud sync, and cleared auth refs cleanly on sign-out/delete.',
      },
      {
        kind: 'improvement',
        ar: 'تسريع الموبايل وقفل الأزمات وإصلاحات الواجهة والمنطق: تأجيل كتابة Auto-Save (350ms + حفظ فوري عند الإغلاق) وفصل Rewind عن النقرات اللحظية، قفل pendingUltimatum عبر Turn/Rewind/+7d/Save/Back، إظهار شريط سياسة الاحتكار في السوق، إصلاح +0% لتآزر الفارما ودمج الديون وتقليص ×5 ورواتب Armorer/Medic ومصاريف السفر وقفل عمليات Mafia 4.0 أثناء الأزمات.',
        en: 'Mobile Perf, Crisis Locks & UI/Economy Fixes: Debounced Auto-Save (350ms + visibility flush) & decoupled Rewind persistence, unified `pendingUltimatum` locks across Turn/+7d/Save/Back, surfaced the Local Monopoly Pricing bar in MarketTab, fixed Pharma Synergy +0%, dynamic Debt Consolidation terms, Gang ×5 & Armorer/Medic payroll, full Travel upkeep & Mafia 4.0 crisis/Go-Dark locks.',
      },
      {
        kind: 'fix',
        ar: 'تثبيت سيرفر الأونلاين وصقل النوافذ والإنجازات والموسوعة: حفظ بيانات الحرب الخاصة وbetrayedByPlayer في roomSync، تجاوز المنقطع بعد 60ث لمنع تجميد الغرفة، إضافة معالجات v6.0+ وحماية parseCommodityId، إزالة القصّ الصامت عند $150K في WarDecisionModal، تصحيح شارة $1B CLUB وإنجاز stash_bust_survivor، تحديث الموسوعة والأكاديمية، وإضافة 10 اختبارات تثبيت دائمة (532/532).',
        en: 'Online Server Sync, Modals, Achievements & Docs Polish: Preserved private warfare & `betrayedByPlayer` in `roomSync`, added 60s offline turn skip & non-host vassal ledger reconciliation, added v6.0+ server handlers & strict `parseCommodityId`, fixed `$150K` ultimatum clip, `$1B CLUB` badge & `stash_bust_survivor`, synced Codex & Academy, and added 10 permanent regression tests (532/532).',
      },
    ],
  },
  {
    version: 'v6.6.0',
    date: '2026-12-23',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم الفحص العميق (13 ثغرة وخللًا) وريماستر الحساب والإكسسوارات (264 إكسسوارًا) — v6.6.0',
    titleEn: 'v6.6.0 — Deep Forensic Audit Seal (13 Bugs/Exploits Closed) & Final Account Remaster (264 Accessories)',
    summaryAr:
      'إصدار فحص شامل عميق أُغلقت فيه 13 ثغرة وتناقضًا عبر المحرك والحفظ والواجهة، متوّجًا بريماستر نهائي لقسم الحساب والهوية: إغلاق ثغرة Save-Scum داخل المحكمة (حفظ witnessIntimidated وfallGuyDeployed في saveManager)، منع احتساب ضمان Swiss Lombard المقفل كرصيد نجاة فيدرالي في المحكمة، إغلاق ثغرة مضاعفة الكمية (Cut Batch) للدفعات الصغيرة (<4 وحدات) وفخ تدمير النقاء عند نقص السعة، تفعيل خبير الترسانة Armorer (-30% تآكل وعتبة تجمّد 4%) وطبيب الشارع Medic (-35% قتلى) في كل حروب الكارتيل والكمائن، توحيد معنويات الولاء ومصاريف Overload (+15%) في alerts وisBankrupt وMath X-Ray وGangTab، تصحيح 10 أسماء أحداث دفتر للإنجازات + قيد stash_bust، إغلاق آخر تسريب قوة لقرارات العرّاب الـ AI، مسح Go Dark فوريًا عند احتراق المخبأ، إضافة 3 تنبيهات P1 حية — مع إلغاء خانة Motto نهائيًا وتوسعة كل الإكسسوارات الـ 6 إلى 264 إكسسوارًا.',
    summaryEn:
      'Deep forensic audit sealing 13 real bugs, exploits & cross-pillar desyncs plus a final Account & Wardrobe Remaster: fixed Trial save-scumming by persisting witnessIntimidated & fallGuyDeployed in saveManager; blocked pledged Swiss Lombard collateral from double-counting as free Federal Conviction survival cash; sealed the Cut Batch micro-duplication exploit (<4 units) & partial-space purity trap; wired Cartel Armorer (-30% wear & <=4% anti-jam) and Trauma Surgeon (-35% KIA) across ALL Cartel Warfare & Mafia Ambushes; unified Loyalty Morale & Fleet Overload (+15%) upkeep across localForce, underworld, alerts, bankruptcy & Math X-Ray; fixed 10 achievement ledger kinds + emitted real stash_bust ledger entries; sealed AI Godfather decree Fog of War; cleared Go Dark immediately on burned Safe House; added 3 live P1 alerts; completely removed Motto; and expanded ALL 6 accessory categories to 264 collectibles.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إغلاق 3 ثغرات استغلال وحفظ حرجة: حفظ أعلام ترهيب الشهود وكبش الفداء داخل المحكمة في saveManager.ts لمنع Save-Scum، قصر شبكة نجاة الأوفشور الفيدرالية على الرصيد غير المرهون (getUnpledgedOffshore)، وإغلاق ثغرة تقطيع الدفعات الصغيرة (<4) أو تدمير النقاء عند نقص سعة الشحن.',
        en: '3 Critical Security & Exploit Seals: Persisted Trial witnessIntimidated & fallGuyDeployed flags in saveManager (anti-save-scum), enforced getUnpledgedOffshore on Federal Conviction rescue, and sealed Cut Batch micro-duplication (<4u) & partial-space purity traps.',
      },
      {
        kind: 'fix',
        ar: 'توحيد Armorer وMedic والولاء والأسطول عبر المحرك بالكامل: تفعيل Armorer (-30% تآكل وعتبة 4%) وMedic (-35% قتلى) في حروب الكارتيل والكمائن، توحيد معامل معنويات الولاء ومضاد التجمّد ومصاريف Overload في alerts/turnCore/sandbox/GangTab، تصحيح 10 قيود إنجازات، وإغلاق آخر تسريب قوة للعرّاب الـ AI.',
        en: 'Universal Specialist, Morale & Upkeep Parity: Wired Armorer (-30% wear, <=4% jam) & Medic (-35% KIA) into all Cartel Warfare & Mafia Ambushes, synced Loyalty Morale & Overload (+15%) upkeep across alerts/bankruptcy/X-Ray/GangTab, fixed 10 achievement ledger kinds, and sealed AI Godfather Fog of War.',
      },
      {
        kind: 'feature',
        ar: 'ريماستر الحساب وإلغاء Motto وتوسعة كل الإكسسوارات (264 إكسسوارًا): إزالة الـ Motto بالكامل من كل الشاشات، إضافة بطاقة ملخص الحساب والإكسسوارات في تبويب Account، وتوسعة كل الفئات: 24 خلفية، 48 بورتريه وشعار فيكتور، 36 إطارًا، 48 لقبًا، 60 خط اسم بحجم موحّد (scaleEm = 1.0)، و48 شارة.',
        en: 'Final Account Remaster & 264 Total Accessories (Zero Motto): Removed Motto across every screen, added an Account & Collection Overview banner, and expanded all 6 accessory categories: 24 Banners, 48 Portraits & Vector Crests, 36 Frames, 48 Titles, 60 Uniform Name Styles (scaleEm = 1.0) & 48 Badges.',
      },
      {
        kind: 'feature',
        ar: 'تحديث الموسوعة (Codex)، الأكاديمية (Academy)، المساعدة (Hold-to-Inspect) وREADME.md إلى v6.6.0: مزامنة جميع الفصول الـ 16 وخطوات الأكاديمية الـ 40 مع الدفتر المالي 4.0، الـ 140 إنجازًا والـ 264 إكسسوارًا، وقواعد Armorer/Medic وCut Batch وUnpledged Offshore.',
        en: 'Full Codex, Command Academy, Help Catalog & README Sync (v6.6.0): Updated all 16 Codex chapters, 40 Command Academy steps, Hold-to-Inspect help & README.md to match Audit Ledger 4.0, 140 Achievements / 264 Accessories, Armorer/Medic warfare parity, ≥4u Cut Batch & Unpledged Offshore rescue.',
      },
    ],
  },
  {
    version: 'v6.5.0',
    date: '2026-12-23',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'صقل الواجهة الشاملة، الدفتر المالي 4.0، وتكامل الثيمين — v6.5.0',
    titleEn: 'v6.5.0 — Global Boss Banner HUD, Audit Ledger 4.0 CFO Radar & Dual-Theme Polish',
    summaryAr:
      'دمج هوية الزعيم الجديدة وصقل تجربة العرض والدفتر المالي عبر كامل واجهات DISORDER وثيماتها: إظهار خلفيات بطاقة الزعيم (16 Banner) والشعار الشخصي (Motto) مباشرةً في القائمة الرئيسية (MainMenu) وشريط اللعب (TopBar موبايل وديسكتوب) وشاشة نهاية الجولة (GameOverModal)، ترقية الدفتر المالي (Audit Ledger 4.0) بشريط الجاهزية التشغيلية (التقييم الائتماني، عقيدة الأسطول، معنويات القتال، وأعلى ملف تحقيق) مع 6 إنذارات ذكية جديدة لرادار الـ CFO (انشقاق الولاء، خطر مداهمة المخزن، فخ التصفية الاضطرارية، التنصّت الفيدرالي، تصنيف AAA، والمتخصصين)، تصحيح حساب مصاريف الأسطول في وضع Overload داخل معدل الحرق اليومي، وصقل تباين ثيمَي Velvet Eclipse وNeon Synthwave لجميع مكونات v6.1–v6.5.',
    summaryEn:
      'Propagates your full Boss Prestige identity across every game surface and upgrades the CFO Audit Ledger to v4.0: displays your equipped Boss Banner & Syndicate Motto live in MainMenu, Mobile/Desktop TopBar HUD cards, and GameOver/Victory plaques; upgrades Audit Ledger 4.0 with an Operational Readiness Strip (Credit Score, Fleet Posture, Combat Morale & Peak Agency Case/Wiretap) plus 6 new CFO Diagnostic Radar signals (Morale Desertion, Stash Bust Exposure, Hot Facility Fire-Sale Trap, Federal Wiretaps/Indictments, AAA Credit Strength & Specialist ROI); syncs Overload Fleet upkeep into daily Burn Rate math; and polishes Velvet Eclipse & Neon Synthwave CSS across every v6.1–v6.5 surface.',
    highlights: [
      {
        kind: 'feature',
        ar: 'ظهور خلفيات البطاقة والشعار في كل الشاشات: خلفية الزعيم المختارة (16 Banner) وشعاره (Motto) يظهران الآن تلقائيًا في القائمة الرئيسية (MainMenu)، بطاقة الزعيم في الـ TopBar (موبايل وديسكتوب)، ولوحة الفوز/نهاية الجولة (GameOverModal).',
        en: 'Universal Boss Banner & Motto Integration: Your equipped Boss Banner & Syndicate Motto now render live across MainMenu, Mobile & Desktop TopBar HUD identity cards, and Victory / Game Over summary plaques.',
      },
      {
        kind: 'feature',
        ar: 'رادار الدفتر المالي 4.0 (CFO Advisor): إضافة شريط الجاهزية التشغيلية الحي + 6 تشخيصات ذكية جديدة (انهيار الولاء والانشقاق، خطر مداهمة المخزن السري، فخ التصفية الاضطرارية، التنصّت الفيدرالي وملفات القضايا، تصنيف AAA، وفرص Armorer/Medic).',
        en: 'Audit Ledger 4.0 CFO Radar: Added a live Operational Readiness Telemetry Strip plus 6 cross-pillar CFO diagnostic findings (Morale Collapse, Stash Bust Risk, Hot Fire-Sale Warning, Active Wiretap/Case Escalation, AAA Credit Strength & Armorer/Medic ROI).',
      },
      {
        kind: 'fix',
        ar: 'دقة معدل الحرق اليومي وصقل الثيمين (Velvet Eclipse & Neon Synthwave): مطابقة حساب مصاريف الشحن داخل ledgerAnalytics.ts مع عقيدة الأسطول (Overload +15%)، وإضافة قواعد تباين وإضاءة نظيفة لثيمَي Velvet Eclipse وNeon Synthwave على جميع لوحات التحديثات الأخيرة.',
        en: 'Exact Burn-Rate Parity & Dual-Theme Polish: Synced Cargo Fleet Overload (+15%) upkeep into ledgerAnalytics.ts burn math and added dedicated Velvet Eclipse & Neon Synthwave glass/border rules for all v6.1–v6.5 panels.',
      },
    ],
  },
  {
    version: 'v6.4.0',
    date: '2026-12-23',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ريماستر الهوية، الإنجازات (140)، وخطوط الاسم الموحّدة (48) — v6.4.0',
    titleEn: 'v6.4.0 — Account, 140 Achievements, Wardrobe Studio & 48 Uniform Name Styles Remaster',
    summaryAr:
      'توسعة وريماستر شامل لملف الزعيم والحساب والإكسسوارات: رفع الإنجازات إلى 140 إنجازًا مربوطة فعليًا بكل أنظمة v6.0–v6.3.1 (البنك 2.1، السوق 4.0، المصانع 4.0، العصابة 4.0، المافيا 4.1، والقانون 4.0)، مضاعفة تصاميم خطوط الاسم من 24 إلى 48 تصميمًا مع توحيد حجم العرض (scaleEm = 1.0) لكل التصاميم بدون تفاوت، إضافة فئة خلفيات بطاقة الزعيم الجديدة (16 Boss Banners) والشعار الشخصي (Syndicate Motto)، ترقية الألقاب (36) والشارات (36) وإطارات البريستيج (30)، وإعادة تصميم تبويب الهوية كـ Wardrobe Studio بتبويبات نظيفة وبحث فوري وزر تنسيق عشوائي وفلتر المملوك فقط.',
    summaryEn:
      'A complete Boss Profile, Achievements & Accessories Remaster: expanded Achievements from 100 to 140 covering every v6.0–v6.3.1 system; doubled Character Name Styles from 24 to 48 with strict uniform sizing (scaleEm = 1.0) so every design renders at an identical visual scale; launched 16 Boss Card Banners + customizable Syndicate Motto with automatic Cloud JSONB sync; expanded Boss Titles (36), Profile Badges (36) & Prestige Frames (30 with 6 new animated SVG frames); and remastered ProfileIdentityTab into a clean Wardrobe Studio with category tabs, live search, Owned-Only filter, Shuffle Look, Collection Mastery telemetry & Cloud Premium Perks card.',
    highlights: [
      {
        kind: 'feature',
        ar: 'مضاعفة وتوحيد خطوط الاسم (48 تصميمًا بحجم موحّد): إضافة 24 خامة وتصميم خط جديد (إجمالي 48 تصميمًا: 10 مجانية، 20 بالإنجازات، 18 Premium) مع توحيد الحجم البصري بالكامل (scaleEm = 1.0) وإطار معاينة بارتفاع ثابت عبر كل البطاقات.',
        en: '48 Uniform Character Name Styles (2× Expansion): Added 24 bespoke CSS material textures (48 total: 10 Free, 20 Earned, 18 Premium) and locked every style to strict uniform visual sizing (scaleEm = 1.0) across the Boss Card, Wardrobe Gallery, Main Menu & HUD.',
      },
      {
        kind: 'feature',
        ar: '140 إنجازًا حيًا (+40 إنجازًا جديدًا): تغطية شاملة لكل أنظمة التحديثات الأخيرة (Swiss Lombard، فائدة 200%، Debt Enlist، Cut Batch، النقاء 99%، Scrub Site، مجلس المتخصصين الأربعة، الزفاف الأحمر، ترهيب الشهود، ابتزاز المحكمة، وعابري النشرة الحمراء 5★) مع 4 إنجازات سرية جديدة وفلتر «بمكافأة إكسسوار».',
        en: '140 Live Achievements (+40 New): Full evaluator & progress-bar coverage for Bank 2.1, Market 4.0, Assets 4.0, Gang 4.0, Mafia 4.1 & Law 4.0 plus 4 new Secret challenges and a "With Rewards" filter pill.',
      },
      {
        kind: 'feature',
        ar: 'خلفيات بطاقة الزعيم (16 Banner) + شعار الزعيم (Motto) + توسعة الإكسسوارات: فئة خلفيات جديدة بالكامل، شعار شخصي حتى 48 حرفًا بمزامنة سحابية تلقائية، 36 لقبًا، 36 شارة، و30 إطار بريستيج (+6 إطارات فيكتور متحركة عالية الدقة).',
        en: '16 Boss Card Banners, Syndicate Motto & Expanded Accessories: Brand-new atmospheric Boss Card Banners, customizable 48-char Syndicate Motto with cloud sync, 36 Boss Titles, 36 Profile Badges & 30 Prestige Frames (+6 animated SVG frames).',
      },
      {
        kind: 'improvement',
        ar: 'ريماستر استوديو الهوية والمسيرة والحساب: تحويل تبويب الهوية إلى Wardrobe Studio بشريط تبويبات وبحث فوري وفلتر المملوك فقط وزر Shuffle Look، وإضافة لوحة نسبة جمع الإكسسوارات في Career وبطاقة مزايا Cloud Premium في Account.',
        en: 'Wardrobe Studio, Career Mastery & Account Perks Remaster: Rebuilt Identity tab with category pills, instant search, Owned-Only toggle & 1-click Shuffle Look, added Wardrobe Collection Mastery to Career, and surfaced Cloud Premium Entitlements in Account.',
      },
    ],
  },
  {
    version: 'v6.3.1',
    date: '2026-12-23',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم أطلس السفر العالمي والتكافؤ الأوفلاين الشامل (v6.3.1)',
    titleEn: 'v6.3.1 — Global Travel Atlas Seal & Complete Offline Grand Symmetry',
    summaryAr:
      'إغلاق آخر فجوات الواجهة والمحرك في قسم السفر والخريطة (Travel / Map) وإتمام التماثل التام للأوفلاين عبر كل الأقسام الـ 7: إصلاح عدم تطابق حظر النشرة الحمراء البيومترية 5★ ولائحة اتهام الإنتربول مع الجواز المزوّر في واجهة السفر وإتاحة رشوة الجمارك للهروب حتى بحمولة فارغة، استهلاك رصيد الهوية النظيفة عند لائحة الإنتربول، مطابقة توقع ربح الشحنة مع خصم معاهدات التجارة (-20%) وأرض العدو (+6%)، إغلاق آخر قراءة مباشرة لقوة اللاعب في councilRivals.ts، وإضافة شارات المصانع والمخازن ورشاوى المدن وفلتر «مناطقي ومخازني» والفرز الذكي لأعلى ربح وأقل جمارك في الخريطة.',
    summaryEn:
      'Seals the final Travel & Global Atlas edge cases and completes 100% Offline Grand Symmetry across all 7 tabs: fixes the 5★ Biometric Red Notice / Interpol Indictment UI desync with Fake Passport and enables Customs Bribe bypass on empty cargo; consumes Clean Identity charges on Interpol Indictments; upgrades destination Cargo Payout Previews to include Trade Pact (−20%) & Hostile Turf (+6%) broker tax; removes the last omniscient player firepower read in councilRivals.ts; and upgrades TravelTab with Fleet Mode upkeep parity, live city Stash/Site/Greenlane/Payroll/Trade Pact badges, a My Footprint filter, and Profit/Customs Atlas sorting.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إصلاح تطابق النشرة الحمراء 5★ والإنتربول في السفر: إظهار قفل النشرة الحمراء البيومترية بوضوح حتى مع وجود جواز مزور، وتفعيل رشوة الجمارك للعبور الطارئ حتى بحمولة فارغة، وخصم شحنة «هوية نظيفة» عند تجاوز لائحة الإنتربول ≥95%.',
        en: '5★ Red Notice & Interpol Travel Parity Fix: TravelTab now accurately reflects Biometric Red Notice blocks even with a Fake Passport, enables emergency Customs Bribe bypass with empty cargo, and consumes Clean Identity charges on Interpol Indictments (≥95%).',
      },
      {
        kind: 'feature',
        ar: 'أطلس التهريب الذكي (Travel Atlas 4.0): إضافة فلتر «مناطقي ومخازني (My Footprint)» وفرز المدن حسب «أعلى ربح للشحنة» أو «أقل خطر جمارك»، مع شارات حية لكل مدينة تعرض مخازنك ومصانعك (والوحدات الجاهزة للاستلام) وPort Greenlane وPD Payroll وحلفاء التجارة.',
        en: 'Smart Global Smuggling Atlas: Added My Footprint filter and Best Cargo Profit / Lowest Customs sorting, plus live per-city badges for your Stash Houses, Production Sites (with ready units), Port Greenlane, PD Payroll, Trade Pact hubs, Clean IDs, and Fleet Posture.',
      },
      {
        kind: 'improvement',
        ar: 'دقة توقعات الربح والتكاليف وإغلاق آخر تسريب AI: ربط تقدير ربح الشحنة بالخريطة بخصم معاهدات التجارة (-20%) وعلاوة الأرض المعادية (+6%)، ومطابقة مصاريف السفر مع وضع الأسطول (Overload +15%)، واستبدال آخر قراءة مباشرة لقوة اللاعب في councilRivals.ts بالتقدير الضبابي المتماثل.',
        en: 'Exact Payout/Upkeep Math & Final AI Symmetry Seal: Destination cargo payout previews now include Trade Pact (−20%) & Hostile Turf (+6%) broker taxes, trip upkeep reflects Overload Fleet (+15%), and councilRivals.ts now uses perceived firepower through Fog of War.',
      },
    ],
  },
  {
    version: 'v6.3.0',
    date: '2026-12-23',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'السوق والبورصة 4.0 — اكتمال منظومة الأوفلاين المتكافئة (v6.3.0)',
    titleEn: 'v6.3.0 — Market & Economy 4.0 (Unified Purity %, Stash Busts, Cut Batch, Bulk Sync & AI Parity)',
    summaryAr:
      'المرحلة الختامية لتطوير النسخة الأوفلاين المتكافئة (Grand Symmetry) عبر ترقية قسم السوق والبورصة (Market 4.0): توحيد عرض النقاء الكيميائي الحقيقي (70%–99%) عبر السوق والجدول والمصفوفة والشنطة والمخازن السرية، إضافة قرار «تقطيع الشحنة (Cut Batch)» لمضاعفة الكمية +30% على حساب النقاء والشرف، إضافة خطر «مداهمة المخزن السري (Stash Bust)» للمخازن الممتلئة ≥60% تحت حرارة ≥70% (ومحمية برشوة القسم والجواسيس)، شريط شفافية تفصيل ضريبة الوسطاء، ربط حراسة وكمين قوافل Cartel Bulk بولاء العصابة وخبير الترسانة وأوضاع الأسطول، ومنع الدونات الـ AI من نشر شحنات جملة من الهواء بدون مصانع نشطة.',
    summaryEn:
      'Completes the Offline Grand Symmetry overhaul with Market & Economy 4.0: unified realistic chemical Purity percentages (70%–99%) across Street, Matrix, Stash, Cargo & Assets; new Cut Product tactic (+30% batch quantity diluted to 70% street grade for −35 Honor & +2% Heat); realistic Stash House Bust Risk for packed stashes (≥60% full) under extreme Heat (≥70%, shielded by city Precinct Payroll, PD/DEA Moles, or Go Dark); live Broker Tax breakdown transparency; Cartel Bulk 2.0 escorts & convoy ambush odds synced with Gang Loyalty, Armorer & Fleet Postures; and AI Market Maker parity requiring active facilities to post new supply.',
    highlights: [
      {
        kind: 'feature',
        ar: 'توحيد النقاء الكيميائي (70%–99%) وتقطيع الشحنات (Cut Batch): اختفاء أرقام النقاء المربكة (1.25x) من السوق والمصفوفة والمخزن والشنطة واستبدالها بنسبة نقاء حقيقية، مع زر «تقطيع الشحنة» لزيادة كمية أي دفعة عالية النقاء +30% عند 70% قياسي (-35 شرف و+2% Heat).',
        en: 'Unified Purity % (70%–99%) & Cut Batch: Replaced raw multiplier labels across Market, Matrix, Stash & Cargo with real chemical Purity percentages, plus a Cut Batch action (+30% quantity diluted to 70% street grade for −35 Honor & +2% Heat).',
      },
      {
        kind: 'feature',
        ar: 'خطر مداهمة المخزن السري (Stash Bust Risk): المخازن السرية الممتلئة ≥60% تحت حرارة ≥70% لم تعد محصّنة 100% — تتعرض لمداهمة تصادر 35% من المخزون وتضيف +6% Heat و+65 WP (وتُخفّض بقوة برشوة قسم المدينة أو جواسيس الشرطة/DEA أو الاختفاء).',
        en: 'Stash House Bust Risk: Packed Stash Houses (≥60% full) under extreme Heat (≥70%) now face real narcotics raids seizing 35% of stored stock (+6% Heat & +65 WP), mitigated by city-scoped Precinct Payroll, PD/DEA Moles, or Go Dark.',
      },
      {
        kind: 'improvement',
        ar: 'شفافية ضريبة الوسطاء وتكامل قوافل Cartel Bulk: شريط تفصيل حي لضريبة الوسطاء (حرارة + سمعة + أرض معادية + معاهدة تجارة -20%)، وربط قوة حراسة قوافل الحاويات بولاء العصابة وخبير الترسانة وربط خطر الكمين بأوضاع الأسطول (Stealth -15% / Overload +15%).',
        en: 'Broker Tax Transparency & Cartel Bulk Sync: Live Broker Tax factor breakdown in Market header, plus Cartel Bulk convoy escorts synced with Gang Loyalty & Armorer and ambush odds scaled by Fleet Postures (Stealth −15% / Overload +15%).',
      },
      {
        kind: 'fix',
        ar: 'تماثل سوق الجملة للـ AI (Grand Symmetry): ربط شحنات الدونات الـ AI في السوق بامتلاك مصانع نشطة غير مشمّعة — تدمير أو تشميع مصانع الدون يقطع قدرته على طرح شحنات جملة جديدة فورًا.',
        en: 'AI Market Maker Parity: AI Dons can no longer conjure wholesale listings when all of their production facilities are sealed or destroyed.',
      },
    ],
  },
  {
    version: 'v6.2.0',
    date: '2026-12-23',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إمبراطورية الإنتاج 4.0 — النقاء الواقعي (70%–99%)، التوجيه التلقائي، وتماثل المصانع v6.2.0',
    titleEn: 'v6.2.0 — Production Assets 4.0 (Real 70%–99% Purity, Premium Auto-Logistics, Site Scrub & AI Parity)',
    summaryAr:
      'تطوير شامل لقسم الأصول والمصانع الإنتاجية (Assets 4.0) مع ربطه بمنظومة العصابة والقانون والتماثل التام: عرض النقاء الحقيقي بالنسبة المئوية (70% قياسي الشارع ← 99% نقاء معملي +38% سعر) مع خصم نقاء −0.10× عند الطبخ الكيميائي بدون سلائف، النقل المباشر للمخزن السري في نفس المدينة + خيارات التوجيه التلقائي (Auto-Stash وAuto-Collect to Cargo) كباقة Premium سحابية، تطهير حرارة الموقع (Scrub Site −25%) بخطر كمين الشؤون الداخلية، التصفية الاضطرارية (Fire-Sale 35% +6% Heat) للمصانع الساخنة ≥65%، ربط حاميات المواقع بولاء العصابة وخبير الترسانة والطبيب، وتماثل كامل لمصانع الدونات الـ AI في مصاريف التشغيل وحرارة المواقع والمداهمات والتفكيك وتمرد العمال.',
    summaryEn:
      'A complete overhaul of the Production Assets pillar (Assets 4.0) tightly integrated with Gang 4.0, Law 4.0 & Cloud Premium: realistic chemical Purity display (70% street baseline → 99% Lab-Pure with +38% value premium) plus an improvised no-precursor Purity penalty (−0.10×), manual Direct-to-Stash transfers + Cloud Premium Auto-Stash & Auto-Collect to Cargo automation, Scrub Site cooling (−25% Asset Heat with IA Sting risk unless DEA Mole-shielded), Hot Fire-Sale Liquidation (35% CapEx + 6% personal Heat at ≥65% Asset Heat), Garrison integration with Gang Loyalty, Armorer & Medic, and full AI Don facility parity (real daily OpEx, agricultural ideal cities, site heat, site raids, dismantlement & crew mutinies).',
    highlights: [
      {
        kind: 'feature',
        ar: 'التوجيه للمخزن والـ Cloud Premium Automation: نقل فوري بضغطة من المصنع للمخزن السري في نفس المدينة مجانًا لكل اللاعبين، بالإضافة إلى تفعيل «التوجيه التلقائي للمخزن (Auto-Stash)» و«الاستلام التلقائي للشنطة (Auto-Cargo)» تلقائيًا كل يوم لأصحاب باقة Premium السحابية وADMIN.',
        en: 'Direct-to-Stash & Cloud Premium Auto-Logistics: Free 1-click transfers from any facility into a same-city Stash House, plus daily Auto-Stash & Auto-Collect to Cargo automation unlocked via Cloud Premium entitlements.',
      },
      {
        kind: 'feature',
        ar: 'النقاء الواقعي (70%–99%) وعقوبة نقص السلائف: استبدال عرض النقاء المربك (1.25x) بنسبة النقاء الحقيقية مع علاوة السعر (مثل: نقاء 90% • +25% سعر حتى 99% نقاء معملي)، مع خفض نقاء الدفعة الكيميائية −0.10× عند الطبخ بدون براميل Precursors.',
        en: 'Realistic Purity (70%–99%) & No-Precursor Penalty: Replaced confusing raw multipliers with real chemical Purity percentages + price premium (70% Std → 99% Lab-Pure), while chemical batches cooked without Precursors now suffer −0.10× Purity.',
      },
      {
        kind: 'improvement',
        ar: 'تطهير الموقع (Scrub Site) والتصفية الاضطرارية (Fire-Sale): خفض حرارة أي مصنع −25% كل 4 أيام (0% كمين مع DEA Mole وإلا خطر IA Sting)، وإغلاق ثغرة التصفية الهروبية بتحويل بيع المصنع الساخن (≥65%) إلى تصفية اضطرارية بعائد 35% و+6% Heat شخصي، مع عرض صافي الربح التقديري اليومي (Est. Profit/d).',
        en: 'Scrub Site & Hot Fire-Sale Seal: Cool any hot site −25% every 4d (0% IA Sting with a DEA Mole, else real Sting risk), seal hot-liquidation escapes via Fire-Sale (35% CapEx, 30% stock, +6% personal Heat at ≥65% Asset Heat), and surface live Est. Profit/d ROI per facility.',
      },
      {
        kind: 'feature',
        ar: 'التماثل الكامل لمصانع الدونات الـ AI وحاميات Gang 4.0: ربط دفاع حاميات المواقع بولاء العصابة وخبير الترسانة وطبيب الشارع (−35% خسائر حراس)، وإخضاع مصانع الدونات الـ AI لمصاريف تشغيل يومية حقيقية وقيود المدن الزراعية وحرارة مواقع ومداهمات وتفكيك وتمرد عمال.',
        en: 'Full AI Don Facility Parity & Gang 4.0 Garrison Sync: Garrison defense now honors Gang Loyalty morale, Armorer anti-jam & Medic casualty saves (−35%), while AI Don facilities pay real daily OpEx, obey agricultural ideal cities, build Asset Heat, and suffer real Site Raids, dismantlement & crew mutinies.',
      },
    ],
  },
  {
    version: 'v6.1.0',
    date: '2026-12-22',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم الواقعية والتماثل التام v6.1.0 — البنك، المافيا، القانون، والعصابة 4.0',
    titleEn: 'v6.1.0 — Grand Symmetry & Realism Overhaul (Bank 2.1, Mafia 4.1, Law 4.0 & Gang 4.0)',
    summaryAr:
      'تحديث شامل للواقعية والتماثل التام (Grand Symmetry) عبر 4 ركائز أساسية للنسخة الأوفلاين مع تحديث شامل للـ Codex والأكاديمية والـ README: (1) البنك 2.1 بمكتب إقراض سفّاح حتى 250% و8 قرارات تعثر وإغلاق ثغرات الرهن وAAA ونقل الأسطول للعصابة؛ (2) المافيا 4.1 بضباب استخبارات متماثل يخفي الثروات والأوفشور عن اللاعب والـ AI وخاوة نسبية غير مضمونة ومؤامرات وOathbreaker متماثلة؛ (3) القانون 4.0 بمسار تحقيق من 4 مراحل يغذي المحكمة والمداهمات، رشاوى محلية بالمدينة، خطر كمين الشؤون الداخلية IA Sting، تكتيكات المحكمة، وتلفيق RICO متماثل للـ AI؛ (4) العصابة 4.0 بنظام ولاء يؤثر على القوة النارية والانشقاق، خبير الترسانة وطبيب الشارع، أوضاع الأسطول الثلاثة، قابلية حرق الجواز المزور والمخبأ السري عند الانكشاف، وأجور وانشقاق متماثل للدونات الـ AI.',
    summaryEn:
      'A comprehensive Offline Grand Symmetry & Realism milestone spanning 4 core pillars plus full Codex, Academy & README sync: (1) Bank 2.1 with predatory Loan Shark lending up to 250%, 8 default resolutions, Pawn/AAA exploit seals, TopBar direct financial routing & Cargo Fleet moved to Gang; (2) Mafia 4.1 with symmetric Fog of War hiding wealth & Offshore from both Player and AI, non-guaranteed relative Extortion tiers, and symmetric Oathbreaker & Shadow Plots; (3) Law 4.0 with 4-stage Agency Cases wired into Trial strength & Warrant raids, city-scoped Precinct/Port bribes with Internal Affairs Sting risk, Courtroom Tactics (Witness Intimidation & Fall Guy), and symmetric AI RICO framing; (4) Gang 4.0 with Loyalty combat morale & desertion, Armorer & Trauma Surgeon specialists, 3 Cargo Fleet postures (Stealth/Balanced/Overload), burnable Fake Passport & Safe House when compromised, realistic city arms Heat, and symmetric AI Don payroll & desertion.',
    highlights: [
      {
        kind: 'feature',
        ar: 'العصابة واللوجستيات 4.0: ربط الولاء بالقوة النارية (+10% فوق 85% وحتى -25% تحت 25%) مع انشقاق مقاتلين وتسريب شرطة عند الانهيار، إضافة خبير الترسانة (Armorer) وطبيب الشارع (Trauma Surgeon)، أوضاع الأسطول (Stealth / Balanced / Overload)، حرارة واقعية لشراء السلاح الثقيل في المدن المشددة، قابلية حرق الجواز المزور (عند الجمارك/الـ FBI) والمخبأ السري (عند مداهمة Go Dark)، وأجور وانشقاق متماثل للدونات الـ AI.',
        en: 'Gang & Logistics 4.0: Loyalty directly scales combat firepower (+10% at 85%+ down to -25% with desertion & police leaks <25%), new Armorer & Trauma Surgeon specialists, 3 Cargo Fleet postures (Stealth/Balanced/Overload), realistic heavy-arms Heat in high-security cities, burnable Fake Passport (on Customs/FBI bust) & Safe House (on Go Dark raid), plus symmetric AI Don gang wages & desertion.',
      },
      {
        kind: 'feature',
        ar: 'القانون والتحقيقات 4.0: ربط ملفات الوكالات الأربعة (0–100%) بـ 4 مراحل تحقيق حقيقية (تغذي أدلة المحكمة والمداهمات المجدولة وحظر الطيران)، تحويل رواتب القسم والممر الأخضر لرشاوى محلية بالمدينة مع خطر كمين الشؤون الداخلية (IA Sting)، إضافة ترهيب الشهود وكبش فداء المحكمة، وتماثل كامل للـ AI بملفات قضايا وتلفيق RICO.',
        en: 'Law & Investigations 4.0: 4-stage Agency Case Pipeline wired directly into courtroom Case Strength, Tax Audits, scheduled Warrant Raids & Interpol No-Fly; city-scoped Precinct Payroll & Port Greenlane with IA Sting risk; Courtroom Witness Intimidation & Fall Guy tactics; and symmetric AI Don cases, indictments & RICO framing.',
      },
      {
        kind: 'feature',
        ar: 'المافيا والتماثل الاستخباراتي 4.1: ضباب استخبارات متماثل (intelMatrix) يخفي الثروات الدقيقة والأوفشور عن اللاعب والـ AI بدون Recon/Mole، إعادة تصميم الخاوة لتكون نسبية وغير مضمونة (3 درجات ضغط + خطر اشتباك)، وتفعيل subvert_vassal وعاقبة تمرد التابعين وDefensive Overwatch وOathbreaker لكل فاعل.',
        en: 'Mafia 4.1 Grand Symmetry: Symmetric Fog of War (intelMatrix) hiding exact wealth & Offshore from both Player and AI until Recon/Mole, non-guaranteed relative Extortion (3 pressure tiers + armed backfire risk), active subvert_vassal & real Vassal Mutiny defections, Defensive Overwatch combat bonus, and per-actor Oathbreaker parity.',
      },
      {
        kind: 'improvement',
        ar: 'البنك 2.1، الـ Codex، والأكاديمية: سقف فوائد إقراض حتى 250% مع 8 قرارات تعثر (بما فيها Double Debt ×2 وDebt Enlist)، إغلاق ثغرات رهن البضاعة وتكرار AAA والـ Deal Board، ربط أزرار الكاش والديون في الـ TopBar، وتحديث فصول الـ Codex والأكاديمية وREADME ورقم الإصدار إلى v6.1.0.',
        en: 'Bank 2.1, Codex & Academy Sync: Predatory Loan Shark rates up to 250% with 8 default actions (including Double Debt ×2 & Debt Enlist), Pawn Bridge & same-day AAA/Relation anti-exploit seals, direct TopBar financial routing, and full Codex, Command Academy, README & package version sync to v6.1.0.',
      },
    ],
  },
  {
    version: 'v6.0.0',
    date: '2026-12-22',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إعادة هيكلة الأعمدة الثلاثة v6.0.0 — البنك 2.0، القانون 3.0، والمافيا والحروب 4.0',
    titleEn: 'v6.0.0 — Tri-Pillar Restructuring (Bank 2.0, Law & Counter-Intel 3.0, Mafia & Plots 4.0)',
    summaryAr:
      'أكبر إعادة هيكلة معمارية في تاريخ DISORDER عبر 3 أعمدة استراتيجية متكاملة: (1) البنك والتمويل 2.0 بتقييم ائتماني (300–850)، قروض Swiss Lombard بضمان الأوفشور، قرض رهن البضاعة، ائتمان النقابة من الدونات الحلفاء، إعادة الجدولة وتوحيد الديون، لوحة صفقات إقراض حية مرتبطة بالعصابات والدونات بهياكل سداد أسبوعية وضمانات، وإدارة نشطة للعقود عبر 4 لوحات نظيفة؛ (2) القانون والمخابرات المضادة 3.0 بـ 4 ملفات تحقيق مستقلة للجهات، أجهزة تنصّت حية ومسح مضاد للتنصت، عمليات خاصة بكل جهة (رواتب القسم، الممر الأخضر للميناء، تلفيق RICO لمنافس، حقيبة الهوية النظيفة للنشرة الحمراء 5★ البيومترية، مسح الهوية)، تقييد التهديد المباشر على الشرطة والجمارك فقط، دور الجاسوس داخل المداهمة، وابتزاز المدّعي داخل المحكمة بملفات Kompromat؛ (3) المافيا والخيانات 4.0 بسُلّم معاهدات من 4 مستويات يعمل في Tycoon وCartel War، مؤامرات الظل (الزفاف الأحمر حتى ضد حليف الدم، شراء الكابو/قلب التابع، التمويل السري، ليلة السكاكين الطويلة)، انكشاف مخبري الكارتيل وتسليح جواسيس القانون بلا عقوبة شرف، تجميد الحروب بـ Pax Mafiosa، الاستيلاء السليم على المنشآت، والتابعية القسرية.',
    summaryEn:
      'The largest architectural overhaul in DISORDER history across all 3 strategic pillars: (1) Bank & Finance 2.0 introducing a live Credit Score (300–850), Swiss Lombard Offshore Credit (70% LTV), Cargo Pawn Bridge Loans, Allied Don Syndicate Credit, Refinancing & Street Debt Consolidation, a live World-Linked Lending Deal Board (Weekly Vig + Collateral + Factor/Recall/Reroute + 5-way default resolution), and a 4-panel Bank UI; (2) Law & Counter-Intel 3.0 introducing 4 independent Agency Case Files, live FBI/DEA Wiretaps & Counter-Surveillance Sweeps, jurisdiction-authentic agency ops (Precinct Payroll, Port Greenlane, Plant RICO Evidence, Clean Identity Pouches for 5★ Biometric Red Notices, Witness & ID Purge), Direct Threat restricted strictly to Local PD & Customs/DEA, Mole-Inside-Raid tactical bonuses, and Courtroom Kompromat Blackmail inside Trials; (3) Mafia, Treaties & Plots 4.0 introducing a 4-Tier Diplomatic Treaty Ladder (NAP/Trade/Defensive/Blood Pact in BOTH Tycoon & Cartel War), Shadow Conspiracies (The Red Wedding even on Blood Allies, Buy Capo / Subvert Vassal, Secret Proxy Funding, Night of the Long Knives Coup), Cartel Mole exposure & Law Mole weaponization (0 Infamy), Pax Mafiosa war-freeze, Intact Facility Capture, Forced Tributary Vassalage, and full MP & Save Hydration parity.',
    highlights: [
      {
        kind: 'feature',
        ar: 'البنك والتمويل 2.0 (إقراض واقتراض حقيقي + 4 لوحات نظيفة): تقييم ائتماني (AAA–D)، قروض Swiss Lombard على الأوفشور (0% شك مالي)، رهن بضاعة المخبأ (Pawn Bridge)، اقتراض كاش قذر من الدونات الحلفاء، إعادة جدولة وتوحيد دين الشارع، لوحة صفقات إقراض حية مرتبطة بالعصابات والدونات (سداد أسبوعي Weekly Vig + ضمانات Kompromat/سلائف/مقاتلين + تسييل Factoring وسحب مبكر Recall وإعادة توجيه + 5 حلول للتعثر)، وحذف كود الشهادات/السندات الميت مع الحفاظ على توافق الحفظ القديم.',
        en: 'Bank & Finance 2.0 (Full Borrowing, Deal Board & 4-Panel UI): Live Credit Rating (300–850 / AAA–D), Swiss Lombard Offshore Credit (70% LTV, 0% Suspicion), Cargo Pawn Bridge Loans, Allied Don Syndicate Credit, Refinance & Debt Consolidation, World-Linked Lending Deal Board (Weekly Vig + Collateral Clauses + Recall/Factor/Reroute + 5-way default resolution), and dead CD/Bond cleanup with full legacy .blsave compatibility.',
      },
      {
        kind: 'feature',
        ar: 'القانون والمخابرات المضادة 3.0 (ملفات تحقيق مستقلة وعمليات منطقية): 4 ملفات تحقيق منفصلة للجهات، تنصّت فيدرالي وجمركي حي وإنذار مداهمة مسبق من الجاسوس، تقييد التهديد المباشر على الشرطة المحلية ومفتشي الميناء فقط واستبداله بعمليات واقعية (رواتب القسم، الممر الأخضر للميناء، مسح التنصت، تلفيق RICO لمنافس، حقيبة الهوية النظيفة لتجاوز النشرة الحمراء 5★ البيومترية، ومسح الهوية)، دعم الجاسوس فعليًا داخل المداهمة، وحرق ملف Kompromat داخل المحكمة لإضعاف الاتهام.',
        en: 'Law & Counter-Intel 3.0 (Agency Cases, Wiretaps & Courtroom Leverage): 4 independent Agency Case Files, live FBI/DEA Wiretaps + 1d advance Mole Raid Tip-Offs, Direct Threat restricted strictly to Local PD & Port Inspectors while adding Precinct Payroll, Port Greenlane, Counter-Surveillance Sweep, Plant RICO Evidence, 5★ Biometric Red Notice Clean ID Pouches & Witness Purge, active Mole-Inside-Raid combat/bribe perks, and Courtroom Kompromat Blackmail inside Trials.',
      },
      {
        kind: 'feature',
        ar: 'المافيا والتحالفات والخيانات 4.0 (5 تبويبات فرعية): سلّم معاهدات من 4 مستويات (عدم اعتداء ← تجارة وتهريب ← دفاع مشترك تلقائي ← ميثاق دم) يعمل في Tycoon وCartel War، مؤامرات الظل (الزفاف الأحمر الغادر حتى ضد حلفاء الدم، شراء الكابو/قلب التابع، التمويل السري، انقلاب ليلة السكاكين الطويلة)، انكشاف مخبري الكارتيل وتسليح جواسيس الـ FBI/DEA ضد الدونات بـ 0 عقوبة شرف، أزمات تمرد التابعين التفاعلية، وأنياب حقيقية لوصمة الغادر مع «دية الدم» لمسحها.',
        en: 'Mafia, Treaties & Plots 4.0 (5-Panel Command Hub): 4-Tier Diplomatic Treaty Ladder (NAP → Trade Pact → Auto-Joining Defensive Pact → Blood Pact) active in BOTH Tycoon & Cartel War, Shadow Conspiracies (The Red Wedding even against Blood Allies, Buy Capo / Subvert Vassal, Secret Proxy Funding, Night of the Long Knives Coup), Cartel Mole exposure & 0-Infamy Law Mole weaponization, interactive Vassal Mutiny crises, and real Oathbreaker teeth cleared via Blood-Price Penance.',
      },
      {
        kind: 'improvement',
        ar: 'تطور الحروب، اللعب الجماعي، وإغلاق أخطاء المرحلة 0: تحويل Pax Mafiosa لتجميد الحروب بدل محوها، إضافة خيار «الاستيلاء على المنشأة سليمة (Capture Intact)» داخل Strike Planner و«التابعية القسرية» وشريط كاش مرن في Sit-Down، معركة حقيقية واحتمال انكشاف لضربات الوكالة (للعصابات والدونات التابعين)، مزامنة جميع الأوامر الجديدة في سيرفر الأونلاين وحفظ .blsave، وإغلاق فوري لأعطال الماسك/الشيك/مناعة الشرطة/الوضع الشرعي والتهريب.',
        en: 'Warfare Evolution, Multiplayer & Phase 0 Seal: Pax Mafiosa now freezes active wars instead of erasing them, Strike Planner gains Capture Intact hostile takeovers, Sit-Down Peace gains an uncapped elastic cash slider & Forced Tributary Vassalage, Proxy Strikes run real skirmish & exposure rolls on Rising Crews and Vassal Dons, plus full MP server handlers, .blsave hydration, and Phase 0 bug fixes across Bank, Law, and Council.',
      },
    ],
  },
  {
    version: 'v5.4.1',
    date: '2026-12-20',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم المراجعة الشاملة v5.4.1 — تحصين الأمن، الاقتصاد، الحروب، الأونلاين، والـ PWA',
    titleEn: 'v5.4.1 — Deep Audit Hardening Seal (Security, Economy, Warfare, MP Sync & PWA)',
    summaryAr:
      'إصدار استقرار وأمان شامل أُغلق فيه 56 خللًا وثغرة منطقية وبرمجية عبر 4 موجات متكاملة: تحصين قاعدة بيانات Supabase بـ RLS Trigger ومنع تسريب البريد الشخصي، إغلاق ثغرات ترحيل الأسعار وطباعة المال في Cartel Bulk P2P وتلاعب Squeeze/Skim، إصلاح انهيار حروب الـ AI وشرط نصر Domination في اليوم الأخير وPax Mafiosa، عزل كامل لبيانات الحرب وضباب الحرب في الأونلاين، توحيد واجهة البنك والعصابة والسوق والـ Sandbox والإنجازات، وترقية توافق Vercel CSP وService Worker v2 وفحص Render /ready.',
    summaryEn:
      'Comprehensive stability & security hardening release sealing 56 audited defects across 4 waves: Supabase RLS trigger protection & PII-safe username login; elimination of arrival-day price leaks, P2P Cartel Bulk money-printing, and same-day Squeeze/Skim flips; AI-vs-AI 0-site crash fix, strict Domination Last Don Standing final-day check, and full Pax Mafiosa ceasefires; server-enforced Multiplayer Fog-of-War & per-player warfare isolation; full UI-engine parity across Banking, Gang, Market, Sandbox & Achievements; plus strict Vercel CSP compliance, Service Worker v2 SWR caching, and 13 new deep-audit regression tests.',
    highlights: [
      {
        kind: 'fix',
        ar: 'الأمن وحماية البيانات والـ Cloud Profile: إضافة ترحيل Supabase جديد لحماية أعمدة @Username بـ Trigger ومنع كشف البريد الشخصي، تحصين خوادم ومحرك اللعبة ضد مفاتيح الـ Prototype، تشديد ختم النزاهة FNV-1a لملفات .blsave، وإصلاح فقدان تحديثات البروفايل السحابي وتزامن lastActionSeq عند إعادة الاتصال.',
        en: 'Security, Supabase RLS & Cloud Profile Integrity: Hardened Supabase profiles with a column-guard trigger & PII-safe username login, blocked prototype-chain keys across server & engine lookups, enforced strict FNV-1a .blsave integrity seals, and fixed React 19 cloud profile overwrite races & reconnect actionSeq hydration.',
      },
      {
        kind: 'fix',
        ar: 'إغلاق ثغرات الاقتصاد والسوق الجماعي والبنوك: مسح أسعار مدينة المغادرة عند الوصول، تسوية P2P Cartel Bulk عادلة بلا طباعة نقاء وتصفية إلغاء مرتبطة بتكلفة المنشأ (45%) وسقف 72 عرضًا لحماية الضمان، إغلاق التبديل اللحظي لـ Squeeze وSkim، تقييد مصادرة المرابي بضعف الدين، وتوثيق تعويضات وحصار الحرب داخل سجل daily_pnl.',
        en: 'Economy, Cartel Bulk & Banking Seal: Cleared stale departure prices on arrival, sealed P2P Bulk purity minting & inflated cancel salvage (origin-anchored 45% + 72-listing escrow protection), closed same-day Squeeze & Skim mode flips, capped Loan Shark seizures to debt scale, and reconciled War Indemnities & Blockade drain in daily_pnl.',
      },
      {
        kind: 'fix',
        ar: 'تثبيت الحروب، المجلس، وعزل اللعب الجماعي (Multiplayer): إصلاح انهيار حروب AI-vs-AI بلا منشآت، فرض شرط تصفية كل الدونات لنصر Domination ونقل كرسي العرّاب في الأونلاين، وقف الحروب فعليًا عند Pax Mafiosa، منع تكرار صرف عروض السلام، عزل حقول الحرب وعلاقات المنافسين وضباب الحرب (Fog of War) لكل لاعب في الأونلاين، وإضافة gang_bulk أونلاين.',
        en: 'Warfare, Council & Multiplayer Isolation: Fixed AI-vs-AI 0-site crash, enforced Last Don Standing on Domination final-day escapes & MP Godfather transfers, made Pax Mafiosa halt active wars cleanly, prevented double Peace Offer claims, isolated per-player warfare state & server-side Fog-of-War redaction in MP, and added online gang_bulk.',
      },
      {
        kind: 'improvement',
        ar: 'تطابق الواجهة، الإنجازات، الـ PWA، والـ CSP: مطابقة تحذيرات CTR والسحب التراكمية اليومية وضريبة السلائف ورواتب العصابة ومدة صفقة المحاكمة وحظر الطيران بالعميل، إصلاح تعافي الـ Sandbox بعد Game Over وإنجازَي clean_credit وsecret_no_loan_shark، استخراج theme-init.js لتوافق Vercel CSP، وترقية sw.js إلى v2 (Stale-While-Revalidate) وRender إلى /ready.',
        en: 'UI Parity, Achievements, PWA & CSP Compliance: Synced cumulative daily CTR/withdrawal warnings, Precursor quota pricing, difficulty-scaled Gang wages, dynamic Plea days, and Mole No-Fly bypasses; fixed Sandbox post-GameOver recovery & clean_credit/secret_no_loan_shark attribution; extracted /theme-init.js for strict Vercel CSP; and upgraded sw.js to v2 SWR & Render health check to /ready.',
      },
    ],
  },
  {
    version: 'v5.4.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'توحيد واجهة الحرب (Zero Clutter) + نظام الإنذارات الذكي 2.0 (Smart AI Ultimatums)',
    titleEn: 'v5.4.0 — Unified Warfare Command Deck & Smart AI Ultimatums 2.0',
    summaryAr:
      'نقلة نوعية في تصميم المافيا والحروب: تقليص بطاقة الدون من 22 زرًا مزدحمًا ومكررًا إلى لوحة قيادة نظيفة (إزالة أزرار Smash & Grab وLoot & Burn وConvoy وTurf Ambush وDirect Hit وTruce وReparations المكررة خارجيًا، وتخصيص التخريب لوضع Tycoon فقط)، إعادة توازن جذرية بين Smash & Grab (أعلى غنيمة: 90% بضاعة فعلية + 16% كاش و+10% قوة) وLoot & Burn (أرض محروقة + تدمير T2+ بـ RPG-7)، وبناء نظام الإنذارات الذكي 2.0 بعقلانية الـ AI وتنوع مطالبه وأربعة قرارات حقيقية (قبول +12ي عدم اعتداء، عرض مضاد 50%، كشف الخدعة وإجبار الدون على التراجع، أو إعلان الحرب).',
    summaryEn:
      'Major warfare UX & diplomatic AI overhaul: declutters Don cards from 22 overlapping buttons into a clean unified command deck (removing duplicate outer Smash/Burn/Convoy/Ambush/Direct Hit/Truce/Reparations buttons and gating Sabotage to Tycoon mode); rebalances Smash & Grab (Max Loot: 90% physical cargo + 16% cash, +10% FP) vs Loot & Burn (Scorched Earth + RPG-7 T2+ demolition, 35% cargo + 8% cash); and introduces Smart AI Ultimatums 2.0 with non-suicidal AI gating, archetype-driven demands (Cash / Market Concession / Election Pledge / Vassal Release), guaranteed 12d NAP on settlement, 50% Counter-Offers, and Call Bluff intimidation.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'تنظيف جذري لبطاقة الدون وتوحيد القتال في «تنفيذ عملية عسكرية»: إلغاء كل أزرار الغارات والضربات المكررة خارجيًا وتحويل قائمة مصانع الدون إلى معلومات استخباراتية نظيفة، مع تحويل زر الإنذار تلقائيًا إلى «طاولة السلام (Sit-Down)» أثناء الحرب المفتوحة وشارة ⚡ لرد الاغتيال.',
        en: 'Zero-Clutter Don Card & Unified Plan Strike Deck: Eliminated duplicate outer Smash/Burn, Convoy, Ambush, Direct Hit, Truce & Reparations buttons; facilities display clean intel while Plan Strike & Ultimatum/Sit-Down serve as the crisp 2-button warfare deck (with ⚡ Counter-Hit indicator).',
      },
      {
        kind: 'feature',
        ar: 'معضلة تكتيكية حقيقية بين Smash & Grab وLoot & Burn داخل Plan Strike: النهب السريع يمنحك الآن أعلى عائد (90% من بضاعة المصنع لشنطتك/مخزنك + 16% كاش + 10% قوة هجومية وحرارة منخفضة مع إبقاء المصنع شغالًا)، بينما الحرق يعطي غنيمة أقل (35% بضاعة + 8% كاش) مقابل تدمير المصنع نهائيًا بالـ RPG-7 أو Shock & Awe وضرب السوق والزخم الحربي (+24).',
        en: 'True Smash & Grab vs Loot & Burn Dilemma: Smash & Grab is now the premier heist (90% physical cargo looted to bag/stash + 16% cash, +10% FP, low Heat, site stays open), while Loot & Burn is Scorched Earth (35% cargo + 8% cash, RPG-7 +35% FP & permanent T2+ demolition, +28 Thirst & +24 War Score).',
      },
      {
        kind: 'feature',
        ar: 'نظام الإنذارات الذكي 2.0 (Smart AI Ultimatums): لم يعد الدون الـ AI ينتحر في حروب متعددة الجبهات أو يفتح حربًا من أجل فكّة، بل يختار مطالبه حسب شخصيته (إتاوة نقدية / تنازل سوقي / تعهد انتخابي / فك رعاية تابع) — وأمامك الآن 4 قرارات ذكية: القبول (+12 يوم عدم اعتداء مضمون)، عرض مضاد 50%، كشف الخدعة وترهيب العدو للتراجع (+35 RP بدون حرب)، أو التحدي وإشعال الحرب.',
        en: 'Smart AI Ultimatums 2.0: AI Dons refuse suicidal multi-front or petty-cash wars and issue archetype-driven demands (Cash / Market Concession / Election Pledge / Vassal Release), giving you 4 live responses: Accept & Settle (guaranteed 12d NAP), 50% Counter-Offer, Call Bluff (force AI stand-down for +35 RP & zero war), or Defy into War.',
      },
    ],
  },
  {
    version: 'v5.3.2',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'مراجعة الطوارئ الشاملة لمنظومة المافيا والحروب (Mafia & Warfare Emergency Integrity Seal)',
    titleEn: 'v5.3.2 — Mafia & Warfare Emergency Integrity Seal (12 Deep Engine & UI Fixes)',
    summaryAr:
      'إغلاق 12 ثغرة حرجة وتضاربًا عميقًا اكتُشفت عبر مراجعة جراحية كاملة لكل ملفات المافيا والحروب الـ 18: القضاء نهائيًا على انفصام البيانات بين state.rivals وsyndicateWorld.dons عبر دالة مزامنة مركزية (rivalSync.ts)، إصلاح الفشل الصامت لـ FBI Tip-Off، توحيد معادلة الأصوات الانتخابية المضمونة (بشمل حلفاء الدم والتابعين واستبعاد الخائنين)، تعميم حماية حلفاء الدم ومعاهدات عدم الاعتداء عبر كل العمليات وإنذارات الـ AI، استعادة حفظ كل شارات الكمائن الجديدة في saveManager، وتطبيق التكافؤ المرن على مراسيم العرّاب الـ AI وإتاوات التوابع والابتزاز.',
    summaryEn:
      'Surgical emergency audit across all 18 Mafia, Council & Warfare modules fixing 12 deep engine/UI defects: eliminates Split-Brain Desync between state.rivals and syndicateWorld.dons via a pure central sync layer (rivalSync.ts); fixes silent FBI Tip-Off failures; unifies Guaranteed Election Votes (including Blood Allies & Vassal Dons while excluding betrayed rivals) across Engine, CouncilTab & ElectionModal; enforces Blood Ally & NAP guards across all 9 remaining hostile operations & AI ultimatums; preserves v5.0/v5.3 ambush telemetry across save/load; and brings AI Godfather Decrees, Family Extort, Vassal Tributes & AI Stronghold spoils to full elastic symmetry.',
    highlights: [
      {
        kind: 'fix',
        ar: 'القضاء التام على انفصام البيانات (Split-Brain Desync — rivalSync.ts): مزامنة فورية لـ state.rivals ↔ syndicateWorld.dons في هدايا العائلات، تخريب القوافل، توزيعات الشرف، شراء الأصوات (Lobby)، نتائج الانتخابات، التحريض على الانقلاب، وكل مراسيم العرّاب — لتتحدث العلاقات وضباب الحرب وحالة التعطيل في نفس اللحظة.',
        en: 'Zero Split-Brain Desync (rivalSync.ts): Atomically syncs state.rivals ↔ syndicateWorld.dons across Family Gifts, Sabotage, Honor Tributes, Lobbying, Elections, Incite Coup & all Godfather Decrees so relations, Fog of War, Blood Alliances & disruption reflect instantaneously.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح الفشل الصامت لـ FBI Tip-Off + حفظ كامل لشارات الكمائن + توحيد الأصوات المضمونة: تمرير الدون المستهدف لحساب تكلفة بلاغ الـ FBI في الواجهة، الحفاظ على شارات المخبر وحليف الدم والعقيدة والإرهاق داخل saveManager عند إعادة التحميل، وتوحيد حساب الأصوات المضمونة (بما يشمل حلفاء الدم والتابعين مع استبعاد من خُنتهم) بين المحرك وCouncilTab وElectionModal، مع دعم الدفع من الحساب الجاري لشراء الأصوات (Lobby).',
        en: 'Silent FBI Tip-Off Fix, Ambush Save Hydration & Unified Election Votes: Passes targetRivalId to FBI Tip-Off UI pricing, preserves Mole/Ally/Stance/Exhaustion ambush telemetry in saveManager, unifies guaranteed vote logic (Blood Allies & Vassal Dons included, betrayed Dons excluded) across Engine/UI, and enables Checking funds for Lobbying.',
      },
      {
        kind: 'fix',
        ar: 'حماية حلفاء الدم ومعاهدات عدم الاعتداء عبر كل العمليات + تكافؤ مراسيم العرّاب الـ AI والاقتصاد المرن: منع استهداف حليف الدم في الغارات، الإنذارات، القوافل، تصفية المقر، ضربات الوكالة، التسريب الأمني، التخريب، وبلاغات/عقوبات العرّاب، ومنع إنذارات الـ AI ضد حلفاء الدم ومعاهدات عدم الاعتداء، مع تحويل مراسيم العرّاب الـ AI والابتزاز وإتاوات التوابع ومصادرات الـ AI إلى التسعير المرن وتحديث شرائح الإنذار المخصّص وبطاقة ضريبة السوق وتنبيه الانقلاب.',
        en: 'Universal Blood Ally & NAP Protection + Full Elastic AI Symmetry: Blocks friendly-fire against Blood Allies across all 9 hostile operations and guards AI Ultimatums against Blood Allies & NAPs; upgrades AI Godfather Decrees, Family Extort, Vassal Tributes, AI Federal Seizures & AI Stronghold Spoils to elastic ratios; and syncs live elastic telemetry on Market Tax, Ultimatum presets & Coup alerts.',
      },
    ],
  },
  {
    version: 'v5.3.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'محرّك الحرب 3.0 (War Engine 3.0): توحيد القرارات التكتيكية، اغتيال العلم الزائف، أثر الإرهاق الحربي، ودعم حلفاء الدم',
    titleEn: 'v5.3.0 — War Engine 3.0: Decision-First Warfare, False Flag Assassinations, Real Exhaustion Attrition & Blood Ally Overwatch',
    summaryAr:
      'ترقية شاملة لمنظومة الحروب والاغتيالات لتعتمد بالكامل على قراراتك التكتيكية وتقفل كل الثغرات الميكانيكية: توجيه أزرار الاغتيال المباشر/عن بُعد واعتراض القوافل والكمين الإقليمي مباشرةً إلى مُصمّم العمليات (WarDecisionModal) مع شريط المزايا التكتيكية الحية، تفعيل اغتيال العلم الزائف (False Flag Assassination) ودمج قناصة .50 Cal (+18%) وRPG-7 (+35%) ورد الاغتيال (+12%)، تحويل الإرهاق الحربي إلى سلاح ميداني فعلي (-10%/-22% قوة نارية واستنزاف ولاء/قوة)، تحقيق التكافؤ الكامل لعقائد الحرب والحصار المرن (1.5%/يوم) داخل المعارك والكمائن الحية، وإضافة دعم حلفاء الدم (+12% دفاع و+10% هروب) مع غنائم وعروض سلام مرنة بلا أسقف جامدة.',
    summaryEn:
      'Complete tactical warfare overhaul unifying every military strike under decision-first customization and closing all mechanical gaps: routes Direct/Remote Hit, Convoy Intercept & Turf Ambush straight into WarDecisionModal with a live Tactical Modifiers Strip; unlocks full False Flag Assassinations (eliminating a Don and pinning the hit on a 3rd Don to ignite proxy retaliation) alongside .50 Cal (+18%), RPG-7 (+35%) & Counter-Hit (+12% / +90 Honor); activates War Exhaustion as a genuine combat attrition weapon (-10%/-22% FP & loyalty/FP decay at 80%+); makes Blockade (1.5% elastic/day) & Stances symmetric across strikes and live ambushes; adds Blood Ally Turf Overwatch (+12% Defense FP, +10% Escape); and removes remaining flat ceilings on war spoils & AI Peace Offers.',
    highlights: [
      {
        kind: 'feature',
        ar: 'حرب قائمة على القرارات (Decision-First Warfare + شريط المزايا الحية): الضغط على اغتيال مباشر/عن بُعد أو اعتراض قافلة أو كمين إقليمي يفتح WarDecisionModal مضبوطًا تلقائيًا على العملية لتخصيص الأسلوب (جراحي / صدمة / اختراق بالرشوة / علم زائف) وحجم الفرقة وقواعد الاشتباك، مع عرض مباشر لكل بونص وعقوبة مؤثرة قبل الإطلاق.',
        en: 'Decision-First Warfare & Live Modifiers Strip: Clicking Direct/Remote Hit, Convoy Intercept, or Turf Ambush opens WarDecisionModal pre-configured for that strike type with a live strip displaying Direct/Remote mode, .50 Cal (+18%), RPG-7 (+35%), Counter-Hit (+12%), Cartel Mole (-18% Def), Stance, War Exhaustion & City Warzone.',
      },
      {
        kind: 'feature',
        ar: 'اغتيال العلم الزائف (False Flag Assassination) وقفل حلفاء الدم: نجاح اغتيال العلم الزائف يُسقط الدون المستهدف ويخفي بصمتك الدبلوماسية ويدفع حلفاء القتيل لإعلان الحرب على الدون المُلفَّق له بدلًا منك — مع تفعيل تبريد الاغتيال (5 أيام) والموجة الدبلوماسية و+140 RP ومنع ضرب حلفاء الدم بالخطأ.',
        en: 'False Flag Assassinations & Blood Ally Guard: Successful False Flag hits eliminate the target with zero diplomatic backlash on you and provoke the victim’s allies to wage war on the framed Don—plus unified 5d assassination cooldown, diplomatic ripple, +140 RP & strict Blood Ally friendly-fire lock.',
      },
      {
        kind: 'feature',
        ar: 'أثر الإرهاق الحربي القتالي + تكافؤ العقائد والحصار المرن + دعم حلفاء الدم في الكمائن: الإرهاق ≥50%/≥80% يخصم -10%/-22% من القوة النارية للطرفين (ومع ≥80% يتآكل الولاء/القوة يوميًا)، الحصار يستنزف 1.5% مرن يوميًا من اللاعب والـ AI على السواء، العقائد تؤثر في الكمائن الحية (Guerrilla +12% هروب و-10% قوة الكمين)، وحليف الدم في نفس المدينة يدعمك بـ +12% دفاع و+10% هروب!',
        en: 'Real Exhaustion Attrition, Symmetric Blockade/Stances & Blood Ally Overwatch: Exhaustion ≥50%/≥80% cuts combat FP -10%/-22% for both sides (plus daily loyalty/FP erosion at ≥80%), Blockade drains an elastic 1.5%/day symmetrically from AI and Player alike, Stances now shape live Mafia Ambushes, and Blood Allies in the ambush city provide +12% Defense FP & +10% Escape!',
      },
      {
        kind: 'improvement',
        ar: 'إلغاء كل الأسقف الثابتة المتبقية في غنائم الحروب وعروض السلام: تحويل غنائم الاغتيالات، الغارات، القوافل، الكمائن، ضربات الوكالة، حروب الـ AI، وعروض السلام المبادَرة من الدونز المنهكين إلى نسب مرنة تتناسب مع ثروة الدونز في أواخر الحملة.',
        en: 'Uncapped Elastic War Spoils & AI Peace Offers: Replaces remaining flat $35K–$200K ceilings across Planned Strikes, Assassinations, Convoys, Ambushes, Proxy Strikes, AI-vs-AI Raids & exhausted AI Peace Offers with progressive elastic ratios.',
      },
    ],
  },
  {
    version: 'v5.2.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'الاقتصاد النسبي المرن الشامل (Elastic Contextual Economics) وتغطية 100% لنظام الاستعلام بالضغط المطوّل',
    titleEn: 'v5.2.0 — Universal Elastic Contextual Economics & 100% Hold-to-Inspect Button Coverage',
    summaryAr:
      'أهم إعادة هندسة اقتصادية وتجربة مستخدم شاملة على مستوى اللعبة بالكامل: بناء محرك التسعير النسبي المرن (elasticEconomics.ts) بشرائح تصاعدية ذكية (1.00× حتى $5M ← 0.72× حتى $50M ← 0.52× للمليارات بلا أي سقف مصطنع) ومضاعفات ظرفية حسب نجوم المطلوبية والحرارة وشرعية المجلس وقيمة الشحنات عبر 13 نظامًا كاملًا حتى لا يصبح أي قرار «برخص التراب» عند الثراء، بالتوازي مع ترقية قاموس Hold-to-Inspect لتغطية 100% من أزرار اللعبة الـ 622 تسهيلًا للاعب الجديد، وتحديث الموسوعة والأكاديمية وREADME.',
    summaryEn:
      'Comprehensive economy and onboarding overhaul across the entire game: introduces a unified Elastic Contextual Economics engine (elasticEconomics.ts) with progressive soft-tapered ratios (1.00× up to $5M → 0.72× up to $50M → 0.52× for billionaires, zero artificial ceilings) modulated by Wanted Stars, Heat, Council Legitimacy & shipment value across 13 core systems so nothing ever becomes dirt cheap when wealthy; expands Hold-to-Inspect to cover 100% of gameplay buttons across all 51 UI files for effortless new-player discovery; and syncs Codex, Command Academy & README.',
    highlights: [
      {
        kind: 'feature',
        ar: 'محرك الاقتصاد النسبي المرن الشامل (elasticEconomics.ts — 13 نظامًا): إزالة الأسقف المصطنعة المنخفضة وتحويل مراسيم العرّاب الستة والأساسية وإتاوة السوق، تخريب القوافل، رعاية العصابات وPoach وProxy Strike، هدنة الحرب والتعويضات، إتاوة الكمائن، استخبارات وأدوات القانون وطمس الأثر، Burn Dossier ومصاريف Go Dark، غسيل السمعة وهدايا العائلات، رشاوى الشرطة/FBI والكفالات، وحراسة وتحديث Cartel Bulk إلى نسب مرنة تتفاعل مع الظروف الحية، مع توسيع سقف سحب الأوفشور الآمن (15% من الرصيد).',
        en: 'Elastic Contextual Economics Across 13 Systems: Replaces rigid flat prices and low wealth caps with progressive contextual ratios across Council 2.0 & Godfather decrees, Market Tax, Sabotage, Crew Sponsorship/Poach/Proxy, War Truces & Reparations, Ambush Tributes, Law Intel/Perks/Cover-Tracks, Burn Dossier & Go Dark upkeep, Underworld Tribute/Gifts/Blood Statement, Police/FBI Bribes & Bail, Cartel Bulk Escort (2.2% of shipment value) & Refresh, plus dynamic 15% Offshore safe repatriation.',
      },
      {
        kind: 'feature',
        ar: 'تغطية 100% لنظام الاستعلام بالضغط المطوّل (buttonHelpCatalog.ts): توسيع القاموس إلى 98 بطاقة شرح تفصيلية ثنائية اللغة + محرّك مطابقة ثلاثي الطبقات يغطي كل أزرار التبويبات الـ 7 والنوافذ الحرجة والشريطين العلوي والسفلي (حتى الأزرار المقفولة) حتى يفهم اللاعب الجديد كل زر وتكلفته المرنة فورًا بدون الحاجة لقراءة الموسوعة أولًا.',
        en: 'Universal 100% Hold-to-Inspect Coverage: Expanded to 98 rich bilingual guide cards plus a 3-tier attribute & label matcher covering every gameplay button across all 7 tabs, crisis modals, TopBar & Mobile Nav (including disabled controls) so new players understand every action instantly.',
      },
      {
        kind: 'improvement',
        ar: 'تحديث شامل للتوثيق والتعليم (Codex + Command Academy + Updates + README): تحديث الفصل الأول بالموسوعة وفصلي المبتدئ والسيادة في الأكاديمية وملف README لتعكس الاقتصاد النسبي المرن والاغتيالات عن بُعد وتحالفات الدم والاستعلام الشامل.',
        en: 'Full Codex, Academy & README Synchronization: Updated Codex Chapter 1, Command Academy Beginner & Sovereign chapters, and README to document Elastic Contextual Economics, Remote Assassinations, Blood Alliances & Universal Hold-to-Inspect.',
      },
    ],
  },
  {
    version: 'v5.1.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ثورة الاغتيالات المتكافئة، تحالفات الدم (عدو عدوي صديقي)، التسعير النسبي، والاستعلام بالضغط المطوّل',
    titleEn: 'v5.1.0 — Symmetric Remote Assassinations, Blood Alliances (Enemy of My Enemy), Ratio Economics & Hold-to-Inspect',
    summaryAr:
      'إعادة بناء جذرية لعلاقة الحرب والدبلوماسية وفق مبدأ التسعير النسبي (نسب مئوية من الثروة بلا أسقف ثابتة جامدة): إتاحة الاغتيال المباشر و«عقد الاغتيال عن بُعد» لأي مدينة (بعد كشف الموقع بالاستطلاع/المخبر) والاغتيال الاستباقي ونافذة «رد الاغتيال (+12%)» مع تقييد اغتيال الـ AI بنفس التصعيد والتكلفة والحرارة؛ وبناء شبكة علاقات ثنائية كاملة بين الدونز وتحالفات دم رسمية (سقف حليفيْن) بقاعدة «عدو عدوي صديقي» ونداء الدم التفاعلي (Call to Arms)؛ بالإضافة لميزة الاستعلام بالضغط المطوّل (450ms) باللمس والماوس على كل الأزرار بما فيها المقفولة.',
    summaryEn:
      'Rebuilds warfare and diplomacy around pure ratio-based economics (percentage of Net Worth, zero low flat caps): adds Direct + Remote Hit Contracts (anywhere with Intel Lv.2+), Preemptive Assassinations & 5-day Counter-Hit windows (+12% odds) while binding AI Dons to identical escalation, ratio costs, Heat & WP; introduces a bilateral Don-to-Don relations web, formal Blood Alliances (max 2), Enemy-of-My-Enemy & Ally Backlash ripples, and interactive Call to Arms; plus global 450ms Hold-to-Inspect tooltips for touch & mouse—even on disabled buttons.',
    highlights: [
      {
        kind: 'feature',
        ar: 'اغتيالات متكافئة (Direct + Remote + Preemptive + Counter-Hit): لم تعد محبوسًا بشرط نفس المدينة — أرسل عقد اغتيال عن بُعد لأي دون فور تثبيت موقعه (Intel Lv.2+، بميزة +18% لقناصة .50 Cal)، واحصل على نافذة رد اغتيال (+12% و+90 شرف) عند نجاتك، بينما يُمنع الدون الـ AI من اغتيالك مجانًا أو قبل التصعيد الحقيقي ويدفع نفس التكلفة النسبية و+20% Heat و+120 WP.',
        en: 'Symmetric Assassinations (Direct, Remote, Preemptive & Counter-Hit): Dispatch Remote Hit Contracts to any city once Intel Lv.2+ locks target location (+18% .50 Cal Sniper synergy) and unlock 5-day Counter-Hits (+12% odds & +90 Honor) after surviving AI hits, while AI Dons now require real escalation and pay identical ratio fees, +20% Heat & +120 WP.',
      },
      {
        kind: 'feature',
        ar: 'نظام تحالفات الدم و«عدو عدوي صديقي» (warfareDiplomacy.ts): مصفوفة علاقات ثنائية بين الدونز، تحالفات دم رسمية (سقف حليفيْن، بخصم 50% عند وجود عدو مشترك، واستخبارات Lv.3 ونداء دم مجاني)، غضب حلفاء الضحية (-45 علاقة + Casus Belli)، وطلبات نجدة تفاعلية (Call to Arms) مع وصمة الغادر (Oathbreaker) 20 يومًا عند التخلّي.',
        en: 'Blood Alliances & Enemy-of-My-Enemy Web: Full bilateral Don-to-Don relations matrix, formal Blood Alliances (max 2, 50% Common-Enemy discount, Lv.3 Intel & free Call to Arms), Ally Backlash (-45 rel + Casus Belli), and interactive Call to Arms with 20d Oathbreaker penalties if abandoned.',
      },
      {
        kind: 'feature',
        ar: 'الاستعلام بالضغط المطوّل (Hold-to-Inspect — 450ms) والتسعير النسبي الشامل: اضغط مطوّلًا باللمس أو الماوس على أي زر — حتى الأزرار المقفولة — لقراءة وظيفته وتكلفته النسبية وسبب قفله بدون تنفيذه بالخطأ (مع مفتاح تفعيل/إيقاف في القائمة)، وتحويل تكاليف الاستطلاع والمخبر والتسريب والحلف والانقلاب والتخطيط والاغتيال إلى نسب حقيقية من الثروة.',
        en: 'Global Hold-to-Inspect (450ms) & Full Ratio Pricing: Press and hold touch or left-click on any button—including disabled ones—to inspect its purpose, ratio cost & lock reason safely without triggering clicks (toggleable in Menu), alongside proportional Net Worth scaling across Recon, Moles, Leaks, Pacts, Coups, Strike Planning & Assassinations.',
      },
    ],
  },
  {
    version: 'v5.0.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'الإصدار الذهبي الخامس (v5.0 Sovereign Symmetry): تكتيكات الكمائن للـ AI، دفاع مخبر الكارتيل، تنبيهات الحرب، ومختبر 5.0',
    titleEn: 'v5.0.0 Sovereign Symmetry Milestone: AI Ambush Tactics, Cartel Mole Counter-Ambush, Live Treaties & Alerts',
    summaryAr:
      'محطة الإصدار الخامس الكبرى التي تربط كل أنظمة التكافؤ وعمق الحرب في حلقة استراتيجية متكاملة: أصبح الدونز الـ AI يختارون تكتيكات هجومية حقيقية في الكمائن (صدمة وترويع / ضربة جراحية / اختراق بالرشوة)، بينما يمنحك «مخبر الكارتيل» إنذارًا مبكرًا يقصّ قوة الكمين −25% ويرفع فرص هروبك +15%، مع شريط المعاهدات والجزيات ومناطق الحرب الحية داخل War Theater 2.0، وتنبيهات تشغيلية فورية لعروض السلام وفرصة الانقلاب ضد العرّاب الـ AI ومناطق الحرب، وأدوات مختبر Sandbox 5.0.',
    summaryEn:
      'Milestone v5.0.0 completes the Sovereign Symmetry architecture end-to-end: AI Dons now execute real Tactical Approaches during ambushes (Shock & Awe, Surgical, Inside Job), your planted Cartel Moles provide live Early Ambush Warnings (−25% enemy ambush FP & +15% escape), War Theater 2.0 displays active War Indemnities, Non-Aggression Pacts & City Warzones in one live strip, Operational Alerts surface AI Peace Offers, AI Coup Windows & Warzone hazards immediately, and Sandbox Lab 5.0 adds one-click testing tools.',
    highlights: [
      {
        kind: 'feature',
        ar: 'تكتيكات الكمائن المتكافئة ودفاع مخبر الكارتيل (mafiaAmbush.ts + MafiaAmbushModal): يختار الدون المهاجم تكتيكًا حقيقيًا حسب شخصيته (صدمة وترويع +12% FP، جراحي −5% هروب، اختراق بالرشوة −25% حامية)، وفي المقابل يفضح مخبرك المزروع الكمين مسبقًا ليخفض قوة العدو −25% ويرفع هروبك +15% ويُبطل الاختراق!',
        en: 'AI Tactical Approaches & Cartel Mole Counter-Ambush: Attacking AI Dons now deploy archetype tactics (Shock & Awe +12% FP, Surgical −5% escape, Inside Job −25% garrison), while your planted Cartel Mole delivers Early Warning (−25% enemy FP, +15% escape & neutralizes Inside Jobs!).',
      },
      {
        kind: 'feature',
        ar: 'شريط المعاهدات الحية والتنبيهات التشغيلية الجديدة (WarTheaterPanel + alerts.ts): عرض الجزيات اليومية ومعاهدات عدم الاعتداء ومناطق الحرب المشتعلة في غرفة الحرب، مع تنبيهات فورية في مركز التنبيهات لعروض السلام من الدونز المنهكين، نافذة عزل العرّاب الـ AI (شرعية ≤38%)، والتواجد داخل منطقة حرب (≥65%).',
        en: 'Live Treaties Strip & Operational Alerts: War Theater 2.0 now tracks live War Indemnities, Non-Aggression Pacts & hot City Warzones, backed by real-time Operational Alerts for AI Peace Offers, AI Godfather Coup Windows (≤38% legitimacy) & local City Warzones (≥65%).',
      },
      {
        kind: 'improvement',
        ar: 'مختبر Sandbox 5.0 وتحديث الموسوعة (sandbox.ts + SandboxPanel + codex.ts): إضافة أزرار فورية لكشف كل الدونز بمخبري Lv.3، توليد عرض سلام AI، إشعال منطقة الحرب 80% + حرارة الدونز 75%، وتصفير كافة فترات تبريد الحرب دفعة واحدة.',
        en: 'Sandbox Lab 5.0 & Codex Sync: Added one-click Sandbox buttons to plant Lv.3 Cartel Moles on all Dons, spawn AI Peace Offers, spike City Warzone 80% & Don Heat 75%, and reset all raid/ultimatum/proxy cooldowns.',
      },
    ],
  },
  {
    version: 'v4.9.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'عروض السلام التلقائية للـ AI، تصعيد مناطق الحرب بالمدن، وختم صقل تجربة اللعب (UX Seal)',
    titleEn: 'Proactive AI Peace Offers, City Warzones & Playtest UX Perfection Seal',
    summaryAr:
      'استكمال العالم الحي المتكافئ بإضافة «عروض السلام التلقائية (AI Sit-Down Offers)» حين يبلغ إرهاق الدون المنافس ≥ 65% ونظام «تصعيد منطقة الحرب بالمدن (City Warzone)» الذي يرفع الضغط الأمني ضد الطرفين في المدن المشتعلة، إلى جانب إغلاق جميع ملاحظات تجربة اللعب الـ 8 من تقارير الاختبار الاستكشافية (تثبيت الفوز في قاعة المشاهير قبل Continue Playing، مطابقة نسبة ملء Cartel Bulk بالنقاء الفعلي، معاينة الاستلام الجزئي للمصانع، تمييز أزرار بيع المصفوفة، تنبيهات الغسيل الزائد وChecking ONLY وClean/Checking ومصاريف السفر).',
    summaryEn:
      'Completes the living symmetric underworld with proactive AI Don Sit-Down Peace Offers (triggered at ≥65% enemy War Exhaustion) and per-city Warzone escalation (+20% combat Heat & AI heat pressure at ≥65%), alongside all 8 remaining playtest UX perfection seals: preserving Hall of Fame & Pure Ironman credit before Continue Playing, real weighted-purity Cartel Bulk fill previews, smart partial Collect counts, distinct Matrix Sell/No-Demand labels, excess Laundering Suspicion previews, Checking-only credit notices, Offshore wallet clarity, and Travel upkeep estimates.',
    highlights: [
      {
        kind: 'feature',
        ar: 'عروض السلام التلقائية وتصعيد مناطق الحرب (warfareDepth.ts + WarTheaterPanel + TravelTab): يبادر الدون المنهك (إرهاق ≥ 65%) بعرض تعويضات نقدية وعدم اعتداء 15 يومًا لوقف الحرب، كما يرفع القتال المتكرر عداد «منطقة الحرب (City Warzone)» في المدينة ليزيد حرارة العمليات (+20%) ويضغط على الدونز المتواجدين فيها.',
        en: 'AI Proactive Peace Offers & City Warzones: Exhausted AI Dons (≥65% exhaustion) proactively offer cash reparations & 15d Non-Aggression Pacts in War Theater, while heavy fighting escalates local City Warzone ratings (+20% combat Heat & AI scrutiny at ≥65%).',
      },
      {
        kind: 'fix',
        ar: 'تثبيت سجل الانتصار ودقة بورصة الكارتيل (App.tsx + bulkMarket.ts): حفظ سجل الفوز وXP وPure Ironman في قاعة المشاهير فورًا قبل التحول إلى Continue Playing (Free Endless)، وحساب النقاء الفعلي المرجّح في معاينة Cartel Bulk لتطابق البطاقة المنشورة 100%.',
        en: 'Hall of Fame Victory Commit & Bulk Purity Parity: Permanently commits Hall of Fame, Career XP & Pure Ironman credit before Continue Playing switches to Endless, and uses real local weighted purity in Cartel Bulk previews so odds match posted cards 1:1.',
      },
      {
        kind: 'improvement',
        ar: 'صقل وضوح القرارات عبر 5 تبويبات (Assets / Market / Bank / Travel / Council): عرض الكمية القابلة للاستلام الجزئي (Collect 122/230)، استبدال All بزر Sell N وNo Demand، معاينة الشك المالي الزائد قبل الغسيل وتوضيح Checking ONLY وClean/Checking وسبب قفل Street Hustle، عرض مصاريف التشغيل أثناء السفر في الـ Atlas، وتوضيح Vote Yes/No في العصابات الصاعدة.',
        en: 'Decision-Time UX Polish Across 5 Tabs: Partial Collect previews (Collect 122/230), clear Matrix Sell N & No Demand states, live excess-launder Suspicion warnings, Checking-only maturity & Clean/Checking Offshore notices, explicit Street Hustle lock reasons, Atlas travel upkeep estimates, and clear Vote Yes/No petition labels.',
      },
    ],
  },
  {
    version: 'v4.8.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم التكافؤ الشامل (Grand Symmetry Seal): تكافؤ السياسة والمجلس والاقتصاد والصناعة والقانون للـ AI',
    titleEn: 'Grand Symmetry Seal: Full Political, Economic, Industrial & Law Enforcement Parity',
    summaryAr:
      'إغلاق جميع اختلالات التكافؤ المتبقية في اللعبة بين اللاعب والدونز الـ AI: مراسيم العرّاب الـ AI أصبحت تُخصم فعليًا من خزينته وتُفقد المجلس الشرعية مع تفعيل الانقلاب الطارئ (Commission Coup) وإمكانية التحريض على انقلاب ضد العرّاب الـ AI ($15K)، وإضافة التسريب الأمني المتبادل ($5K) والحلف الحربي المشترك ($15K)، وإلزام الدونز الـ AI بدفع رأس مال حقيقي عند بناء وترقية المصانع والتسليح والحاميات وتكاليف السفر وكسر الاحتكار ($3.5K)، مع نظام حرارة ومطلوبية ومداهمات شرطة وFBI حقيقية ضد مصانع وخزائن الدونز الـ AI.',
    summaryEn:
      'Closes all remaining Player-vs-AI asymmetries across Politics, Economy, Industry, and Law Enforcement: AI Godfather decrees now spend real cash and legitimacy with full Commission Coup vulnerability + player Incite Coup ($15K), adds Symmetric Anonymous Police Leaks ($5K) and Joint War Pacts ($15K), enforces real CapEx/upgrade/arms/garrison/travel/counter-dumping costs on AI Dons, and gives every AI Don live Police Heat & Wanted Points subject to genuine Federal Raids & site seals.',
    highlights: [
      {
        kind: 'feature',
        ar: 'تكافؤ السياسة ومجلس العرّاب (councilRivals.ts + councilActions.ts): العرّاب الـ AI يدفع التكلفة الكاملة والشرعية لمراسيمه ويواجه الانقلاب الطارئ عند انهيار الشرعية (≤30%) مع زر «تحريض على انقلاب ($15K)» للاعب، بالإضافة إلى «تسريب أمني متبادل ($5K)» و«حلف حربي مشترك ($15K)» مع الدونز الودودين.',
        en: 'Political & Council Symmetry: AI Godfathers pay real decree costs & legitimacy penalties, face Commission Coups at ≤30% legitimacy + player Incite Coup ($15K), alongside Symmetric Police Leaks ($5K) & Joint War Pacts ($15K) with friendly Dons.',
      },
      {
        kind: 'feature',
        ar: 'تكافؤ القانون والمداهمات ضد الدونز (syndicates.ts + CouncilTab): كل دون يمتلك حرارة ومطلوبية حقيقية (Heat / WP) ترتفع من مصانعه وحروبه والتسريبات وتعرضه لمداهمات فيدرالية حقيقية تصادر 18% من كاشه وتشمّع مصنعه 4 أيام وتظهر في بطاقته عند كشف الاستخبارات.',
        en: 'Symmetric Law Enforcement on AI Dons: Every Don tracks live Police Heat & Wanted Points, suffering real Federal Raids that seize 18% cash & seal facilities for 4 days—visible on their card once Intel Lv.2+ is active.',
      },
      {
        kind: 'improvement',
        ar: 'اقتصاد وصناعة حقيقية للـ AI (syndicates.ts + monopoly.ts + councilRivals.ts): الدونز يدفعون رأس مال فعلي لبناء وترقية المصانع وتقوية التسليح والحاميات ورسوم السفر بين المدن ودعم كسر الاحتكار ($3,500) بدل الحصول عليها مجانًا من العدم.',
        en: 'Real AI Industrial & Market Economics: AI Dons pay genuine CapEx for facility builds/upgrades, arms/garrison upkeep, inter-city travel fares, and a $3,500 subsidy on monopoly counter-dumping.',
      },
      {
        kind: 'improvement',
        ar: 'تحديث الموسوعة (Codex) والأكاديمية (Command Academy): إضافة قسم شامل في الفصل 12 وإجابات الفصل 16 وتحديث منهج الفصل الخامس (Sovereign 2.0) لتغطية ضباب الحرب، مصمّم الإنذار والعمليات، معاهدات السلام، والتكافؤ الشامل بالكامل.',
        en: 'Codex & Academy Sync: Added a full Section 5 in Codex Ch. 12, updated Ch. 16 FAQs, and refreshed Command Academy Ch. 5 (Sovereign 2.0) to teach Fog of War, Custom Ultimatums, Strike Planning, Sit-Down Treaties & Grand Symmetry.',
      },
    ],
  },
  {
    version: 'v4.7.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'عمق الحرب ونظام القرارات الاستراتيجية (War Depth 2.0 + ضباب الحرب المنطقي + مفاوضات السلام)',
    titleEn: 'War Depth 2.0: Strategic Decision Builders, Relation-Driven Fog of War & Sit-Down Treaties',
    summaryAr:
      'تحويل الحرب من أزرار فورية إلى نظام قرارات استراتيجي عميق ومخصّص بالكامل: ضباب حرب منطقي مرتبط بالعلاقات (الدونز الودودون والتابعون مكشوفون تلقائيًا، بينما تتصاعد السرية مع تدهور العلاقات وتُكشف بالاستطلاع أو زرع مخبر كارتيل)، مصمّم إنذار حربي مخصّص تختار فيه مطالبك بدقة (كاش، حصة سوقية، صوت انتخابي، جزية يومية، أو فك رعاية تابع)، مصمّم عمليات تكتيكية (حجم الفرقة + 4 أساليب تشمل الجراحي والصدمة والرشوة والعلم الزائف False Flag + قواعد الاشتباك ROE)، عقيدة حرب وإرهاق حربي، وطاولة مفاوضات سلام (Sit-Down) تبني فيها معاهدتك بضمانات عدم اعتداء وجزية يومية، مع إلغاء قنص علم الغيب للـ AI.',
    summaryEn:
      'Transforms Cartel Warfare from one-click buttons into a deep, customized strategic decision engine: Relation-Driven Fog of War (friendly/vassal Dons are transparent while hostile Dons go dark until lifted by Field Recon or a Cartel Mole), a Custom War Ultimatum Builder where you pick exact cash/turf/vote/indemnity/vassal clauses, a Tactical Strike Planner (Task Force Scale + Surgical/Shock & Awe/Inside Job/False Flag approaches + ROE), War Stances & Exhaustion, a Sit-Down Peace Treaty Builder with daily indemnities & binding Non-Aggression Pacts, and Anti-Omniscience AI market sniping guards.',
    highlights: [
      {
        kind: 'feature',
        ar: 'ضباب الحرب المنطقي والاستخبارات (warfareDepth.ts + Anti-Omniscience): الدون بعلاقة ≥ +15 أو التابع مكشوف تمامًا (Lv.3)، بينما العلاقات المتدهورة (≤ -20 أو حرب) تدخل ضباب الحرب وتُكشف عبر استطلاع ميداني ($6K) أو زرع مخبر كارتيل ($18K • -18% دفاع العدو وكشف نقاط الضعف)، مع منع الدونز الـ AI من قنص شنطتك عبر القارات.',
        en: 'Relation-Driven Fog of War & Anti-Omniscience: Friendly (+15) & Vassal Dons grant full Lv.3 transparency while hostile Dons fall under Fog of War until revealed via Field Recon ($6K) or a Cartel Mole ($18K, -18% enemy defense & live vulnerabilities), while blocking cross-continental omniscient AI sniping.',
      },
      {
        kind: 'feature',
        ar: 'مصمّم الإنذار الحربي ومصمّم العمليات التكتيكية (WarDecisionModal.tsx): تحكّم كامل في بنود الإنذار (كاش / حصة سوقية / صوت انتخابي / جزية 5 أيام / فك تابع) مع مقياس رضوخ حي؛ وتخصيص العمليات بـ 4 أساليب (جراحي صامت / صدمة وترويع / اختراق بالرشوة لقهر الحصون / علم زائف False Flag يشعل الحرب بين دونين منافسين) و3 قواعد اشتباك.',
        en: 'Custom Ultimatum & Strike Planner Modals: Compose exact Ultimatum clauses (cash, turf, election vote, 5d indemnity, vassal release) with live Fold Odds; plan strikes across 4 approaches (Surgical, Shock & Awe, fortress-breaking Inside Job, and AI-vs-AI igniting False Flag), 3 Task Force scales & 3 ROEs.',
      },
      {
        kind: 'feature',
        ar: 'عقيدة الحرب والإرهاق وطاولة السلام (Sit-Down Peace Treaty): اختيار وضع الحرب (حصار اقتصادي / حرب عصابات / حرب شاملة) مع تكيّف ذكي للـ AI، عداد إرهاق حربي يضغط المفاوضات، وطاولة سلام مخصّصة بنفوذ تفاوضي وجزية يومية فعلية ومعاهدات عدم اعتداء ملزمة.',
        en: 'War Stances, Exhaustion & Sit-Down Treaties: Switch between Economic Blockade, Guerrilla Attrition & Total War (with adaptive AI stances), track mutual War Exhaustion, and negotiate custom Sit-Down Peace Treaties with live leverage, daily War Indemnities & binding Non-Aggression Pacts.',
      },
    ],
  },
  {
    version: 'v4.6.0',
    date: '2026-12-18',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'المرحلة الأولى من مبدأ التكافؤ الشامل: حرب متكافئة 100% ورعاية العصابات الصاعدة',
    titleEn: 'Symmetric Parity Phase 1: Full Player-vs-AI Warfare & Vassal Patronage Equality',
    summaryAr:
      'تأسيس مبدأ التكافؤ العادل في حروب الكارتيلات والرعاية: أصبح اللاعب يملك كل أداة قتالية يملكها الدونز الـ AI بنفس القواعد والتكلفة — إنذار حرب متبادل، كمين إقليمي عند دخول العدو مدينتك، عقد اغتيال ميداني مباشر موزون بدفاعات المصانع، اعتراض قوافل الدون، فرض تعويضات حرب عند الهيمنة في War Theater 2.0، وحروب خلفية حيّة بين الدونز في Cartel War؛ إلى جانب إلزام الـ AI بدفع نفس $35,000 وسقف تابعيْن عند رعاية العصابات الصاعدة وإظهار شارة الراعي وشرط $80K وإضافة التحريض على الانشقاق (Poach) والضربات بالوكالة (Proxy Strike).',
    summaryEn:
      'Establishes true Player-vs-AI symmetry across Cartel Warfare and Rising Crew Patronage: players now command every kinetic tactic AI Dons use under identical rules—Send War Ultimatum, Spring Turf Ambush, balanced Direct Field Assassination, Intercept Don Convoy, Demand War Reparations when Dominant, and live background AI-vs-AI cartel wars—while AI Dons now pay the exact $35K sponsorship fee, obey the 2-vassal cap, face vassal breakaways, and display their Patron badge with covert Poach Vassal & 0-Heat Proxy Strike ops.',
    highlights: [
      {
        kind: 'feature',
        ar: 'تكتيكات الحرب المتكافئة الـ 5 (warfareOperations.ts + CouncilTab): إرسال إنذار حرب للدون، نصب كمين إقليمي حين يدخل الدون مدينتك (+20% ميزة الأرض)، اغتيال ميداني مباشر موزون بمصانع وحاميات الدون، اعتراض قوافل الدون لنهب الكاش والبضاعة، وفرض تعويضات حرب (+$12K–$120K وحصة سوقية) عند الهيمنة في War Theater 2.0.',
        en: '5 Symmetric Warfare Tactics: Send War Ultimatum, Spring Turf Ambush (+20% home-turf edge), risk-balanced Field Assassination, Intercept Don Convoy, and Demand War Reparations (+$12K–$120K + turf share) when Dominant.',
      },
      {
        kind: 'feature',
        ar: 'تكافؤ رعاية العصابات الصاعدة وحروب الوكالة (syndicates.ts + CouncilTab): الدونز الـ AI يدفعون $35,000 فعليًا ويتقيدون بسقف تابعيْن ويواجهون خطر تمرد تابعيهم؛ مع إظهار شارة «برعاية: [اسم الدون]» وشرط $80K NW بوضوح، وإضافة «تحريض على الانشقاق (Poach $20K)» و«ضربة بالوكالة (Proxy Strike $10K • 0% حرارة)».',
        en: 'Symmetric Patronage & Proxy Warfare: AI Dons now pay $35K, obey the 2-vassal cap, and suffer vassal rebellions; UI exposes AI Patron badges & the $80K NW gate clearly and adds Poach Vassal ($20K) & 0-Heat Proxy Strikes ($10K).',
      },
      {
        kind: 'improvement',
        ar: 'عالم كارتيلات حي (warfareTick.ts): تفعيل حروب AI-vs-AI حقيقية (بحد أقصى حرب نشطة واحدة من اليوم 12+) داخل طور Cartel War العادي مع حماية الناجين الأخيرين ليبقى حسم اللقب بيد اللاعب.',
        en: 'Living Cartel War World: Enabled 1 concurrent background AI-vs-AI cartel war in regular Cartel War mode (Day 12+) while preserving final Dons for player Last Don Standing victory.',
      },
    ],
  },
  {
    version: 'v4.5.0',
    date: '2026-12-17',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'غرفة عمليات الحرب الحية (War Theater 2.0) + ختم إصلاح 19 خطأً من اختبارات اللعب الشاملة',
    titleEn: 'Live War Theater 2.0 & Grand 19-Fix QA Playtest Seal',
    summaryAr:
      'تطوير جذري لنظام حروب الكارتيلات عبر غرفة عمليات حية (WarTheaterPanel) تتبع الاشتباكات الفعلية والقتلى والمصانع المحروقة والغنائم ومؤشر الزخم (-100 إلى +100) مع تسعير هدنة ديناميكي موحّد وأرشيف للحروب المنتهية، إلى جانب إصلاح جميع الـ 19 خطأً المؤكّدة في تقارير الاختبار الاستكشافية (مدة المشاهد المحددة، إظهار المصنع الثالث والرابع للدون، دقة عداد المصانع النشطة، تطابق عرض الخاوة والـ OpEx المكرر وفائدة السماح وإيصالات القرض الطارئ وشطب المطلوبية وتنبيه +12% وGo Dark والاحتكار والـ CFO Ledger وCodex والأكاديمية).',
    summaryEn:
      'Major Cartel Warfare upgrade introducing War Theater 2.0 (live momentum tug-of-war -100..+100, verified KIA/burned sites/loot/battle counters, collapsible battle dispatches, momentum-adjusted unified Truce pricing, and concluded War Archive) plus all 19 verified playtest QA fixes across Spectator deadlines, Don site targeting, Extort/OpEx/Debt-grace/Expunge/Loan-grace/Go-Dark quotes, 75% monopoly floor display, CFO Ledger bank credit liabilities, Rising Crew ballots, Election rival count, Codex & Academy.',
    highlights: [
      {
        kind: 'feature',
        ar: 'غرفة عمليات الحرب الحية (War Theater 2.0): تتبع حقيقي عبر recordWarClash لجميع الغارات والكمائن وحروب AI-vs-AI، شريط زخم حي (-100..+100)، إحصائيات القتلى والمصانع المحروقة والغنائم، سجل آخر 6 معارك، أرشيف للحروب المنتهية، وتسعير هدنة ديناميكي موحّد (getWarTruceCost).',
        en: 'War Theater 2.0: Accurate clash tracking across raids, ambushes & AI-vs-AI battles via recordWarClash, live momentum bar (-100..+100), KIA/burned sites/spoils counters, battle dispatches, concluded War Archive, and unified momentum-scaled Truce pricing.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح أخطاء الميدان ووضع المشاهد: احترام المدة المحددة في المشاهد المستقل (30 يومًا.. إلخ) مع إعلان المتصدر وخيار المتابعة ∞، إزالة .slice(0,2) لإظهار المصنع الثالث والرابع للدون، مطابقة عداد المنشآت النشطة والمحروقة، ومنع تقريب 74.6% إلى 75% بدون تاج.',
        en: 'Spectator & Battlefield Fixes: Honored finite durations in Standalone Spectator with leader banner & Continue ∞, removed .slice(0,2) so 3rd/4th Don sites are targetable, aligned active vs burned site counts, and floored non-monopoly share display.',
      },
      {
        kind: 'fix',
        ar: 'توحيد جميع التقديرات والإيصالات والمراجع (14 إصلاحًا): تطابق عرض الخاوة الفعلي، معامل OpEx المكرر (0.20×)، تضمين ائتمان البنك في التزامات الـ CFO Ledger، قصر السماح الافتتاحي على 30d/90d، مهلة القرض الطارئ الفعلية، نقاط Expunge الفعلية، تنبيه التمديد +12%، خطر Go Dark الديناميكي (-65%/-45%)، وتحديث الانتخابات وWiretap والأكاديمية والـ Codex.',
        en: '14 Quote, Receipt & Reference Seals: Unified live Extort quotes, exact 0.20x duplicate OpEx preview, CFO Ledger bank credit liabilities, 30d/90d-only debt grace preview, accurate repeat Loan Shark grace & Expunge WP receipts, +12% rollover alert, dynamic Go Dark raid reduction, and synced Election/Wiretap/Codex/Academy copy.',
      },
    ],
  },
  {
    version: 'v4.4.0',
    date: '2026-12-17',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'صقل واجهة الموبايل وتطوير أقسام العصابة والبنك وأسطول الشحن',
    titleEn: 'Mobile HUD Polish & Gang / Bank / Cargo Fleet UX Refine',
    summaryAr:
      'إصلاح تكدّس الشريط العلوي بإزالة زر الحرب الزائد تمامًا (الاكتفاء بإشعار الحرب المنبثق ومركز التنبيهات) وحماية كلمة Legendary من القصّ وتحسين وضوح اسم الزعيم، مع تقسيم صفحة البنك إلى 4 تبويبات فرعية نظيفة، إصلاح منحنى جمارك الواجهة الشرعية، إضافة التوظيف والشراء بالجملة (×1 / ×5 / الأقصى) وشريط الجاهزية والرواتب في العصابة، وربط أسطول الشحن بسقف ورتب الديلرز.',
    summaryEn:
      'Fixes TopBar crowding by removing the redundant WAR button entirely (relying cleanly on active war alerts & notifications), preventing Legendary clipping and boosting compact Boss Name legibility; upgrades BankFrontTab with a 4-way sub-view switcher, Safe Launder & Audit telemetry, smooth monotonic Front customs curve (0%→35%), and Cargo-to-Dealer unlock previews; and adds atomic x1/x5/Max bulk hiring/weapon buying plus a live Combat Readiness & Payroll breakdown strip in GangTab.',
    highlights: [
      {
        kind: 'fix',
        ar: 'تنظيف الشريط العلوي (TopBar): إزالة زر الحرب المكرّر بالكامل من الموبايل والديسكتوب للاكتفاء بالإشعارات ومركز التنبيهات، مع منع قصّ شارة الصعوبة (Legendary) وتحسين تباين اسم الزعيم داخل بطاقة الأفاتار.',
        en: 'TopBar Declutter: Removed the redundant TopBar WAR button on mobile & desktop (active wars already notify via alerts), prevented Legendary clipping, and sharpened compact Boss Name contrast.',
      },
      {
        kind: 'feature',
        ar: 'توظيف وشراء بالجملة في العصابة (×1 / ×5 / الأقصى): إضافة executeGangBulkAction لتجنيد المقاتلين والديلرز وشراء الأسلحة بضغطة واحدة، مع شريط تفصيل الرواتب اليومية وتنبيهات المقاتلين غير المسلّحين وروابط سريعة لترقية الواجهة والشحن.',
        en: 'Gang Bulk Operations (x1 / x5 / Max) & Readiness Strip: Hire Fighters/Dealers and buy Weapons in bulk atomically, monitor live Payroll splits & unarmed-fighter warnings, and jump straight to Bank/Cargo upgrades from locked ranks.',
      },
      {
        kind: 'improvement',
        ar: 'تنظيم البنك والواجهة وأسطول الشحن (BankFrontTab): إضافة شريط تنقّل من 4 أقسام (الكل | الواجهة والشحن | الحسابات والأوفشور | الائتمان والإقراض)، مؤشر الغسيل الآمن وعتبة التفتيش، تدرّج جمارك متصاعد للواجهة (0%←35%)، وعرض واضح لما يفتحه أسطول الشحن من ديلرز ونقل السلاح الثقيل دوليًا.',
        en: 'Bank, Front & Cargo UX Refine: Added a 4-way view switcher (All / Front & Cargo / Accounts / Credit & Loans), Safe Launder & Audit buffer telemetry, smooth Front customs scaling (0%→35%), and clear Cargo-to-Dealer & Heavy Transit unlock previews.',
      },
    ],
  },
  {
    version: 'v4.3.2',
    date: '2026-12-17',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم المراجعة الشاملة لوضع المشاهد وحروب الكارتيلات (v4.3.2 Audit Seal)',
    titleEn: 'Full Codebase Audit Seal — Spectator Exploit Guards & Warfare Edge-Case Fixes',
    summaryAr:
      'ختم مراجعة شاملة لكامل المحرك والواجهة: إغلاق ثغرة فتح الإنجازات وXP المهنة مجانًا أثناء وضع المشاهد، إغلاق ثغرة التراجع بـ Ctrl+Z بعد السقوط، تصحيح رسالة الإغلاق في عرض المصفوفة (Matrix) واختصارات لوحة المفاتيح 1–3، تفعيل شارة التوجه الحربي (Militarist) لحروب AI-vs-AI، ومنع احتساب الخسائر مرتين عند خسارة حصار المصنع مع نهب المخزن عند الهروب من Stash Raid.',
    summaryEn:
      'Seals 6 edge-case bugs uncovered in a full codebase audit: blocks achievement & Career XP farming during Spectator Mode, wipes & locks Rewind (Ctrl+Z) upon entering Spectator Mode, maps keyboard shortcuts 1–3 cleanly to visible Observer tabs, fixes MarketMatrixView read-only spectator copy, updates AI-vs-AI warring Dons to Militarist posture, eliminates double casualty deduction on facility_siege defeat, and applies Stash House looting when fleeing a Stash Raid.',
    highlights: [
      {
        kind: 'fix',
        ar: 'حماية الإنجازات والتراجع في وضع المشاهد: منع evaluateLiveProfileProgress من منح أي إنجازات أو XP أثناء spectatorMode، ومسح تاريخ التراجع (Rewind) وقفل Ctrl+Z فورًا عند دخول المشاهد بعد الخسارة.',
        en: 'Spectator Integrity Seal: Blocked achievement & Career XP grants in profileManager during spectatorMode and cleared/disabled Day Rewind (Ctrl+Z) on entering Spectator Mode.',
      },
      {
        kind: 'fix',
        ar: 'تناسق واجهة المصفوفة والاختصارات والتوجه الحربي: تصحيح رسالة القفل في MarketMatrixView لتعرض «وضع المشاهد (قراءة فقط)» بدل «الاختفاء»، ربط اختصارات الأرقام بالتبويبات الظاهرة فقط، وتحديث شارة الدونز المتحاربين في AI-vs-AI إلى «حربي (Militarist)».',
        en: 'Matrix View, Hotkeys & AI Posture Fixes: Replaced erroneous Go Dark lock text in MarketMatrixView with Spectator Read-Only notice, bound number hotkeys to visibleNavTabs, and updated warring AI Dons to Militarist posture.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح حالتين دقيقتين في كمائن المافيا (mafiaAmbush.ts): منع خصم خسائر المقاتلين مرتين عند خسارة حصار المصنع (facility_siege)، وتطبيق نهب جزئي للمخزن السري عند الهروب من Stash Raid.',
        en: 'Mafia Ambush Balance Fixes: Eliminated double casualty deduction between garrison and active squad on facility_siege defeat, and applied Stash House looting when escaping a Stash Raid.',
      },
    ],
  },
  {
    version: 'v4.3.1',
    date: '2026-12-17',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إعادة بناء وضع المشاهد الأوفلاين بالكامل (بلا وجود للاعب + لوحة حروب AI حية)',
    titleEn: 'True Zero-Player Offline Spectator Mode Rebuild (Dedicated Observer Dashboard & Read-Only Market)',
    summaryAr:
      'إصلاح جذري لوضع المشاهد الأوفلاين: إلغاء وجود اللاعب نهائيًا من المحرك والواجهة عبر قفل جميع إجراءات اللاعب الـ 97+ في mathGuards وتصفير الكاش والبضاعة والمصانع وحصص السوق، وإزالة أزرار البيع والشراء كليًا من MarketTab، وبناء لوحة مراقبة مخصصة (SpectatorDashboard) تعرض جبهات الحروب الحية بين الدونز ومفتّش الدون وتبويبات المراقبة الـ 3 فقط مع شريط علوي نظيف للمشاهد.',
    summaryEn:
      'Complete rebuild of Offline Spectator Mode into a true Zero-Player AI-vs-AI observer experience: locks all 97+ player actions via isActionCrisisLocked, wipes player cash/cargo/assets/market shares upon entry, removes all Buy/Sell/Hoard buttons from MarketTab, replaces player HUD/tabs with a clean Spectator TopBar + 3 Observer tabs + dedicated SpectatorDashboard (Live AI War Board, interactive Don Inspector, Rising Crews & Graveyard), and guarantees AI-vs-AI wars run even after a Tycoon defeat.',
    highlights: [
      {
        kind: 'fix',
        ar: 'منع البيع والشراء وأي تدخل بشري 100%: إضافة spectatorMode إلى isActionCrisisLocked في المحرك وتصفير كل ممتلكات اللاعب عند دخول المشاهد وإخفاء أزرار الشراء والبيع والمخازن والحاويات نهائيًا من MarketTab.',
        en: '100% Zero-Player Isolation: Added spectatorMode to isActionCrisisLocked (sealing all 97+ player action functions), wiped player cash/cargo/assets/shares on entry, and stripped all Buy/Sell/Stash/Bulk controls from MarketTab.',
      },
      {
        kind: 'feature',
        ar: 'غرفة المشاهد المخصصة (SpectatorDashboard) + شريط علوي نظيف: لوحة حروب AI-vs-AI الحية، ترتيب العائلات ومفتّش ملفات الدونز (خزينتهم، مصانعهم، حامياتهم، وحروبهم)، العصابات الصاعدة، مقبرة العائلات، وإخفاء تبويبات اللاعب الميتة (Assets/Bank/Gang/Law) والإبقاء على 3 شاشات فقط: المشاهد، السوق الحي، وأطلس المدن.',
        en: 'Dedicated SpectatorDashboard & Clean TopBar: Live AI-vs-AI War Board, clickable Don Dossier Inspector (treasury, facilities, garrisons & wars), Rising Crews watch, Fallen Graveyard, and clean 3-tab Observer navigation.',
      },
      {
        kind: 'improvement',
        ar: 'حروب AI مستمرة وتتويج الناجي الأخير: تفعيل حروب الكارتيلات بين الدونز في وضع المشاهد حتى بعد الخسارة في طور Tycoon، وتتويج رسمي لأقوى دون صامد (Supreme Don) على الشاشة مع بقاء وضع المشاهد عند تغيير الصعوبة.',
        en: 'Guaranteed AI Wars & Supreme Don Crowning: Enables AI-vs-AI Cartel Wars even after post-defeat entry from Tycoon mode, crowns the Last Don Standing visually, and preserves Spectator Mode when switching difficulty.',
      },
    ],
  },
  {
    version: 'v4.3.0',
    date: '2026-12-16',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'وضع المشاهد الأوفلاين (AI vs AI) ومتابعة العالم بعد الخسارة',
    titleEn: 'Offline Spectator Mode (AI-vs-AI World Simulator) & Post-Defeat Observer',
    summaryAr:
      'إضافة وضع المشاهد الأوفلاين الكامل بطريقتين: البدء مباشرة من القائمة الرئيسية لمشاهدة صراع العائلات الـ 7 والعصابات الصاعدة فيما بينها بالذكاء الاصطناعي الكامل، أو الضغط على «متابعة العالم كمشاهد» من شاشة Game Over بعد خسارتك لمتابعة مصير العائلات التي هزمتك — مع حروب كارتيلات AI-vs-AI حقيقية، انتخابات وتصويتات ذاتية، تسريع حتى 10×، وتنقّل حر مجاني بين المدن.',
    summaryEn:
      'Introduces full Offline Spectator Mode with two entry paths: launch a pure AI-vs-AI Underworld Simulator from the Main Menu, or click "Watch World as Spectator" directly on the Game Over screen after a defeat to follow the surviving cartels. Features live AI-vs-AI Cartel Wars (facility burns & lethal stronghold eliminations), auto-resolved AI elections & petitions, 1x/4x/10x playback controls, and free instant city inspection.',
    highlights: [
      {
        kind: 'feature',
        ar: 'متابعة العالم كمشاهد بعد الخسارة (GameOverModal): إذا خسرت (بالاغتيال أو الإفلاس أو المحكمة) يظهر زر «متابعة العالم كمشاهد» ينقلك فورًا لمتابعة نفس العالم الحي باليوم والعائلات والحروب القائمة بدون إعادة تشغيل.',
        en: 'Post-Defeat Spectator Continuation (GameOverModal): On any offline defeat, click "Watch World as Spectator" to stay inside your exact world and watch who claims your territory and wins the cartel war.',
      },
      {
        kind: 'feature',
        ar: 'محاكاة حروب AI-vs-AI حقيقية (warfareTick.ts + syndicates.ts + councilRivals.ts): في وضع المشاهد تتقاتل عائلات المافيا ضد بعضها مباشرة — إعلان حروب مفتوحة، حرق مصانع، تصفية مقرات وإسقاط دونز، ترقية عصابات صاعدة وانتخابات عرّاب تلقائية بدون تدخل اللاعب.',
        en: 'Live AI-vs-AI Cartel Warfare Simulator: Rival Dons declare Blood Feuds against each other, torch rival facilities, execute Stronghold Eliminations, auto-vote on Rising Crew admissions, and elect Godfathers autonomously.',
      },
      {
        kind: 'improvement',
        ar: 'لوحة تحكم المشاهد (SpectatorBanner) + معاينة حرة للمدن: شريط تحكم مباشر (+1 يوم / +7 أيام / +30 يوم / تشغيل تلقائي بسرعات 1× و4× و10×) وتنقّل فوري مجاني بين كل المدن لمعاينة الأسعار والاحتكارات.',
        en: 'Spectator Command Bar & Free Camera Travel: Step +1d/+7d/+30d or toggle 1x/4x/10x Auto-Play from SpectatorBanner, and jump freely ($0, 0d) between all cities in TravelTab to inspect live markets.',
      },
    ],
  },
  {
    version: 'v4.2.0',
    date: '2026-12-16',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'حرب الكارتيلات المتماثلة ونوافذ كمائن المافيا الحية (حياة أو موت)',
    titleEn: 'Symmetric Cartel Warfare & Live Mafia Ambush Crisis Modals (Life or Death)',
    summaryAr:
      'تحويل الحرب المفتوحة من رسائل صامتة إلى معركة حياة أو موت متكافئة تمامًا: الدونز الأعداء الآن يطلقون ضدك نوافذ مواجهة حية فورية (كمين شارع، حصار مصنع، اقتحام مخزن سري، أو عقد اغتيال قاتل يمكنه قتلك وإنهاء الجولة!) مع قدرة كاملة على رد الفعل الفوري تمامًا مثل مداهمات الشرطة والـ FBI، بالإضافة إلى خطر دخول الأرض المعادية، الحروب متعددة الجبهات، وشارة الحرب النابضة.',
    summaryEn:
      'Transforms open Cartel Wars from silent background logs into symmetric life-or-death confrontations: rival Dons now launch live crisis modals (Street Hit Squad, Facility Siege, Stash House Raid, and Lethal Assassination Contracts capable of killing the Boss) plus live War Ultimatum popups, Hostile Turf travel ambushes, +6% hostile broker friction, convoy ambush risk, multi-front retaliation, and pulsing AT WAR HUD alerts.',
    highlights: [
      {
        kind: 'feature',
        ar: 'نوافذ مواجهة حية لكل إجراء حرب (MafiaAmbushModal): سواء أطلق عدوك فرقة اغتيال، أو حاصر مصنعك، أو اقتحم مخزنك، أو أرسل إنذار حرب — تظهر لك نافذة فورية بـ 4 خيارات رد فعل (اشتباك مسلح، هروب تكتيكي، دفع دية الدم، أو تغطية الحراس) تمامًا مثل مداهمات الـ FBI.',
        en: 'Live Crisis Modals for Every War Action (MafiaAmbushModal): Every enemy Hit Squad, Facility Siege, Stash Raid, Assassination Hit, or Ultimatum pops an immediate interactive modal with 4 life-or-death responses (Armed Shootout, Tactical Escape, Blood Money Tribute, or Bodyguard Cover).',
      },
      {
        kind: 'feature',
        ar: 'تماثل كامل وخطر اغتيال حقيقي: الدونز الآن يستطيعون حرق مصانعك، نهب مخازنك، وإرسال عقود تصفية قاتلة (Game Over عند الخسارة) حتى لو كنت بلا مصانع — وفي المقابل سحق فرقتهم يضعف جيشهم الناري ويمنحك غنائم وحق ثأر شريف (Casus Belli).',
        en: 'True Symmetric Lethality: Enemy Dons can now siege & burn your facilities, raid your Stash Houses, and dispatch lethal Assassination Hits (Game Over on defeat) even if you own 0 factories — while crushing their squads cripples their firepower and grants spoils + Casus Belli.',
      },
      {
        kind: 'improvement',
        ar: 'أرض العدو منطقة محظورة + جبهات متعددة: مدن الدونز الأعداء تحمل شارة «أرض معادية» في السفر مع خطر كمين فوري عند الوصول و+6% ضريبة وساطة و+12% خطر كمين حاويات لكل حرب نشطة، وشارة حرب حمراء نابضة في الشريط العلوي (PC والموبايل).',
        en: 'Hostile Turf & Multi-Front Pressure: Enemy war cities display red Hostile Turf warnings in Travel with arrival ambush risk, +6% hostile broker friction, +12% Bulk convoy risk per active war, multi-front retaliation across all active wars, and pulsing AT WAR TopBar badges.',
      },
    ],
  },
  {
    version: 'v4.1.0',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ترقية ذكاء الدونز الاستراتيجي (Utility AI) وإعادة توازن قوة المافيا والقانون الشاملة',
    titleEn: 'Strategic Don Utility AI & Grand Mafia/Law Power Rebalance Across All 4 Difficulties',
    summaryAr:
      'إصلاح منحنى القوة المقلوب في المرحلة المتأخرة بالكامل عبر محرك ذكاء استراتيجي جديد للدونز (donStrategyAI) متدرج عبر Easy/Medium/Hard/Legendary، مع سباق تسلّح مطاطي، توسّع مصانع وحاميات استباقية، تحالفات انتخابية ضد المتصدر، مراسيم عرّاب ذكية، وقوة تدخل فيدرالي ومحاكم وشبكة جواسيس متدرجة الصعوبة.',
    summaryEn:
      'Eliminates the late-game inverted difficulty curve by introducing a 4-tier Strategic Don Utility AI (targeted market sniping, multi-facility expansion & Tier 1–4 upgrades, proactive garrisons, AI-vs-AI vassal patronage, anti-snowball election coalitions, multi-decree AI Godfather & shadow warfare) alongside Joint Federal Task Force FBI scaling, difficulty-aware trials, Hard/Legendary Ghost Cap breakthrough, and dynamic Mole exposure.',
    highlights: [
      {
        kind: 'feature',
        ar: 'محرك ذكاء الدونز الاستراتيجي (Utility AI): الدونز الآن يقرؤون العطش والتشبع، يقنصون بضاعتك في مدينتك عند العداء، يبنون 2–4 مصانع ويرقّونها (Tier 1→4) ويعززون حامياتهم، يتكتلون خلف مرشح واحد في الانتخابات، ويرعون عصابات صاعدة (AI vs AI).',
        en: 'Strategic Don Utility AI: Dons read market thirst/saturation, execute targeted margin snipes against hostile players, expand to 2–4 facilities (Tier 1–4) with proactive garrisons, rally behind a single Coalition Champion in elections, and sponsor Rising Crews.',
      },
      {
        kind: 'feature',
        ar: 'عرّاب ذكي وحرب ظل غير متكافئة: العرّاب المعادي يختار المرسوم الأذكى (Pax Mafiosa عند الضعف، بلاغ FBI عند ارتفاع حرارتك، عقوبة المجلس، أو حظر السوق)، بينما تلعب شخصيات الـ Ghost وSnitch حرب ظل لتسريب ملفاتك عند تفوقك العسكري.',
        en: 'Multi-Decree AI Godfather & Shadow Warfare: Hostile AI Godfathers choose dynamically between Pax Mafiosa, Federal Tip-Offs, Commission Sanctions, and Targeted Embargoes, while outgunned Ghost/Snitch Dons wage asymmetric intel warfare.',
      },
      {
        kind: 'improvement',
        ar: 'توازن القانون في المرحلة المتأخرة: تفعيل قوة التدخل الفيدرالي (Joint Federal Task Force) ضد جيوش الـ SpecOps، وربط المحاكم والكفالات والرشاوى وانكشاف الجواسيس وكسر غطاء الشبح (Ghost Cap) بمستوى الصعوبة مع تخفيف الأسبوع الأول على Legendary عند الفقر.',
        en: 'Late-Game Law Enforcement Parity: Added Joint Federal Task Force scaling for FBI raids, dynamic wealth/difficulty scaling for trials, bail, decrees, lobbying & betrayal memory, Hard/Legendary Ghost Cap breakthrough, and difficulty-scaled Mole exposure.',
      },
    ],
  },
  {
    version: 'v4.0.2',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إلغاء قصّ التوهّج المستطيل نهائيًا وتوحيد حجم اسم الزعيم على PC والموبايل',
    titleEn: '100% Unboxed Glows (Zero Rectangular Clipping) & Unified PC/Mobile Character Name Sizing',
    summaryAr:
      'إزالة سبب ظهور المستطيل المضيء حول بعض تصاميم اسم الزعيم عبر إلغاء overflow-hidden عن حاويات النص والبطاقات وإزالة الأقواس والخطوط الصندوقية وتقليص انتشار التوهّج ليلتصق بالحروف، مع تطبيق computeUnifiedNameFontPx الموحّد على شريط الموبايل والديسكتوب ومعرض الهوية والقائمة الرئيسية.',
    summaryEn:
      'Eliminates rectangular neon-glow clipping boxes by switching StyledCharacterName and gallery preview cells to overflow-visible, removing bracket/bar ornaments and wide shadow fog, and applying computeUnifiedNameFontPx across Desktop TopBar, Mobile TopBar, Identity Gallery, Boss Card, Main Menu, and Game Over.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إلغاء المستطيل الوهمي بالكامل: تغيير overflow-hidden إلى overflow-visible في StyledCharacterName ومعرض الهوية وMainMenu، وحذف زخارف الأقواس والخطوط الصندوقية وتقليل نصف قطر التوهّج ليبقى الاسم حرًا بدون أي حواف مقصوصة.',
        en: 'Zero Rectangular Glow Artifacts: Switched name wrappers to overflow-visible, removed bracket/bar ornaments (stencil_reticle, deco_brackets, imperial_rules, hud_chevrons), and tightened neon halos to hug the letterforms cleanly.',
      },
      {
        kind: 'improvement',
        ar: 'توحيد حقيقي على PC والموبايل: ربط شريط TopBar (نسختي الديسكتوب والموبايل) ومعرض الـ 24 تصميمًا وبطاقة الزعيم بحساب computeUnifiedNameFontPx وقياس عرض ذكي يمنع تقليص نمط واحد أو قصّ أطراف الحروف.',
        en: 'True PC & Mobile Size Parity: Wired computeUnifiedNameFontPx into both Mobile and Desktop TopBar portrait cards, Profile Identity gallery/boss card, and Game Over with smart parent-width auto-fit.',
      },
    ],
  },
  {
    version: 'v4.0.1',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'توحيد حجم جميع تصاميم اسم الزعيم الـ 24 بصريًا على أصغر مقاس متوازن',
    titleEn: 'Unified Optical Sizing Across All 24 Character Name Designs',
    summaryAr:
      'ضبط ومعايرة أحجام جميع تصاميم اسم الزعيم الـ 24 على أصغر مقاس بصري موحّد عبر معايرة ارتفاع الحروف لكل خط (Optical Cap-Height Normalization) وحساب المقاس الأدنى المشترك (computeUnifiedNameFontPx) في معرض الهوية، وبطاقة الزعيم، وشاشة نهاية الجولة، وشريط الديسكتوب والموبايل.',
    summaryEn:
      'Unifies all 24 Character Name Styles to match the smallest visual size by calibrating per-font optical cap-height scales (scaleEm <= 1.0) and synchronizing a shared minimum baseline via computeUnifiedNameFontPx across the Identity Gallery, Boss Card, Game Over summary, Main Menu, and TopBar.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'توحيد المقاس البصري للـ 24 تصميمًا: تقليص الخطوط العريضة والعالية (مثل Bungee Shade وNosifer وMonoton وBlack Ops One وOrbitron وSyne) ومعايرة المسافات بين الحروف لتتطابق جميعها في الارتفاع البصري مع أصغر مقاس موجود بدون أي تفاوت بين البطاقات.',
        en: 'Optical Cap-Height Calibration Across All 24 Styles: Normalized display fonts (Bungee Shade, Nosifer, Monoton, Black Ops One, Orbitron, Syne, Cinzel Decorative, etc.) down to one uniform visual height with balanced letter-spacing.',
      },
      {
        kind: 'improvement',
        ar: 'مزامنة المقاس الأدنى الموحّد (computeUnifiedNameFontPx): بدلاً من تصغير كل بطاقة على حدة فتظهر بطاقات ضخمة وأخرى صغيرة، تُحسب أصغر قيمة مناسبة عبر الـ 24 تصميمًا وتُطبّق موحّدة على الجميع في المعرض وبطاقة الزعيم وشاشة نهاية الجولة.',
        en: 'Synchronized Minimum Baseline (computeUnifiedNameFontPx): Replaces independent per-card auto-shrinking with a shared minimum font baseline across all 24 styles so switching styles never jumps in size.',
      },
    ],
  },
  {
    version: 'v4.0.0',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إطلاق الهوية الرسمية الجديدة: DISORDER — اللوجو المعتمد وترقية صورة البروفايل على الموبايل والنافذة',
    titleEn: 'Official Rebrand to DISORDER — New Emblem Everywhere & Upgraded Mobile/Modal Boss Portraits',
    summaryAr:
      'بداية حقبة جديدة رسميًا باسم DISORDER (و DISORDER: Mafia Simulator على المتاجر وPWA) مع اعتماد اللوجو الرسمي في القائمة الرئيسية وشريط التحكم وقائمة الموبايل وشاشة نهاية الجولة والموسوعة وأيقونات التطبيق، وترقية صورة البروفايل المصغرة على الموبايل لإظهار الإطارات ثلاثية الأبعاد وإضاءة الـ LED Neon، واستبدال أيقونة الـ Stickman الصفراء في نافذة البروفايل بصورة الزعيم الحية.',
    summaryEn:
      'Officially transitions the franchise to DISORDER (DISORDER: Mafia Simulator on PWA/stores) with the enhanced iron-shield emblem across Main Menu, Desktop & Mobile HUDs, Game Over, Codex, Favicon & App Icons, upgrades the Mobile TopBar portrait thumbnail to full 3D frames + outer LED Neon glow, and replaces the generic yellow user stickman icon in Profile Modal & Run menus with the player’s live framed Boss Avatar.',
    highlights: [
      {
        kind: 'feature',
        ar: 'الهوية واللوجو الرسمي لـ DISORDER: دمج الشعار المعتمد بدقة عالية وخلفية شفافة في القائمة الرئيسية (MainMenu)، وشريط الديسكتوب (TopBar)، ودرج الموبايل، وشاشة نهاية الجولة، والموسوعة (Codex)، وأيقونة المتصفح (Favicon)، وأيقونات PWA/Android (192px & 512px).',
        en: 'Official DISORDER Emblem & Rebrand: Integrated transparent high-res emblem across Main Menu, Desktop/Mobile TopBar, Game Over, Codex, browser favicon, and PWA/Android manifest icons (192×192 & 512×512).',
      },
      {
        kind: 'improvement',
        ar: 'ترقية صورة البروفايل المصغّرة على الموبايل: تفعيل الإطارات ثلاثية الأبعاد وإضاءة الـ LED Neon الخارجية داخل كارت الزعيم في شريط الموبايل العلوي لتطابق نسخة الديسكتوب تمامًا.',
        en: 'Mobile HUD Portrait Upgrade: Upgraded the Mobile TopBar boss thumbnail to full sculpted 3D frames with outer-only LED Neon glow matching Desktop.',
      },
      {
        kind: 'improvement',
        ar: 'إزالة أيقونة الـ Stickman الصفراء بالكامل: استبدال الأيقونة الافتراضية في ترويسة نافذة ملف الزعيم وقوائم الجولة بصورة وإطار الزعيم الحية فورًا.',
        en: 'Live Framed Boss Avatar in Headers: Replaced the generic yellow stickman icon in Profile Modal header and Run menus with the player’s live equipped Boss Avatar & 3D Frame.',
      },
    ],
  },
  {
    version: 'v3.9.1',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: '24 خامة فنية مباشرة داخل حروف اسم الزعيم (بدون مستطيلات) + شريط ديسكتوب كامل النصوص',
    titleEn: '24 Pure In-Glyph Textured Character Name Styles (Zero Boxes) & Full-Label Desktop TopBar',
    summaryAr:
      'إزالة المستطيلات تمامًا حول اسم الزعيم ونقل الـ 24 خامة فنية مباشرةً إلى داخل جسم الحروف نفسها عبر تقنية Dual-Layer Glyph Texturing (الذهب المطروق، زجاج الرصاص وشعاع الليزر، الحمم البركانية النابضة، نيون الزقاق، كروم سارينة المطاردة المتحرك، ظلال ستائر النوار، الألماس الأسود، دوائر السايبر، نقش بنك زيورخ، حراشف الأفعى، وأكثر) موزعة على Free وEarned وPremium.',
    summaryEn:
      'Removes all rectangular nameplate boxes and clips all 24 AAA material textures directly inside the letterforms themselves via Dual-Layer Glyph Texturing (zero shadow bleed, Arabic ligature preservation, Free / Earned / Premium tiers) alongside the full-label balanced Desktop TopBar.',
    highlights: [
      {
        kind: 'feature',
        ar: 'خامات فنية داخل الحروف نفسها بدون أي مستطيل (24 تصميمًا): تطبيق background-clip: text مع طبقة ظل وتجسيم خلفية منفصلة (Dual-Layer Glyph) لدمج خامة الحمم والليزر والكروم والستائر والماس والدوائر الإلكترونية داخل الحروف نفسها بوضوح تام في العربية والإنجليزية.',
        en: 'Pure In-Glyph Material Textures (Zero Boxes, 24 Styles): Dual-layer rendering clips volcanic magma, laser-cut shattered glass, animated police-siren chrome, Venetian blind shadows, black diamond facets, micro-circuits, and Swiss banknote hatching directly inside the text glyphs.',
      },
      {
        kind: 'feature',
        ar: 'توزيع متوازن على 3 أقسام: 4 خامات مجانية + 10 خامات تُكتسب بالإنجازات الفعلية + 10 خامات Premium (مفتوحة تلقائيًا للـ ADMIN) مع فلاتر عرض فورية وتحجيم Auto-Fit ذكي.',
        en: 'Balanced Tiered Catalog: 4 Free, 10 Achievement-Earned, and 10 Premium textured typography styles (auto-unlocked for ADMIN) with instant tier filters and Auto-Fit sizing.',
      },
    ],
  },
  {
    version: 'v3.9.0',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: '24 لوحة اسم شخصية فنية (AAA Nameplates) بالأقسام + إعادة كل نصوص شريط الديسكتوب بتوازن كامل',
    titleEn: '24 AAA Character Nameplates (Free / Earned / Premium) & Full-Label Balanced Desktop TopBar',
    summaryAr:
      'قفزة نوعية في تخصيص الهوية عبر 24 لوحة اسم شخصية متكاملة بالخامة والإضاءة والزخارف والخطوط الفريدة (4 مجانية، 10 تُكتسب بالإنجازات، و10 Premium)، مع استعادة نصوص Saves وAcademy وCodex وClassic في شريط الديسكتوب وضبط الـ Scale لإزالة الفراغ الميت دون قصّ شارة LEGENDARY.',
    summaryEn:
      'Introduces 24 bespoke AAA Character Nameplates combining photorealistic CSS material textures, vector micro-art overlays, and custom EN/AR typography across Free (4), Achievement-Earned (10), and Premium (10) tiers, while restoring every Desktop TopBar button label with balanced scaling and zero LEGENDARY clipping.',
    highlights: [
      {
        kind: 'feature',
        ar: '24 لوحة اسم شخصية فنية (AAA Nameplates): خامات وإضاءات فريدة تشمل الذهب العتيق بختم الشمع، زجاج الرصاص وشعاع الليزر، جمر الأوبسيديان النابض، نيون الزقاق المبتل، ملف FBI السري، باروك البندقية بالخنجر، كروم المطاردة المتحرك، ظلال سينما النوار، الألماس الأسود، عدسة القناص، نقش بنك زيورخ، كازينو مونت كارلو، وأكثر.',
        en: '24 Bespoke AAA Character Nameplates: Distinct textured plaques with vector micro-overlays including Antique Gold & Wax Seal, Bullet-Shattered Glass, Volcanic Obsidian Ember, Wet Alley Neon, Classified Dossier, Venetian Baroque Gothic, Liquid Chrome Siren, Film Noir Blinds, Sniper Thermal Scope, Zurich Banknote, Monte Carlo Casino & more.',
      },
      {
        kind: 'feature',
        ar: 'توزيع ذكي على 3 أقسام وفلاتر عرض: 4 لوحات مجانية + 10 لوحات تُكتسب تلقائيًا بإنجازات اللعبة الفعلية (تظهر كمكافآت في صفحة الإنجازات) + 10 لوحات Premium مفتوحة تلقائيًا للـ ADMIN.',
        en: 'Tiered Progression & Filters: 4 Free nameplates, 10 Achievement-Earned nameplates surfaced directly in Achievement reward tags, and 10 Premium vault nameplates auto-unlocked for ADMIN.',
      },
      {
        kind: 'improvement',
        ar: 'استعادة نصوص أزرار شريط الديسكتوب وإزالة الفراغ الميت: إظهار كلمات Saves وAcademy وCodex وClassic/Neon دائمًا مع ضبط الـ Scale لتملأ الشريط بتوازن تام مع إبقاء شارة LEGENDARY واضحة 100%.',
        en: 'Full-Label Balanced Desktop TopBar: Restores Saves, Academy, Codex, and Classic/Neon labels across all desktop widths with tuned compact scaling—eliminating dead space while keeping LEGENDARY completely unobstructed.',
      },
    ],
  },
  {
    version: 'v3.8.3',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ترقية 6 شارات Premium، التحجيم التلقائي لخط اسم الزعيم، وإصلاح قصّ LEGENDARY على الديسكتوب',
    titleEn: '6-Slot Premium Badge Expansion, Auto-Fit Character Name Scaling & Unclipped Desktop HUD',
    summaryAr:
      'إضافة ترقية Premium ترفع الحد الأقصى للشارات المثبتة من 3 إلى 6 شارات (مفتوحة تلقائيًا لحساب ADMIN)، وبناء آلية تحجيم تلقائي ذكية لخط اسم الزعيم (Auto Font-Size Scaling) تمنع قصّ الأسماء الطويلة داخل كارت البروفايل، مع إعادة موازنة شريط الديسكتوب لإظهار زر LEGENDARY كاملًا بلا قصّ.',
    summaryEn:
      'Adds a Premium 6-Slot Badge Expansion upgrade (automatically active for ADMIN), builds dual-layer Auto Font-Size Scaling so long or decorative Character Names always fit cleanly inside their frame without ellipsis truncation, and rebalances the Desktop TopBar so LEGENDARY never clips.',
    highlights: [
      {
        kind: 'feature',
        ar: 'ترقية Premium لـ 6 شارات (bl_badge_slots_6): مضاعفة خانات الشارات المثبتة من 3 إلى 6 شارات مع شارة ترقية واضحة في معرض الشارات وحماية خادمية كاملة (مفتوحة تلقائيًا لـ ADMIN).',
        en: '6-Slot Premium Badge Expansion (bl_badge_slots_6): Doubles equipped badge slots from 3 to 6 with server-authoritative verification (auto-unlocked for ADMIN & Premium Pass holders).',
      },
      {
        kind: 'improvement',
        ar: 'التحجيم التلقائي الذكي لخط اسم الزعيم (Auto Font-Size Scaling): قياس فعلي فوري لعرض النص بعد تحميل الخطوط وتصغير حجم الخط تلقائيًا ليتناسب بدقة داخل مربع الآفاتار في الديسكتوب والموبايل والبروفايل بدون قصّ (REVOLU...).',
        en: 'Smart Auto-Fit Character Name Scaling: Measures live rendered text width after font load and smoothly scales font-size to fit cleanly inside TopBar portrait cards and Profile headers without ellipsis clipping.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح قصّ شارة LEGENDARY على الديسكتوب: إزالة overflow-hidden وموازنة أزرار الصف الأول في TopBar وتوسيع مربع البروفايل لتظهر LEGENDARY كاملة وبوضوح على جميع مقاسات الشاشات.',
        en: 'Unclipped Desktop LEGENDARY Badge: Removed clipping overflow on Tier 1 identity strip and rebalanced action button density so LEGENDARY stays 100% readable across 1024px–4K viewports.',
      },
    ],
  },
  {
    version: 'v3.8.2',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إعادة إضاءة الـ LED Neon الخارجية الحقيقية للإطارات و12 خطًا وتصميمًا فنيًا فريدًا لاسم الزعيم',
    titleEn: 'True Outer-Only LED Neon Frame Halos & 12 Bespoke Premium Character Name Fonts',
    summaryAr:
      'إصلاح إضاءة الـ LED Neon للإطارات الـ 3D بحيث تسطع بوضوح من الخارج فقط خلف الآفاتار دون تغطية الصورة وبتخفيف طفيف عن السابق، وإعادة بناء تصاميم اسم الزعيم الـ 12 باستخدام خطوط فنية وعربية/إنجليزية حقيقية فريدة (قوطي، روماني، توقيع حبر، آرت ديكو، ستنسل، 3D مجسم، سايبر كروم، وغيرها) بدل مجرد تغيير الألوان.',
    summaryEn:
      'Restores true silhouette-accurate LED neon glow strictly behind the opaque portrait layer (zero inward face bleed, subtly softer output) and rebuilds all 12 Premium Character Name styles with genuinely distinct EN/AR display & calligraphy typefaces, 3D extrusions, strokes, and bespoke ornaments.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إضاءة LED Neon خارجية حقيقية للإطارات: استخدام طبقة ظِلّ خارجية مطابقة لهندسة كل إطار خلف صورة الآفاتار المصمتة، لإظهار إضاءة النيون الخارجية بوضوح مع حجب 100% من أي تسرّب داخلي على الصورة وتخفيف طفيف لشدة الوهج.',
        en: 'True Outer-Only LED Neon Frames: Renders a rear contour neon silhouette behind the solid opaque portrait layer so every spike, crown, and hex edge glows crisply outward with zero inward bleed.',
      },
      {
        kind: 'feature',
        ar: '12 خطًا وتصميمًا فنيًا حقيقيًا لاسم الزعيم (EN + AR): قوطي العرّاب (Blackletter)، نقش إمبراطوري (Cinzel Decorative)، توقيع الدون (Calligraphy / رقعة)، آرت ديكو 1920، ستنسل عسكري مقطوع، مجسّم 3D ذهبي، كروم سايبر بانزياح لوني، حبر الدم المتقطر، ماركر الشارع، نخبة زيورخ المائل، هندسة مفرّغة بإطار ذهبي، وشفرة القيادة التكتيكية.',
        en: '12 Bespoke Premium Font Designs (EN + AR): Godfather Gothic, Imperial Crest, Don’s Fountain Signature, Art Deco 1920, Cartel Stencil, 3D Bullion Block, Cyber Chrome Chromatic Split, Crimson Infamy Drip, Street Kingpin Tag, Zurich Editorial Italic, Syndicate Hollow Outline & Command Cipher HUD.',
      },
    ],
  },
  {
    version: 'v3.8.1',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إضاءة خارجية أنقى للصور، 12 تصميمًا فنيًا لاسم الزعيم، و24 شارة مرتبطة بإنجازات اللعبة',
    titleEn: 'Outer-Only Avatar Glow, 12 Artistic Premium Name Styles & 24 Lore-Accurate Badges',
    summaryAr:
      'صقل إضاءة إطارات الصور لتسطع من الخارج فقط دون تغطية صورة الآفاتار مع تخفيف طفيف لشدتها، وإضافة 12 تصميمًا فنيًا Premium لتخصيص اسم الشخصية، وتوسيع الشارات إلى 24 شارة مستوحاة بالكامل من عالم اللعبة ومرتبطة بإنجازاتها.',
    summaryEn:
      'Refined 3D avatar frame halos to radiate strictly outward behind the portrait with softer intensity, launched 12 artistic Premium Character Name typography styles, and expanded Profile Badges to 24 game-lore badges tied directly to achievements.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'إضاءة خارجية فقط للآفاتار (Outer-Only Glow): نقل هالة الإطارات الـ 3D لطبقة خلفية مستقلة مع تخفيف طفيف للوهج حتى تبقى صورة الآفاتار صافية تمامًا دون أي تسرّب ضوئي داخلي.',
        en: 'Outer-Only Portrait Halo: Moved 3D frame glows to a dedicated rear layer with slightly dialed-back intensity so avatar portraits remain 100% crisp and unobstructed.',
      },
      {
        kind: 'feature',
        ar: '12 تصميمًا فنيًا Premium لاسم الزعيم (Character Name Styles): ذهب سائل 24K، سلالة قرمزية، نيون سايبر، منشور هولوجرام، زمرد الكارتيل، جمر مصهور، ألماس متجمد، مخمل ملكي، كروم أوبسيديان، نقش العرّاب، سم الأفعى، وكسوف منتصف الليل.',
        en: '12 Artistic Premium Character Name Styles: Liquid Gold 24K, Crimson Bloodline, Synthwave Neon, Hologram Prism, Emerald Cartel, Molten Ember, Diamond Ice, Royal Velvet, Obsidian Chrome, Godfather Engraving, Venom Viper & Midnight Eclipse.',
      },
      {
        kind: 'feature',
        ar: '24 شارة مستوحاة من عالم اللعبة ومرتبطة بالإنجازات: إزالة الشارات التقنية بالكامل وإضافة 20 شارة إنجاز تغطي كل محاور اللعبة (الاقتصاد، السوق، الصناعة، العصابة، المافيا، القانون، والإتقان) + شارة ADMIN الرسمية + 3 شارات Premium.',
        en: '24 Game-Lore Profile Badges: Replaced technical badges with 20 achievement-linked game badges across every gameplay pillar plus the official ADMIN crest and 3 Premium badges.',
      },
    ],
  },
  {
    version: 'v3.8.0',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'نظام شارات البروفايل (Profile Badges) وصلاحية الإدارة الموثّقة (ADMIN Pass)',
    titleEn: 'Profile Badges System (12 Luxury Badges) & Server-Authoritative ADMIN Pass',
    summaryAr:
      'إطلاق نظام شارات متكامل يضم 12 شارة مميزة (رسمية، بالإنجازات، وPremium) قابلة للتثبيت حتى 3 شارات في وقت واحد على بطاقة الزعيم والقائمة الرئيسية ونهاية الجولة، مع صلاحية الإدارة الموثّقة من السيرفر (bl_admin_pass) التي تفتح كافة العناصر التجميلية وتظهر شارة ADMIN بأمان تام.',
    summaryEn:
      'Introduces a 12-badge Profile Showcase system across Official, Earned, and Premium tiers (equip up to 3 badges on Boss Profile, Main Menu, Run Summary & shareable Boss Card), backed by a server-authoritative ADMIN pass (bl_admin_pass) unlocking all cosmetics and badges with zero client-side forgery risk.',
    highlights: [
      {
        kind: 'feature',
        ar: 'نظام شارات البروفايل (12 شارة • حتى 3 مُفعّلة): 5 شارات رسمية (ADMIN، FOUNDER، VERIFIED، BUG HUNTER، OG SYNDICATE) + 5 شارات إنجازات (IRONMAN، GODFATHER، $1B CLUB، WARLORD، GRADUATE) + شارتا Premium (VIP، HIGH ROLLER) مع فلاتر عرض ومعاينة حية.',
        en: '12-Badge Profile System (Equip up to 3): 5 Official badges (ADMIN, FOUNDER, VERIFIED, BUG HUNTER, OG SYNDICATE), 5 Achievement-earned prestige badges (IRONMAN, GODFATHER, $1B CLUB, WARLORD, GRADUATE), and 2 Premium badges (VIP, HIGH ROLLER) with instant filters and live preview.',
      },
      {
        kind: 'feature',
        ar: 'صلاحية الإدارة الموثّقة من السيرفر (ADMIN Pass — bl_admin_pass): تُقرأ حصريًا من جدول user_entitlements المحمي بـ RLS على Supabase لتفتح جميع الصور الـ 36 والألقاب الـ 24 والإطارات الـ 24 والشارات الـ 12 وتغيير @Username بلا قيود، مع منع تزويرها محليًا أو عبر JSON.',
        en: 'Server-Authoritative ADMIN Pass (bl_admin_pass): Verified strictly via RLS-protected Supabase user_entitlements to unlock all 36 portraits, 24 titles, 24 frames, 12 badges, and unlimited @Username renames—strictly stripped from unsigned JSON imports.',
      },
      {
        kind: 'improvement',
        ar: 'عرض الشارات في كامل الواجهة ومزامنتها سحابيًا: ظهور الشارات المثبتة على بطاقة الزعيم والقائمة الرئيسية وشاشة نهاية الجولة وبطاقة النسخ النصي، مع حفظها تلقائيًا عبر Supabase بدون كسر الجداول الحالية.',
        en: 'Full Showcase & Seamless Cloud Sync: Displays equipped badges across Boss Profile, Main Menu, Game Over summary, and copied Boss Cards while syncing cleanly through Supabase profile preferences.',
      },
    ],
  },
  {
    version: 'v3.7.7',
    date: '2026-12-15',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'ختم تدقيق QA الشامل وإعادة بناء شريط الموبايل بنظام Grid وتعطيل الأونلاين مؤقتًا',
    titleEn: 'QA Discovery Seal, Symmetric CSS Grid Mobile TopBar & Complete Online Lock',
    summaryAr:
      'إغلاق كافة ملاحظات تقارير الفحص الاستكشافي: عزل كامل لمكافآت وسجل المسيرة داخل الأكاديمية، مطابقة سعر Peak Dump في المخزن مع سعر الشارع الفعلي، تفعيل خصم مصاريف التخريب من ثروة الدونات، منع تغطية بطاقة الأكاديمية لزر التصويت، تعطيل الأونلاين مؤقتًا في كل الشاشات، وإعادة بناء شريط الموبايل بتوزيع Grid متوازن.',
    summaryEn:
      'Closes every validated QA finding: strict Boss Profile & achievement isolation during Academy lessons, exact Street-price parity on manual Stash Peak Dump quotes, real Sabotage upkeep drain on rival net worth, non-overlapping Sovereign petition coachmarks, unified Online Multiplayer lock (Coming Soon), and a balanced CSS Grid mobile TopBar with zero orphan buttons.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'شريط موبايل شبكي متوازن (CSS Grid): إزالة التمدّد العشوائي للأزرار المنفردة وتوزيع صفوف الهوية والمدينة والمخاطر (grid-cols-3/4) والاختصارات السريعة بتناسق تام.',
        en: 'Balanced CSS Grid Mobile TopBar: Eliminated orphan full-width button wrapping with locked grid rows for tactical risks, compact City/Rewind/Cargo bar, and symmetric Quick Actions.',
      },
      {
        kind: 'fix',
        ar: 'عزل تام لمكافآت الأكاديمية (Ch.1–5): منع فصول التدريب المجهّزة من فتح إنجازات اللعب الحي أو تعديل أعلى ثروة ورتبة في ملف الزعيم مع بقاء إنجاز إتمام الأكاديمية (5/5) فعالًا.',
        en: 'Strict Academy Career Isolation: Training scenarios no longer unlock live-run achievements, fire false toasts, or alter Career Peak NW / Rank while keeping Academy Graduate (5/5) intact.',
      },
      {
        kind: 'fix',
        ar: 'دقة سعر Peak Dump ونزيف التخريب (Sabotage) وبطاقة التصويت: توحيد سعر المعاينة والتنفيذ في المخزن مع سعر الشارع الفعلي، خصم مصاريف التعطيل فعليًا من ثروة الدون، وإزاحة بطاقة الأكاديمية تلقائيًا عن زر Approve Seat.',
        en: 'Accurate Stash Peak Dump, Real Sabotage Drain & Clear Vote Button: Synced local Stash quotes 1:1 with live Street prices, allowed Sabotage upkeep to drain rival wealth below $12K, and docked Academy cards clear of Approve Seat.',
      },
      {
        kind: 'improvement',
        ar: 'تعطيل طور الأونلاين مؤقتًا بالكامل: قفل جميع نقاط الدخول للأونلاين بوسم «قريبًا (Soon)» وتعطيل الاتصال التلقائي لحين جاهزيته الكاملة، مع تحديث الدليل (Codex).',
        en: 'Unified Online Multiplayer Lock: Locked all Online entry points (Main Menu, Mobile Drawer & In-Campaign bar) as Coming Soon and disabled auto-reconnect until launch readiness.',
      },
    ],
  },
  {
    version: 'v3.7.6',
    date: '2026-12-14',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إظهار اسم المدينة بالكامل بدون Scroll واستثمار مساحة Cargo بأزرار سريعة',
    titleEn: 'Full City Name Without Scroll & Reclaimed Cargo Space With Quick Actions',
    summaryAr:
      'إزالة شريط التمرير الأفقي عن اسم المدينة في الموبايل مع إظهاره كاملًا بوضوح، وتصغير عرض شريط الشحنة Cargo لاستثمار المساحة الفائضة بأزرار وصول سريع (السجل، الحفظ، الدليل).',
    summaryEn:
      'Removed horizontal scrolling on the mobile city name so it renders in full without scrollbars, while trimming oversized Cargo width to add fast Ledger, Saves, and Codex shortcuts.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'اسم المدينة بالكامل بدون Scroll: عرض اسم المدينة بوضوح كامل دون شريط تمرير أفقي يقصّ النص أو يرهق اللاعب.',
        en: 'Full City Readability Without Scroll: Displays the city name in full without horizontal scrollbars or mid-word clipping.',
      },
      {
        kind: 'improvement',
        ar: 'استثمار مساحة Cargo بأزرار سريعة: موازنة حجم شريط الشحنة وإضافة أزرار وصول سريع للسجل والحفظ والدليل بجانبه.',
        en: 'Reclaimed Cargo Space With Quick Buttons: Compacted Cargo sizing and added quick-access buttons for Ledger, Saves, and Codex alongside it.',
      },
    ],
  },
  {
    version: 'v3.7.5',
    date: '2026-12-14',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'إظهار اسم المدينة بالكامل في شريط TopBar (موبايل وديسكتوب)',
    titleEn: 'Full City Name in TopBar (Mobile & Desktop)',
    summaryAr:
      'إزالة الاقتطاع والحد الأقصى للعرض عن اسم المدينة في شريط TopBar ليظهر بالكامل دون قصّ أو اختصار في الموبايل والديسكتوب.',
    summaryEn:
      'Removed truncation and max-width caps on the city label in TopBar so the full city name displays clearly on both mobile and desktop.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'إظهار اسم المدينة كاملًا في الموبايل: إزالة truncate عن اسم المدينة مع إتاحة التمرير الأفقي السلس عند ضيق المساحة.',
        en: 'Full Mobile City Name: Removed truncate on the city label with smooth horizontal scroll fallback on ultra-narrow screens.',
      },
      {
        kind: 'improvement',
        ar: 'إزالة قيود max-w عن اسم المدينة في شريط الديسكتوب العلوي.',
        en: 'Full Desktop City Name: Removed max-width truncation limits on the desktop header city label.',
      },
    ],
  },
  {
    version: 'v3.7.4',
    date: '2026-12-14',
    badgeAr: 'إصدار سابق',
    badgeEn: 'PREVIOUS',
    titleAr: 'توسيع شريط الموبايل العلوي ومنع اقتطاع القيم التكتيكية',
    titleEn: 'Roomier Mobile TopBar & Unclipped Tactical Badges',
    summaryAr:
      'تحسين توزيع أزرار وشارات الموبايل العلوية بحيث تظهر قيم الحرارة والمطلوبية والسمعة والشحنة بوضوح دون قصّ مربك (`...`) أو تزاحم على الشاشات الضيقة.',
    summaryEn:
      'Refined mobile TopBar tactical badge sizing and wrapping so Heat, Wanted, Underworld standing, Cargo, and city labels stay legible without cramped truncation.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'إزالة الاقتطاع المربك عن شارات الصف التكتيكي في الموبايل: إظهار أرقام الحرارة والمطلوبية والسمعة والشحنة كاملة مع التفاف مرن عند ضيق العرض.',
        en: 'Unclipped Mobile Tactical Badges: Removed tight ellipsis truncation on Heat, Wanted, Underworld, and Cargo pills with clean wrapping on narrow screens.',
      },
      {
        kind: 'improvement',
        ar: 'تحسين عرض اسم المدينة في الصف العلوي للموبايل مع إبقاء العنوان الكامل عند التمرير.',
        en: 'Improved Mobile City Label Readability: Preserved city name visibility with full title attribute.',
      },
    ],
  },
  {
    version: 'v3.7.3',
    date: '2026-12-14',
    badgeAr: 'حزمة مجمّعة',
    badgeEn: 'CUMULATIVE',
    titleAr: 'حزمة تراكمية متكاملة (v3.3.0 – v3.7.3): 36 صورة، 24 إطارًا 3D، 24 لقبًا مضيئًا، 100 إنجاز وهيكلة Supabase',
    titleEn: 'Cumulative Release Bundle (v3.3.0 – v3.7.3): 36 Avatars, 24 3D Frames, 24 Titles, 100 Achievements & Supabase Schema',
    summaryAr:
      'تجميع وتوحيد كافة التحديثات والتصحيحات من v3.3.0 حتى v3.7.3 في حزمة واحدة متكاملة وجاهزة للفك المباشر داخل جذر المشروع، مع إصلاحات TypeScript/oxlint وتحديث سجل الإصدارات والاختبارات.',
    summaryEn:
      'Cumulative release packaging all profile overhaul, 36 Mafia Noir WebP avatars, 24 sculpted 3D frames, 24 flanked titles, localization polish, 100 achievements across 8 axes, and Supabase schema/reserved-handles work into one clean drop-in bundle.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'حزمة تراكمية موحّدة: تضم كل الملفات والأصول الجديدة (public/avatars وpublic/frames) وتعديلات الواجهة والمحرك وسجل الإصدارات والاختبارات في أرشيف واحد جاهز للفك المباشر.',
        en: 'Single Drop-In Cumulative Bundle: Combines all art assets (public/avatars & public/frames), UI/engine modules, Supabase migration, changelog, and test suites into one archive.',
      },
      {
        kind: 'fix',
        ar: 'تثبيت كافة إصلاحات البناء والاختبارات: استيفاء حقول WeaponStock وProductionAsset، مطابقة أنواع مراسيم المجلس، وتصفية تجميع الإنجازات في ProfileAchievementsTab.',
        en: 'All Build & Lint Fixes Included: Completed WeaponStock/ProductionAsset test fixtures, aligned decree kinds in achievementEvaluator, and ensured pure rendering in ProfileAchievementsTab.',
      },
    ],
  },
  {
    version: 'v3.7.2',
    date: '2026-12-14',
    badgeAr: 'قاعدة البيانات',
    badgeEn: 'SUPABASE & HANDLES',
    titleAr: 'هيكلة قاعدة بيانات Supabase الموحّدة ودعم المعرّفات المحجوزة للإدارة',
    titleEn: 'Unified Supabase Database Schema & Admin Reserved Handle Support',
    summaryAr:
      'تنظيم جداول وسياسات الأمان (RLS) ودوال RPC في ملف ترحيل SQL شامل، مع دعم استيعاب المعرّفات المحجوزة المعينة من السيرفر لحسابات الإدارة دون إسقاط الجلسة إلى وضع الضيف.',
    summaryEn:
      'Consolidated Supabase tables, RLS policies, and security-definer RPCs into a clean migration script, and enabled client profile hydration to preserve server-assigned reserved/vault @Usernames cleanly.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'تنظيم كامل لهيكل قاعدة البيانات (supabase/migrations/20261214_organized_schema_and_reserved_handles.sql): تنظيم جداول profiles وuser_entitlements وreserved_usernames مع سياسات RLS وفهارس البحث السريع.',
        en: 'Organized Supabase Architecture: Structured profiles, user_entitlements, and reserved_usernames tables with case-insensitive unique indexes, RLS policies, and security-definer RPCs.',
      },
      {
        kind: 'fix',
        ar: 'تفعيل المعرّفات المحجوزة للإدارة بأمان: إضافة دالة admin_assign_reserved_username المحمية بصلاحية service_role فقط، وتحديث hydrateProfile لقبول المعرّف المحجوز المعين من السيرفر مع استمرار حظره أمام التسجيل العام.',
        en: 'Safe Admin Reserved Handle Support: Added service_role-only admin_assign_reserved_username RPC and updated hydrateProfile to honor server-assigned reserved handles while still blocking public signup claims.',
      },
    ],
  },
  {
    version: 'v3.7.0',
    date: '2026-12-14',
    badgeAr: '100 إنجاز',
    badgeEn: '100 ACHIEVEMENTS',
    titleAr: 'منظومة الـ 100 إنجاز الشاملة (8 محاور، 4 درجات ندرة، 10 أسرار وطابور إشعارات)',
    titleEn: '100-Achievement Empire System (8 Axes, 4 Rarity Tiers, 10 Secrets & Toast Queue)',
    summaryAr:
      'توسيع نظام الإنجازات من 18 إلى 100 إنجاز متنوع يغطي كل أنظمة اللعبة العميقة (الاقتصاد والبنوك والإقراض، السوق والاحتكار، الصناعة، العصابة والترسانة، المافيا وحرب الكارتيلات، القانون والاستخبارات، الإتقان والصمود، و10 تحديات سرّية مخفية)، مع متصفح بحث وفلاتر وأشرطة تقدم وطابور إشعارات متتابع.',
    summaryEn:
      'Expanded achievements from 18 to 100 unique milestones across 8 gameplay axes (Economy & Banking, Market & Cartel, Industry, Gang & Arsenal, Mafia & War, Law & Stealth, Mastery & Modes, plus 10 hidden Secret Challenges) with 4 rarity tiers (Bronze/Silver/Gold/Mythic), live progress bars, smart search/closest-to-unlock sorting, and a sequential toast queue.',
    highlights: [
      {
        kind: 'feature',
        ar: '100 إنجاز على 8 محاور و4 درجات ندرة (برونزي • فضي • ذهبي • أسطوري): تشمل كل أنظمة DISORDER من تصفير الدين والمليار الأسود واحتكار 6 أسواق والـ SpecOps والترسانة الثقيلة ومراسيم المجلس وزرع العملاء والـ Legendary Pure Ironman.',
        en: '100 Achievements Across 8 Axes & 4 Rarity Tiers (Bronze, Silver, Gold, Mythic): Covers every DISORDER system from Debt-Free and Black Billionaire to 6-Market Cartels, Tier-4 Labs, SpecOps/RPG-7 Arsenals, Council Decrees, FBI Moles, and Legendary Pure Ironman.',
      },
      {
        kind: 'feature',
        ar: '10 إنجازات سرّية مخفية (Secret ???): تحديات جريئة مخفية الوصف حتى تُكتشف أثناء اللعب (مثل الذئب المنفرد، العائد من الحافة، معجزة المحكمة، رحّالة 12 مدينة، والشبح المطلق).',
        en: '10 Hidden Secret Challenges: Spoiler-protected cards (???) covering daring playstyles like Lone Wolf Tycoon, Back From the Brink, Courtroom Miracle, 12-City Globetrotter, and The Ultimate Phantom.',
      },
      {
        kind: 'improvement',
        ar: 'محرك تقييم أحادي المرور O(N) وطابور إشعارات وبحث ذكي: تقييم الـ 100 إنجاز في تمريرة واحدة سريعة، طابور إشعارات متتابع عند فتح عدة إنجازات معًا، فلتر «الأقرب للفتح»، ومربع بحث فوري يحافظ على سرية الإنجازات المخفية.',
        en: 'Single-Pass O(N) Evaluator, Sequential Toast Queue & Smart Browser: Ultra-fast evaluation with 48+ live progress bars, multi-unlock toast queue with rarity styling, Closest-to-Unlock sorting, and spoiler-safe instant search.',
      },
    ],
  },
  {
    version: 'v3.6.0',
    date: '2026-12-14',
    badgeAr: 'إطارات 3D',
    badgeEn: '3D FRAMES',
    titleAr: '24 إطارًا منحوتًا ثلاثي الأبعاد (3D Bold Frames) وألقاب شرف مشطوفة ومضيئة',
    titleEn: '24 Sculpted 3D Bold Prestige Frames & Luminous Chamfered Boss Nameplates',
    summaryAr:
      'الارتقاء بإطارات ملف الزعيم من خطوط مسطّحة إلى 24 إطارًا ثلاثي الأبعاد منحوتًا بعمق وإضاءة معدنية أصيلة تعبّر عن أنظمة اللعبة (السجل المخملي بالختم الشمعي، خزنة زيورخ، بوصلة التهريب، درع الأيرون مان، تاج العرّاب، نصال الشبح، سلاسل الكارتيل، الجمر المصهور، والمنشور الهولوجرامي)، مع ترقية الألقاب الـ 24 إلى لوحات شرف مشطوفة ومضيئة.',
    summaryEn:
      'Upgraded all 24 avatar frames from flat outlines to bold, sculpted 3D RGBA WebP frames inspired by DISORDER lore (wax-sealed velvet ledger, Zurich vault door, smuggler wheel, emerald ironman hex, ruby Godfather crown, stiletto blades, cartel chains, molten embers & holographic prism), paired with luminous chamfered Boss Title nameplates.',
    highlights: [
      {
        kind: 'feature',
        ar: '24 إطارًا ثلاثي الأبعاد بقلب شفاف (public/frames/*.webp): 10 مجانية + 6 بالإنجازات + 8 Premium متحركة بوهج ضوئي (جمر، ذهب سائل، هولوجرام، زمرد)، مقصوصة بدقة هندسية مطابقة لكل شكل بـ 0% فجوة و0% تسرّب.',
        en: '24 Hand-Sculpted 3D RGBA WebP Frames: 10 Free + 6 Achievement Earned + 8 Animated Luminous Premium halos, precision-centered with per-frame geometric masking for zero gap and zero portrait bleed.',
      },
      {
        kind: 'feature',
        ar: 'ترقية لوحات الألقاب المضيئة (BossTitleBadge): قصّ هندسي مشطوف (Chamfered Nameplates)، خطوط إضاءة علوية وسفلية متوهجة، رموز جانبية أكبر ومضيئة بظل نيون/ذهبي، ولمعة معدنية للألقاب المكتسبة والـ Premium.',
        en: 'Luminous Chamfered Boss Nameplates: Angled bevel silhouettes, glowing top/bottom rim highlights, enlarged luminous symmetrical flank emblems, and animated metallic sheen for prestige titles.',
      },
      {
        kind: 'improvement',
        ar: 'نظام عرض هجين وأوفلاين PWA v7: عرض الإطارات الـ 3D الكاملة في مقاسات sm/md/lg مع وضع مدمج فائق الوضوح في شريط الموبايل الصغير (xs)، وتخزين /frames/ أوفلاين عبر Service Worker v7.',
        en: 'Hybrid HUD Rendering & Offline PWA v7: Full 3D sculpted frames across sm/md/lg with crisp compact fallback for tiny mobile HUD (xs), plus offline /frames/ caching in Service Worker v7.',
      },
    ],
  },
  {
    version: 'v3.5.1',
    date: '2026-12-14',
    badgeAr: 'توطين ولغة',
    badgeEn: 'LOCALIZATION',
    titleAr: 'تدقيق شامل للغة والتوطين (العربية والإنجليزية) وتوحيد الأرقام والمصطلحات',
    titleEn: 'Full Language & Localization Audit, Terminology Unification & Consistent Numerals',
    summaryAr:
      'فحص وإصلاح شامل لجميع النصوص والتلميحات عبر الواجهة والمحرك والسيرفر: تعريب كل العناصر المتسرّبة بالإنجليزية، توحيد المصطلحات العربية (كارتيل، نوير، مقفل، بريد إلكتروني)، إزالة تكرار أسماء الأفاتارات والألقاب، توحيد تنسيق الأرقام بـ en-US، ومزامنة عنوان التبويب.',
    summaryEn:
      'Comprehensive localization polish across UI, engine, and server: translated remaining English labels, tooltips, and Sandbox/Codex controls, unified Arabic terminology, disambiguated overlapping avatar/title names, bilingualized server validation errors, synced document.title, and standardized all 320 numeric toLocaleString() calls.',
    highlights: [
      {
        kind: 'fix',
        ar: 'تعريب جميع النصوص المتسرّبة للواجهة العربية: رؤوس وخلايا دليل اللعبة (Codex)، لوحة Sandbox، شارات التقطير والتفريغ للمخازن البعيدة، تفاصيل سجل المطلوبية والابتزاز، تلميحات السحب وأزرار الإغلاق، ورسائل التحقق الخمس في سيرفر الأونلاين.',
        en: 'Zero English Leaks in Arabic Mode: Localized Codex headers/cells, SandboxPanel controls & status options, remote Stash Drip/Dump pills, Wanted/Sandbox logs, modal drag tooltips & Close labels, and all 5 multiplayer server validation errors.',
      },
      {
        kind: 'improvement',
        ar: 'توحيد المصطلحات العربية وفكّ تكرار مسميات الهوية: توحيد «كارتيل»، «مافيا نوير»، «مقفل»، و«بريد إلكتروني» في كل الملفات، مع تمييز أسماء الأفاتارات (وسيط النوير، السجل القرمزي، Rain Fixer) عن الألقاب المشابهة.',
        en: 'Unified Terminology & Distinct Cosmetics: Standardized Arabic spelling across Codex, Tutorial & Profile, and disambiguated overlapping portrait/title names (Noir Broker, Crimson Ledger, Rain Fixer).',
      },
      {
        kind: 'improvement',
        ar: 'توحيد عرض الأرقام ومزامنة عنوان الصفحة: تحويل 320 استدعاء .toLocaleString() إلى en-US لمنع تداخل الأرقام الشرقية والغربية في المتصفحات العربية، وتحديث document.title تلقائيًا عند تبديل اللغة.',
        en: 'Consistent Numerals & Tab Title Sync: Standardized 320 bare .toLocaleString() calls to en-US to prevent mixed numeral glyphs on Arabic browsers, and synced document.title on language switch.',
      },
    ],
  },
  {
    version: 'v3.5.0',
    date: '2026-12-14',
    badgeAr: 'إطارات وألقاب',
    badgeEn: 'FRAMES & TITLES',
    titleAr: '24 إطارًا منحوتًا (Sculpted Frames) و24 لقب زعيم مزين برموز متناظرة',
    titleEn: '24 Sculpted Prestige Frames & 24 Flanked Boss Title Nameplates',
    summaryAr:
      'استبدال الإطارات اللونية البسيطة بـ 24 إطارًا منحوتًا بهندسات حقيقية (مربعات مشطوفة، سداسية، دروع، دوائر باروكية، وتيجان) مع حركة ضوئية لـ 8 إطارات Premium، وتوسيع الألقاب إلى 24 لوحة شرف مزينة برموز متناظرة يمينًا ويسارًا مع فلاتر عرض سريعة.',
    summaryEn:
      'Replaced basic colored borders with 24 handcrafted sculptural vector frames (beveled Art Deco, hexagonal armor, shields, brass compasses, baroque crowns & animated Premium halos) and expanded Boss Titles to 24 flanked ornamental nameplates with symmetrical left/right emblems.',
    highlights: [
      {
        kind: 'feature',
        ar: '24 إطارًا منحوتًا بهندسات متميزة: 10 إطارات مجانية (آرت ديكو، تروس وبستوني، خزنة زيورخ، بوصلة، طاولة رهانات، نيون، ماهوجني) + 6 إطارات بالإنجازات (درع الأيرون مان السداسي، تاج المجلس، نصل الشبح، سلاسل الكارتيل، ختم الاحتكار، عرش R10) + 8 إطارات Premium متحركة.',
        en: '24 Handcrafted Sculpted Frames: 10 Free (Art Deco, Brass Gears, Zurich Vault, Harbor Compass, High-Roller, Midnight Neon, Mahogany) + 6 Achievement Earned (Hex Ironman, Commission Crown, Ghost Blade, Cartel Chains, Monopoly Medallion, R10 Sovereign) + 8 Animated Premium Halos.',
      },
      {
        kind: 'feature',
        ar: '24 لقب زعيم مزين برموز متناظرة (BossTitleBadge): 10 ألقاب مجانية + 8 ألقاب إنجاز + 6 لوحات شرف Premium، كل لقب محاط برمز مطابق من اليمين واليسار (أغصان غار، دروع، خناجر، بستوني، تيجان، موازين، مفاتيح، وجمر) مع لمعة معدنية ودمج مباشر في شاشة نهاية الجولة.',
        en: '24 Flanked Boss Title Nameplates: 10 Free + 8 Earned + 6 Mythic Premium plates, each symmetrically flanked left & right with bespoke vector emblems (laurel wings, shields, daggers, spades, crowns, scales, keys & flames), showcased across Profile and Game Over screens.',
      },
      {
        kind: 'improvement',
        ar: 'فلاتر ذكية ومعاينة حية: شريط تصفية فوري لكل من الألقاب والإطارات (الكل / مجاني / بالإنجازات / Premium) مع قص هندسي مطابق لشكل كل إطار واحترام إعداد prefers-reduced-motion.',
        en: 'Smart Filters & Geometric Masking: Instant tier filters for both Titles and Frames, exact silhouette clip-path masking per frame shape, and full prefers-reduced-motion accessibility support.',
      },
    ],
  },
  {
    version: 'v3.4.0',
    date: '2026-12-14',
    badgeAr: 'معرض الصور',
    badgeEn: 'AVATARS ART',
    titleAr: 'معرض صور الزعيم الفني (36 بورتريه Mafia Noir مرسوم) وفلاتر الهوية',
    titleEn: 'Boss Portraits Art Collection (36 Illustrated Mafia Noir Avatars) & Gallery Filters',
    summaryAr:
      'إطلاق مكتبة فنية متكاملة تضم 36 صورة رمزية مرسومة بدقة عالية بصيغة WebP خفيفة (30 صورة مجانية مقسّمة على 5 فئات نوير + 2 بالإنجازات + 4 صور Premium فاخرة للمتجر)، مع شريط فلاتر سريع ودعم الكاش الأوفلاين في الـ PWA.',
    summaryEn:
      'Launched a cohesive 36-portrait illustrated Mafia Noir avatar collection in lightweight WebP (30 free across 5 noir categories + 2 achievement-earned + 4 flagship Premium store portraits) with category filters and offline PWA caching.',
    highlights: [
      {
        kind: 'feature',
        ar: '30 صورة رمزية مجانية مرسومة بأسلوب Mafia Noir: 5 مجموعات متكاملة (أيقونات السجل، مفترسات الظل، الثروة والاستراتيجية، وجوه النوير، وآثار ورهانات) متاحة فورًا للاختيار.',
        en: '30 Free Illustrated Mafia Noir Portraits: 5 cohesive themes (Noir Icons, Predators, Wealth & Strategy, Underworld Personas, and Relics & Stakes) unlocked out of the box.',
      },
      {
        kind: 'feature',
        ar: '6 بورتريهات حصرية للخزنة (Vault): درع الأيرون مان وتاج العرّاب كمكافآت إنجاز، بالإضافة إلى 4 بورتريهات Premium مخصّصة (قناع الأوبسيديان، العرّاب المخملي، مهندس الهولوجرام، والإمبراطور القرمزي).',
        en: '6 Exclusive Vault Portraits: Ironman Shield & Commission Crown earned via achievements, plus 4 bespoke Premium store portraits (Obsidian Kingpin, Velvet Don, Hologram Architect & Crimson Emperor).',
      },
      {
        kind: 'improvement',
        ar: 'معرض فلاتر سريع وخفيف على الأداء: ضغط الصور بصيغة WebP (~21KB لكل صورة)، تصفية فورية حسب الفئة، معاينة حية، وتخزين أوفلاين عبر Service Worker v6 مع fallback تلقائي.',
        en: 'Fast Filtered Gallery & Offline Cache: Lightweight WebP compression (~21KB each), instant category filters, live preview, automatic fallback, and Service Worker v6 offline caching.',
      },
    ],
  },
  {
    version: 'v3.3.0',
    date: '2026-12-14',
    badgeAr: 'البروفايل والأمان',
    badgeEn: 'PROFILE & SECURITY',
    titleAr: 'تطوير ملف الزعيم الشامل، إغلاق ثغرات الأمان، 18 إنجازًا وتصاميم Premium فريدة',
    titleEn: 'Boss Profile Overhaul, Cloud Security Seal, 18 Achievements & Unique Premium Art',
    summaryAr:
      'إصلاح جذري لثغرات أمان ونزاهة الحسابات (عزل كامل عند تسجيل الخروج، حماية كلمة المرور، منع تزوير Premium عبر JSON، ورفع سقف الرتبة إلى R10)، مع تفكيك واجهة البروفايل، تصاميم SVG فريدة لكل صور Premium، إشعارات إنجاز حيّة، و18 إنجازًا بأشرطة تقدم وفلاتر لقاعة المشاهير.',
    summaryEn:
      'Complete Boss Profile security & UX overhaul: strict sign-out isolation, enforced current-password verification, server-authoritative Premium entitlements, R10 max rank tracking, unique handcrafted Premium SVG portraits, live Achievement Unlocked toasts, 18 achievements with progress bars, Hall of Fame filters, Forgot Password, and modular tabs.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إغلاق 7 ثغرات أمان ونزاهة بيانات: تصفير البروفايل المحلي تمامًا عند تسجيل الخروج لمنع تسرّب البيانات بين الحسابات، إلزام كلمة المرور الحالية عند التغيير، منع استيراد صلاحيات Premium من ملفات JSON، رفع سقف أعلى رتبة مسجلة من R8 إلى R10، دعم مزوّد Discord، وتحديث سياسة الخصوصية لـ Google Play.',
        en: '7 Security & Integrity Seals: Clean local profile reset on Sign Out (zero cross-account leakage), mandatory current password verification, server-authoritative Premium entitlements stripped from JSON imports, highestRank expanded to R10, native Discord provider persistence, and Google Play compliant privacy policy.',
      },
      {
        kind: 'feature',
        ar: '18 إنجازًا مع إشعارات فتح فورية وأشرطة تقدم: إضافة 6 إنجازات كبرى (سيد حرب الكارتيلات، محتكر المدينة، قطب Cartel Bulk، زرع عميل FBI/Interpol، قمة السمعة، وسيّد الظل R10/Legendary) مع إشعار فوري وصوت احتفالي وعرض المكافآت التجميلية لكل إنجاز.',
        en: '18 Achievements with Live Toasts & Progress Bars: Added 6 flagship achievements (Last Don Standing, City Monopolist, Cartel Bulk Magnate, Inside the Bureau, Underworld Apex, Shadow Sovereign R10/Legendary) with live popups, progress bars & cosmetic reward badges.',
      },
      {
        kind: 'improvement',
        ar: 'تصاميم SVG فريدة لكل بورتريهات Premium ومعاينة الألقاب: استبدال الأشكال المكررة برسوم مخصصة (Velvet Don، Hologram Architect، Crimson Emperor، Obsidian Kingpin)، شريط مستوى المسيرة XP، زر نسخ بطاقة الزعيم، وحفظ الاسم بزر Enter.',
        en: 'Unique Handcrafted Premium Portraits & Title Previews: Bespoke SVG art for all 4 Premium portraits, live preview for locked Titles with exact unlock requirements, Career XP progress bar, 1-click Copy Boss Card, and Enter-to-save Character Name.',
      },
      {
        kind: 'improvement',
        ar: 'فلاتر قاعة المشاهير، نسيت كلمة المرور، ومؤشر المزامنة: إضافة نسبة الفوز وإجمالي أيام اللعب وفلاتر Tycoon/Cartel War/Ironman، نموذج Forgot Password وتأكيد كلمة المرور الجديدة وإظهار/إخفاء الحقول وعدّاد تهدئة 30 يومًا، وتفكيك ProfileModal إلى 4 مكونات فرعية.',
        en: 'Hall of Fame Filters, Forgot Password & Modular UI: Added Win Rate %, Total Days Played, Tycoon/Cartel War/Ironman filters, Forgot Password reset flow, Confirm New Password + visibility toggle, 30-day rename cooldown indicator, and modular tab architecture.',
      },
    ],
  },
  {
    version: 'v3.2.0',
    date: '2026-12-13',
    badgeAr: 'توازن و QA',
    badgeEn: 'BALANCE & QA',
    titleAr: 'إعادة التوازن الاقتصادي العميق (Loan Shark 3.0) وإغلاق 30 ملاحظة QA شاملة',
    titleEn: 'Deep Economic Rebalance (Loan Shark 3.0), Late-Game Integrity & 30-Point QA Seal',
    summaryAr:
      'إغلاق كامل لثغرات تضخم التريليونات في الإقراض والأوفشور ومكافآت الولاء، إيقاظ ذكاء الكارتيلات في حروب السيطرة، وإصلاح جميع ملاحظات تقريرَي QA على Android والكمبيوتر (6 متوسطة + 24 منخفضة) مع تحديث شامل للكودكس والأكاديمية.',
    summaryEn:
      'Comprehensive late-game economic rebalance eliminating trillion-dollar lending/Offshore exploits and runaway loyalty bonuses, waking up Cartel War AI, and sealing all 30 exploratory QA findings across Android and Desktop (6 Medium + 24 Low), plus full Codex & Academy alignment.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'مكتب الإقراض المتوازن 3.0 وسقف الأوفشور: قفل فئات الإقراض بالرتبة (R1–R7) وسقف عقد $50M وسقف محفظة $150M بمدد 7–90 يومًا، استرداد Enforce من الأصل فقط (55%–85%) مع مخاطر قتلى وWP، ربط سداد Clean/Checking/Offshore بسقف غسيل الواجهة، وسقف فائدة الأوفشور الشهرية عند $500K.',
        en: 'Balanced Loan Shark Desk 3.0 & Offshore Cap: Rank-gated tiers (R1–R7), $50M max contract / $150M portfolio ceiling, 7–90d concave terms, principal-only Enforce recovery (55%–85%) with KIA & WP risk, Legal Front wash-cap enforcement on routed repayments, and a $500K/mo tiered Offshore yield cap.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح 6 مشاكل متوسطة حرجة: حفظ علامة Rewind نهائيًا لحماية Pure Ironman (BL-20)، منع البيع المزدوج العارض في Cargo Manifest (QA-04)، إبقاء حالة Ghost حتى أول اعتقال فعلي (QA-03)، منع السفر المتجاوز لنهاية الجولة (BL-24)، ضبط فائدة Endless عند الاستمرار (BL-06)، وFocus Trap لنافذة سداد الدين (BL-05).',
        en: '6 Medium QA Seals: Persisted Rewind tracking for Pure Ironman (BL-20), Cargo Manifest reflow double-tap guard (QA-04), Ghost cap preserved until actual arrest (QA-03), deadline-safe travel validation (BL-24), true Endless interest rate on continuation (BL-06), and Focus Trap for Debt Repayment (BL-05).',
      },
      {
        kind: 'fix',
        ar: 'دقة المحاسبة، الذكاء الاصطناعي، والخلود العسكري: توحيد عوامل تبريد Heat وحرارة Cartel Bulk ووجهات السداد ومبيعات التعادل في الدفتر، حماية All-Time Peak NW من التراجع، تسقيف مكافأة ولاء العصابة، إضافة تآكل علاقات الهيمنة وإلغاء الخلود العسكري ضد الـ FBI وLegendary.',
        en: 'Accounting, AI & Combat Realism: Accurate difficulty-scaled Heat cooling, Cartel Bulk heat, repayment account labels & break-even sales in Ledger, monotonic All-Time Peak NW, capped crew loyalty bonus, hegemony relation decay in Cartel War, and real attrition risk vs FBI/Hard/Legendary.',
      },
      {
        kind: 'improvement',
        ar: 'تلميع واجهة الموبايل، الكودكس والأكاديمية: فصل زر Rewind عن عداد الأيام (320px/360px)، حل قص سجل Full History في الوضع العرضي (Landscape)، تحديث الكودكس والأكاديمية بالكامل (إزالة توصيات CD/Bonds القديمة، عتبة 62% لـ Easy، تسمية Cartel Bulk، وإرشاد الهاتف).',
        en: 'Mobile UX, Codex & Academy Polish: Non-overlapping Rewind & Day HUD (320px/360px), scrollable Landscape Full History, and complete Codex & Academy updates (removed obsolete CD/Bond advice, accurate Easy 62% threshold, Cartel Bulk naming & mobile Ledger navigation).',
      },
    ],
  },
  {
    version: 'v3.1.0',
    date: '2026-12-12',
    badgeAr: 'حسابات سحابية',
    badgeEn: 'CLOUD AUTH',
    titleAr: 'المصادقة السحابية عبر Supabase وحجز @Username وحذف الحساب الآمن',
    titleEn: 'Supabase Cloud Auth, Hybrid Sign-In, @Username Vault & Safe Account Deletion',
    summaryAr:
      'ربط سحابي كامل عبر Supabase يدعم وضع Guest مع ترقية فورية، الدخول بـ Google وDiscord، إنشاء الحساب والدخول بـ @Username وكلمة مرور بدون بريد إلكتروني، فحص وحجز @Username مع خزنة Premium Vault، ونافذة تأكيد حذف الحساب بكتابة delete.',
    summaryEn:
      'Full Supabase cloud sync supporting zero-friction Guest mode with seamless upgrade, Google & Discord OAuth, @Username & Password auth without email, live @Username checker with Premium Vault tiers, and a typed "delete" confirmation modal for permanent account deletion.',
    highlights: [
      {
        kind: 'feature',
        ar: 'دخول سحابي هجين ومزامنة عبر الأجهزة: اربط أو سجل دخولك عبر Google أو Discord أو @Username وكلمة مرور (بدون بريد إلكتروني ولا SMTP) مع دمج غير مدمّر للإنجازات والسجل المهني وقاعة المشاهير.',
        en: 'Hybrid Cloud Auth & Cross-Device Sync: Link or sign in with Google, Discord, or @Username & Password (no email or SMTP required) with non-destructive merging of career stats, achievements, and Hall of Fame.',
      },
      {
        kind: 'feature',
        ar: 'فحص وحجز @Username مع خزنة Premium Vault: تحقق فوري من توفر المعرّفات غير الحساسة لحالة الأحرف (تهدئة 30 يومًا) وتمييز معرّفات Mythic وLegendary وRare المحجوزة.',
        en: 'Live @Username Checker & Premium Vault: Case-insensitive handle availability & claiming with a 30-day cooldown plus Mythic, Legendary, and Rare vault detection.',
      },
      {
        kind: 'feature',
        ar: 'حذف الحساب النهائي بتأكيد كتابة delete: نافذة تحذير مستقلة تشترط كتابة كلمة delete لتفعيل زر التأكيد قبل مسح الحساب والبيانات نهائيًا.',
        en: 'Safe Permanent Account Deletion: Dedicated warning dialog requiring typed "delete" confirmation before permanently erasing the account and data.',
      },
      {
        kind: 'improvement',
        ar: 'توضيح رسائل الحالة والأخطاء وتحديث تبويب الهوية: تسمية التبويب الرئيسي بوضوح (Identity / الهوية) وإظهار رسائل خطأ واضحة ومباشرة عند فشل الاتصال أو تسجيل الدخول.',
        en: 'Clearer status/error feedback & Identity tab naming: Renamed the primary profile tab to Identity and surfaced explicit error details for auth and handle checks.',
      },
    ],
  },
  {
    version: 'v3.0.0',
    date: '2026-12-12',
    badgeAr: 'القائمة والبروفايل',
    badgeEn: 'MENU & PROFILE',
    titleAr: 'القائمة الرئيسية (Main Menu) وبروفايل الزعيم الدائم (Boss Profile) — تأسيس PC وAndroid',
    titleEn: 'Main Menu & Persistent Boss Profile (v3.0.0) — PC & Android Foundation',
    summaryAr:
      'نقلة معمارية شاملة تفصل بين «الجولة» و«ملف الزعيم الدائم»: قائمة رئيسية احترافية بمتابعة فورية ومعالج إمبراطورية جديدة، ملف زعيم قابل للتخصيص بخانة Character Name وفحص @Username الفريد، 12 وسام إنجاز، قاعة مشاهير Top 10، ومعرض صور وألقاب جاهز للـ IAP والمزامنة السحابية.',
    summaryEn:
      'Foundational PC & Android architecture separating campaigns from a persistent Boss Profile: full Main Menu with 1-tap Continue Run & New Empire wizard, customizable Dealer/Drug Lord Character Name, unique @Username validator, 12 platform-ready Achievements, Top-10 Hall of Fame, Pure Ironman certification, and Premium Cosmetics catalog.',
    highlights: [
      {
        kind: 'feature',
        ar: 'القائمة الرئيسية الشاملة (Main Menu): عودة فورية لحملتك بضغطة واحدة (Continue Run / Enter)، معالج إنشاء إمبراطورية جديدة (النمط، الصعوبة، المدة، اسم الشخصية)، خزنة الحفظ، الأونلاين، وأكاديمية التدريب بوسم «موصى به»، مع خيار Auto-Resume وتوافق كامل مع ثيمي Classic وObsidian Neon.',
        en: 'Command Main Menu: One-tap Continue Run (Enter shortcut), inline New Empire wizard (Mode, Difficulty, Duration & Character Name), Save Vault, Online Syndicate, highlighted Command Academy, Auto-Resume toggle, and full Classic & Obsidian Neon styling.',
      },
      {
        kind: 'feature',
        ar: 'ملف الزعيم الدائم (Boss Profile) وخانة Character Name: خصّص اسمك كـ Dealer / Drug Lord بحرية ليظهر في القائمة والأونلاين وبطاقة نهاية الجولة، مع معرض صور (10 بورتريهات)، 10 ألقاب، و6 إطارات مقسّمة بين المجاني والمكتسب بالإنجاز والـ Premium الجاهز للمتجر.',
        en: 'Persistent Boss Profile & Character Name: Customize your Dealer/Drug Lord name freely across Menu, Multiplayer rooms & Run Summary, backed by 10 portraits, 10 titles, and 6 frames across Free, Achievement-Earned, and Store-Ready Premium tiers.',
      },
      {
        kind: 'feature',
        ar: 'السجل المهني، قاعة المشاهير، و12 وسام إنجاز: تتبّع أعلى ثروة وأعلى رتبة وخبرة المسيرة (Career XP) وأفضل 10 جولات نظيفة مع عزل تام لجولات Sandbox، وختم Pure Ironman Certified للجولات النظيفة بدون Rewind.',
        en: 'Lifetime Career, Hall of Fame & 12 Achievements: Track all-time peak Net Worth, highest Rank, Career XP levels, and Top-10 clean runs with strict Sandbox isolation and Pure Ironman Certification (zero Sandbox & zero Rewind).',
      },
      {
        kind: 'improvement',
        ar: 'جاهزية الحسابات وAndroid: وضع Guest فوري بلا جدار تسجيل، مدقّق المعرّف الفريد (@Username) المحمي من انتحال الأسماء، نسخ احتياطي محمول (.blprofile.json)، وزر حذف بيانات الحساب المحلي المطابق لسياسة Google Play.',
        en: 'Account & Android Store Readiness: Zero-wall Guest mode, reserved-name-protected @Username validator ready for Google/Email cloud linking, portable .blprofile backups, Android Back-to-Menu navigation, and Google Play compliant local data deletion.',
      },
    ],
  },
  {
    version: 'v2.8.0',
    date: '2026-12-12',
    badgeAr: 'تحديث 2.8.0',
    badgeEn: 'UPDATE 2.8.0',
    titleAr: 'ختم الجودة الشامل (QA Discovery Seal v2.8.0): إغلاق 15 عيبًا + توحيد الثيم وتجربة الاستخدام',
    titleEn: 'QA Discovery Titanium Seal (v2.8.0): All 15 Verified Defects Closed + UX & Theme Polish',
    summaryAr:
      'إصدار صيانة وتدقيق شامل بناءً على فحص ميداني متواصل لأكثر من 300 يوم لعب: إغلاق جميع العيوب الـ 15 في المداهمات وبورصة الكارتيل والمحاسبة والأكاديمية والـ Rewind والقانون والمراسيم، وتنظيف ازدواجية الثيم.',
    summaryEn:
      'Comprehensive quality seal closing all 15 defects identified in the 4-hour 300-day discovery audit across Raids, Cartel Bulk, Ledger Analytics & Journal reconciliation, Academy Rewind isolation, Council decrees, Law decay, and Desktop HUD.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إصلاحات اللعب والاقتصاد الحرجة (BL-01, BL-02, BL-08, BL-10, BL-15): إظهار خسارة الكاش القذر على زر الهروب التكتيكي، تفصيل الضمان + رسوم القافلة في Cartel Bulk، السماح ببيع المخزون الجديد فورًا في Post Sell Order، حفظ العقود الثابتة حتى انتهاء عدادها الفعلي، وعزل ذاكرة Rewind تمامًا عن الأكاديمية.',
        en: 'Core Economy & Rewind Fixes (BL-01, BL-02, BL-08, BL-10, BL-15): Disclosed Tactical Escape dirty-cash loss, itemized Bulk Escrow + Escort totals, enabled same-day cargo in Open Sell Orders, preserved Fixed Bulk Tenders through their advertised expiry, and isolated Rewind history from Academy practice.',
      },
      {
        kind: 'fix',
        ar: 'محاسبة 100% متطابقة في السجل الأسود (BL-04, BL-06, BL-09, BL-11, BL-12): إدراج تذاكر السفر في شلال المصروفات، فصل عوائد Auto Peak Dump عن Auto-Drip، إدخال مبيعات واستردادات Cartel Bulk في جسر اليوم لإزالة Drift الكاذب، تحديث توصية الـ CD المحذوف، وإغلاق هروب لوحة المفاتيح (Focus Trap) داخل السجل.',
        en: '100% Reconciled Forensic Ledger (BL-04, BL-06, BL-09, BL-11, BL-12): Included Travel Fares in Cash Outflows, separated Auto Peak Dump from Auto-Drip, bridged automated Cartel Bulk sales/refunds to eliminate false Drift, replaced stale CD advice, and added full WAI-ARIA focus trapping to LedgerModal.',
      },
      {
        kind: 'fix',
        ar: 'ضبط القواعد والواجهة (BL-03, BL-05, BL-07, BL-13, BL-14): منع تداخل عداد اليوم وشارة الصعوبة في شريط الكمبيوتر، توحيد مدة Customs Corridor على 5 أيام دقيقة، تحديث جدول مكتب الإقراض في الكوديكس، منع رشوة الشرطة من رفع الحرارة المنخفضة، وتثبيت تبريد Cold-Case على -6 WP/يوم.',
        en: 'Rules & HUD Accuracy (BL-03, BL-05, BL-07, BL-13, BL-14): Prevented desktop TopBar overlap, enforced exact 5-day Customs Corridor duration, synced Codex lending table to $1K–$5B / 1–365d / 1–250%, stopped accepted police bribes from raising <10% Heat, and fixed Cold-Case decay at -6 WP/day (-12 with Lawyer).',
      },
      {
        kind: 'improvement',
        ar: 'تحسينات UX وتوحيد الثيم: حماية الأكاديمية من الإغلاق عند ضغط Escape فوق النوافذ، دقة شارات حالة التقطير (متوقف بالحرارة / عند الاحتياطي)، إظهار الكمية على زر Hoard، وإزالة تعارض ملفات الثيم القديمة.',
        en: 'UX & Theme Cleanup: Escape now closes foreground modals without exiting Academy, Stash badges accurately reflect Heat-Paused & Reserve states, Hoard buttons display exact unit counts, and legacy duplicate ThemeProvider/themes.css imports were removed.',
      },
    ],
  },
  {
    version: 'v2.7.1',
    date: '2026-12-11',
    badgeAr: 'تحديث 2.7.1',
    badgeEn: 'UPDATE 2.7.1',
    titleAr: 'تهدئة وصقل ثيم النيون (Obsidian Crimson & Holo Blue): راحة للعين وأناقة قرمزية',
    titleEn: 'Refined Obsidian Neon (v2.7.1): Eye-Safe Crimson, Brick Red & Holographic Blue',
    summaryAr:
      'إزالة البهرجة المفرطة والوهج المؤذي للعين من ثيم النيون وإعادة ضبطه على توازن راقٍ يجمع خلفية أوبسيديان هادئة مع القرمزي والأحمر الطوبي والأحمر الدموي والأزرق الهولوجرامي وحدود أزرار نظيفة ومريحة للقراءة.',
    summaryEn:
      'Replaces the loud magenta glare with a calm, eye-safe Obsidian Neon palette pairing deep charcoal surfaces with Crimson, Brick Ember, Blood Red, and Holographic Blue—plus clean matte cards and crisp semantic neon-outline pill buttons.',
    highlights: [
      {
        kind: 'improvement',
        ar: 'راحة تامة للعين وإلغاء البهرجة: استبدال الخلفية البنفسجية المتحركة وخطوط المسح والوهج الأبيض الضبابي بخلفية أوبسيديان داكنة هادئة (#09090f) ونصوص واضحة تمامًا بدون تشويش.',
        en: 'Zero Eye-Strain Clarity: Removed animated magenta grids, CRT scanlines, and blurry multi-layer text shadows in favor of a calm #09090f obsidian canvas and razor-sharp off-white typography.',
      },
      {
        kind: 'feature',
        ar: 'حضور واضح للقرمزي والأحمر الطوبي والدموي + الأزرق الهولوجرامي: إعادة ضبط هوية النيون حول القرمزي (#e63946) والأحمر الطوبي الدافئ (#d9432b) والأحمر الدموي (#b91c2e) متوازنةً مع الأزرق الهولوجرامي (#29b6f6) والنعناعي والذهبي الهادئ.',
        en: 'Crimson, Brick Red, Blood Red & Holographic Blue Palette: Re-anchored Neon Mode around Crimson (#e63946), Brick Ember (#d9432b), Blood Red (#b91c2e), and Holographic Ice Blue (#29b6f6), balanced with Mint Teal and Muted Gold.',
      },
      {
        kind: 'improvement',
        ar: 'تصميم بطاقات وأزرار وأشرطة نظيف (Clean UI/UX): بطاقات داكنة مطفية بحدود 1px هادئة، أزرار بإطارات نيون رفيعة وهالة معتدلة حسب الوظيفة، شريط علوي بخط ليزر قرمزي←أزرق، وتنبيهات حمراء بخطوط تحذير مائلة أنيقة.',
        en: 'Refined Cards, Pills & Bars: Matte dark-slate cards with subtle 1px borders, clean semantic neon-outline pill buttons with restrained hover halos, a crimson-to-blue dual hairline header, and diagonal-striped critical alert bars.',
      },
    ],
  },
  {
    version: 'v2.7.0',
    date: '2026-12-11',
    badgeAr: 'تحديث 2.7.0',
    badgeEn: 'UPDATE 2.7.0',
    titleAr: 'الثورة البصرية لثيم النيون (Synthwave Neon Overhaul) بدون المساس بالثيم الكلاسيكي',
    titleEn: 'Radical Synthwave Neon Theme Overhaul (Dual-Theme PC & Mobile)',
    summaryAr:
      'إعادة بناء جذرية كاملة لثيم النيون بروح Synthwave الأصلية: هيمنة الأرجواني والماجنتا والقرمزي الدموي مع سيان رقمي للبيانات، زجاج داكن معتم، خطوط Orbitron/Rajdhani/Share Tech Mono، توهّج نيون حقيقي لكل الحدود والنصوص، وزوايا سيبرانية مقصوصة للنوافذ.',
    summaryEn:
      'Full thematic overhaul for Neon Mode scoped strictly to [data-theme="neon"] while preserving Classic Mafia Noir 100%: Magenta/Purple & Blood Crimson Synthwave palette, Cyber Cyan telemetry accents, animated grid + scanlines, universal dark glassmorphism, multi-layer text/border neon bloom, chamfered modals, and pulsing crimson circuit-node close buttons.',
    highlights: [
      {
        kind: 'feature',
        ar: 'إعادة توازن ألوان Synthwave الأصيلة: الأرجواني الكهربائي (#9d00ff) والماجنتا الساخنة (#ff00e5) والقرمزي الدموي (#ff003c) أصبحت قلب المشهد البصري، بينما يعمل السيان (#00f0ff) كلون تليميتري وبيانات حاد.',
        en: 'True Synthwave Color Rebalance: Electric Purple (#9d00ff), Hot Magenta (#ff00e5), and Blood Crimson (#ff003c) lead the visual identity, with Cyber Cyan (#00f0ff) reserved as a razor-sharp telemetry accent.',
      },
      {
        kind: 'feature',
        ar: 'تحويل شامل لكل عنصر + Glassmorphism وخطوط مستقبلية: شبكة Synthwave متحركة وخلفية #080012 مع مسح ضوئي خفيف، تحميل تلقائي لخطوط Orbitron وRajdhani وShare Tech Mono، وزجاج أرجواني معتم لكل البطاقات والجداول والأشرطة.',
        en: 'Full UI/UX Transformation & Glassmorphism: Animated #080012 Synthwave grid with subtle CRT scanlines, auto-loaded Orbitron / Rajdhani / Share Tech Mono typography, and translucent violet glass across every panel, table, dock, and modal.',
      },
      {
        kind: 'feature',
        ar: 'توهّج نيون حي لكل النصوص والحدود والأزرار + نوافذ سيبرانية مقصوصة: توهّج متعدد الطبقات للعناوين والأرقام، حدود مضيئة كأنابيب نيون، تبويبات بليزر سفلي وجانبي، نوافذ بزوايا مقصوصة (clip-path) وهالة خارجية، وزر إغلاق رقمي ينبض بالقرمزي عند التمرير.',
        en: 'True Neon Bloom & Cyberpunk Components: Multi-layered text/border glow tubes, idle/hover-bloom/click-flash button physics, laser-underlined active navigation tabs, chamfered polygon modals with unclipped halo glow, and pulsing crimson circuit-node close buttons.',
      },
      {
        kind: 'improvement',
        ar: 'مبدّل فوري (كلاسيك ↔ نيون) للكمبيوتر والهاتف مع حفظ تلقائي وعزل 100% للثيم الكلاسيكي.',
        en: 'One-tap Classic ↔ Neon switcher on Desktop & Mobile with automatic persistence and 100% isolation of Classic Mafia Noir.',
      },
    ],
  },
  {
    version: 'v2.6.1',
    date: '2026-12-10',
    badgeAr: 'تحديث 2.6.1',
    badgeEn: 'UPDATE 2.6.1',
    titleAr: 'آلة الزمن (Rewind -1 Day): العودة بالزمن يومًا كاملًا بضغطة واحدة',
    titleEn: 'Time Rewind (-1 Day): Step Back One Exact Day Instantly',
    summaryAr:
      'إضافة زر العودة بالزمن في الشريط العلوي (للهاتف وسطح المكتب مع اختصار Ctrl+Z) للرجوع يومًا كاملًا للوراء بكل تفاصيله من أسعار وكاش وبضاعة وحرارة وأحداث، كأن اليوم التالي لم يحدث أبدًا.',
    summaryEn:
      'Adds a 1-Day Time Rewind button in the Top Bar (desktop, mobile & Ctrl+Z) plus a crisis/Game-Over rescue pill that restores the exact prior day snapshot—cash, prices, cargo, heat, and world state—as if the next day never happened.',
    highlights: [
      {
        kind: 'feature',
        ar: 'عودة كاملة بالزمن يومًا بيوم (حتى 14 يومًا للخلف): يعمل مع +1 يوم، +7 أيام (يحفظ كل يوم على حدة)، السفر، والإنهاء التلقائي، مع حفظ آخر 5 أيام محليًا حتى بعد تحديث المتصفح.',
        en: 'Exact Day-by-Day Rewind (Up to 14 Days Deep): Automatically captures every day across +1 Day, +7 Days (individual day snapshots), Travel, and Auto-End, persisting the last 5 days across browser refreshes.',
      },
      {
        kind: 'feature',
        ar: 'إنقاذ فوري حتى أثناء المداهمة أو المحاكمة أو Game Over: يظهر شريط «العودة بالزمن ليوم X» أعلى الشاشة أثناء الأزمات في اللعب الفردي لإلغاء اليوم الكارثي بالكامل والعودة لما قبله.',
        en: 'Crisis & Game-Over Rescue Pill: Even if a new day hits you with a Raid, Federal Trial, or Game Over in solo mode, a top rescue pill lets you rewind straight back to the previous day cleanly.',
      },
      {
        kind: 'improvement',
        ar: 'عزل كامل عن الأونلاين والأكاديمية: يتعطّل الزر تلقائيًا في الغرف الجماعية ولا تتأثر ذاكرة التراجع بدخول فصول الأكاديمية، كما تُمسح تلقائيًا عند بدء جولة جديدة أو تحميل حفظ.',
        en: 'Clean Isolation: Disabled in Multiplayer, untouched when entering/exiting Academy chapters, and automatically reset on New Game or Load Save.',
      },
    ],
  },
  {
    version: 'v2.6.0',
    date: '2026-12-10',
    badgeAr: 'تحديث 2.6.0',
    badgeEn: 'UPDATE 2.6.0',
    titleAr: 'نظام الإشعارات الحديدي (Notifications 2.0): أولويات 4 ألوان وتوجيه مباشر للحدث',
    titleEn: 'Ironclad Notifications 2.0: 4-Color Priorities, Precision Div Deep-Links & Bulk Go-Dark Shield',
    summaryAr:
      'إعادة بناء مركز الإشعارات بنظام أولويات واضح (عادي • أصفر • برتقالي • أحمر منبثق)، وإصلاح جميع أزرار التوجيه لتنقلك وتُضيء العنصر الدقيق على الشاشة مباشرةً، مع توحيد قاطع حرارة المخازن وتجميد عدّاد عروض الكارتيل أثناء الاختفاء.',
    summaryEn:
      'Upgrades alerts into a strict 4-color priority hierarchy (Normal, Yellow, Orange, Red Popup), fixes every notification button with precision scroll-and-glow div targeting, unifies local/remote Stash Heat Stop presets, and pauses Bulk expiry during Go Dark.',
    highlights: [
      {
        kind: 'feature',
        ar: 'نظام أولويات لوني صارم (عادي / أصفر / برتقالي / أحمر): كل تنبيه أحمر يُطلق رسالة منبثقة (Popup) إجباريًا، مع شريط فلترة سريع للألوان داخل مركز الإشعارات العلوي.',
        en: 'Strict 4-Color Priority Ladder (Normal / Yellow / Orange / Red): Every Red alert enforces an immediate Popup Toast, paired with one-tap priority filters in the Notification Center.',
      },
      {
        kind: 'feature',
        ar: 'توجيه دقيق ومضيء إلى موقع الحدث نفسه (Precision Deep-Link): الضغط على أي إشعار ينقلك للتاب والتبويب الفرعي ويمرّر الشاشة تلقائيًا إلى البطاقة المقصودة مع توهّج ذهبي (مربع تصويت العصابة، بطاقة الجاسوس، مكتب الإقراض المتعثّر، أو صفقة الكارتيل).',
        en: 'Precision Div Scroll & Glow Deep-Links: Clicking any alert switches tab/sub-view, smoothly scrolls straight to the exact target card (Petition vote box, exposed Mole card, defaulted Loan Desk, or Bulk Order), and highlights it.',
      },
      {
        kind: 'fix',
        ar: 'إصلاح أزرار التوجيه المعطّلة وتغطية الأنظمة الجديدة: تصحيح توجيه الجواسيس إلى Agencies بدل Vault، ربط تبويب البنك بـ navIntent، وإضافة تنبيهات تعثّر الإقراض، الحجز البنكي، انتهاء عروض Cartel Bulk، والأحداث الحاسمة خلال تخطي +7 أيام.',
        en: 'Fixed Broken Notification Links & New System Coverage: Routed Mole alerts to Agencies instead of Vault, wired Bank navIntent, and added Loan Default, Bank Lien, Cartel Bulk Expiry, and recent +7d Ledger Event alerts.',
      },
      {
        kind: 'fix',
        ar: 'تجميد صلاحية عروض Cartel Bulk أثناء Go Dark وتوحيد قاطع حرارة المخازن (Off / 55% / 70% / 85%): تتمدد صلاحية عروضك يومًا إضافيًا لكل يوم اختفاء، وتُسجّل عودة البضاعة بالمدينة في الـ Ledger مع توحيد أزرار Heat Stop بين المخزن المحلي والمخازن البعيدة.',
        en: 'Cartel Bulk Go-Dark Expiry Freeze & Unified Heat Stop (Off / 55% / 70% / 85%): Active Cartel Bulk listings pause expiration while Laying Low, log city names on return, and remote/local Stash Heat Stop controls share identical thresholds.',
      },
    ],
  },
  {
    version: 'v2.5.0',
    date: '2026-12-10',
    badgeAr: 'تحديث 2.5.0',
    badgeEn: 'UPDATE 2.5.0',
    titleAr: 'مكتب الإقراض الإمبراطوري (Loan Shark Desk 2.0): تمويل حر، 4 وجهات سداد، وسقف حتى $5B',
    titleEn: 'Empire Loan Shark Desk 2.0: Multi-Account Funding, Custom Repayment Routing & $5B Scale',
    summaryAr:
      'تحرير مكتب الإقراض بالكامل من قيد الكاش القذر والحدود الصغيرة: أقرض من كامل سيولتك أو الأوفشور، اختر حساب عودة أموالك بنفسك (قذر / نظيف / جاري / أوفشور)، وتوسّع بعقود تصل إلى $5 مليار ولمدة حتى سنة كاملة.',
    summaryEn:
      'Removes the Dirty-Cash-only lock and tiny lending caps: fund from Local Liquidity or Offshore, pick your exact repayment destination (Dirty / Clean / Checking / Offshore), and scale loans up to $5B, 365 days, and 250% interest.',
    highlights: [
      {
        kind: 'feature',
        ar: 'اختيار وجهة استرداد الفلوس لكل عقد (Dirty / Clean / Checking / Offshore): قرّر بنفسك أين تنزل أموالك عند السداد أو التحصيل القسري مع عرض شفاف لرسوم التوجيه والشك المالي وصافي الربح قبل الإرسال.',
        en: 'Custom Repayment Routing (Dirty / Clean / Checking / Offshore): Choose which account receives each loan’s payout and collections, with live routing fee, suspicion, and Net Return previews.',
      },
      {
        kind: 'feature',
        ar: 'تمويل من كل السيولة المحلية أو خزنة الأوفشور: لم يعد الإقراض محصورًا على الكاش القذر فقط؛ يسحب التمويل تلقائيًا من (قذر ← نظيف ← جاري) أو مباشرةً من الأوفشور مع أزرار تعبئة سريعة (10% / 25% / 50% / MAX).',
        en: 'Multi-Source Funding (Local Liquidity & Offshore Vault): Eliminates the Dirty-Cash-only restriction—draw seamlessly across Dirty → Clean → Checking or fund mega-loans directly from Offshore with quick-fill chips.',
      },
      {
        kind: 'feature',
        ar: 'توسعة النطاق بالكامل للملايين والمليارات + فئة Mega-Cartel: رفع الحدود إلى $5M للتجار و$50M للسماسرة و$500M للعصابات وإضافة فئة «كارتيل إقليمي» حتى $5B (مع ملف FBI T3 عند مصادرة الضمان)، ومدد من 1 إلى 365 يومًا وفوائد حتى 250% وحتى 12 عقدًا نشطًا.',
        en: 'Empire-Scale Limits & Mega-Cartel Tier: Expanded caps to $5M (Merchant), $50M (Broker), $500M (Crew), and new Mega-Cartel tier up to $5B (T3 FBI Kompromat on Seize), terms 1–365d, rates up to 250%, and up to 12 concurrent contracts.',
      },
      {
        kind: 'fix',
        ar: 'حماية عقود الإقراض النشطة من الإفلاس الكاذب على Legendary وتحديث حفظ العقود الموسّعة والموسوعة (Codex).',
        en: 'Protected active lending contracts from false Legendary bankruptcy, expanded save hydration bounds, and updated Codex documentation.',
      },
    ],
  },
  {
    version: 'v2.4.2',
    date: '2026-12-10',
    badgeAr: 'تحديث 2.4.2',
    badgeEn: 'UPDATE 2.4.2',
    titleAr: 'توازن صنّاع السوق الأحياء (Living Market Makers) وإصلاح اقتصاد الحروب',
    titleEn: 'Living Market Makers & War Spoils Economy Rebalance',
    summaryAr:
      'الحفاظ على دور الدونات كصنّاع سوق حقيقيين مع إخضاعهم للمكسب والخسارة الطبيعية، وإنهاء التضخم الأُسّي لـ $100 مليار، وإغلاق ثغرة غرامة التراجع المفتوحة في حروب الكارتيلات.',
    summaryEn:
      'Preserves Commission Dons as active Market Makers while introducing real trading losses, DEA/customs setbacks, disruption upkeep burn, tapered growth ($250M cap), and balanced war spoils caps.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إغلاق ثغرة غرامة التراجع المفتوحة (Concede Cap): وضع سقف صريح لغرامة تراجع الدون في غارات المصانع ($75,000) لمنع قفزات الثروة الوهمية للمليارات، وإعادة توازن تدرّج غنائم الحرب ($75K تراجع ← $150K استسلام ← $250K الضربة القاضية للمقر).',
        en: 'Closed Uncapped Raid Concede Exploit: Added a hard $75,000 cap on facility-raid Concede payouts (eliminating multi-billion jumps) and rebalanced the war spoils hierarchy ($75K Concede < $150K Capitulation < $250K Final Stronghold Hit).',
      },
      {
        kind: 'fix',
        ar: 'إنهاء التضخم الأُسّي للدونات ($100B → $250M): إضافة منحنى تباطؤ تدريجي (Diminishing Returns) لثروة الدونات بعد $1M و$10M و$50M مع سقف واقعي $250M، ليبقوا منافسين أقوياء دون تحولهم لبنوك بمئات المليارات.',
        en: 'Eliminated $100B Exponential Rival Inflation: Replaced runaway compounding with smooth diminishing-returns tapering above $1M / $10M / $50M and a realistic $250M cartel ceiling.',
      },
      {
        kind: 'feature',
        ar: 'صنّاع سوق أحياء بمكسب وخسارة حقيقية: يحتفظ الدونات بدورهم في تحريك العرض والطلب والعطش، لكنهم يتكبدون الآن خسائر تجارية عند الإغراق في أسواق متشبعة، ومصادرات DEA/جمارك، ونزيف مصاريف تشغيل فعلي عند تعطيل قوافلهم أو تدمير مصانعهم.',
        en: 'Living Market Makers (Real Wins & Losses): Dons continue driving city supply, saturation, and thirst—while now taking real trading losses on oversaturated dumps, DEA/customs busts, and daily operating burn when disrupted or stripped of facilities.',
      },
      {
        kind: 'improvement',
        ar: 'تفعيل مسار إفلاس الدونات المحروقة وتحديث الموسوعة: الدون الذي يفقد كل مصانعه ينزف مصاريف تشغيل حقيقية يوميًا نحو الإفلاس بدل النمو السلبي الوهمي، مع تحديث شروحات Codex.',
        en: 'True Facility-Strip Bankruptcy & Codex Sync: Dons stripped of all active sites now bleed daily operating overhead smoothly toward bankruptcy instead of generating phantom passive income; Codex updated to match.',
      },
    ],
  },
  {
    version: 'v2.4.1',
    date: '2026-12-10',
    badgeAr: 'تحديث 2.4.1',
    badgeEn: 'UPDATE 2.4.1',
    titleAr: 'إصلاحات تدقيق QA الشامل للهاتف وسطح المكتب (v2.4.1)',
    titleEn: 'Desktop & Mobile Exploratory QA Polish Seal (v2.4.1)',
    summaryAr:
      'إغلاق جميع الملاحظات الـ 8 من اختبارات الجودة على أندرويد وسطح المكتب: حبس تركيز لوحة المفاتيح داخل النوافذ، مزامنة نص رئيس المجلس، توحيد مدة الجاسوس (18 يومًا)، دقة صافي الثروة السالب، ومنع تداخل الأكاديمية.',
    summaryEn:
      'Resolves all 8 findings across both Android and Desktop exploratory QA: modal keyboard focus trapping, synchronized Commission chair copy, 18-day mole preview parity, accurate negative Net Worth, and mobile Academy docking.',
    highlights: [
      {
        kind: 'fix',
        ar: 'إصلاح عرض صافي الثروة السالب في تقرير المستشار (BL-04): يعرض ملخص CFO & Strategy الآن القيمة الحقيقية (مثل -$1,000 في اليوم الأول) مطابقة تمامًا للعنوان دون تقريبها إلى $0.',
        en: 'Accurate Negative Net Worth in CFO Brief (BL-04): The Audit Ledger executive summary now displays true signed Net Worth (e.g., -$1,000 on Day 1) matching the modal header instead of clamping to $0.',
      },
      {
        kind: 'fix',
        ar: 'منع تغطية بطاقة الأكاديمية لشريط التبويبات السفلي على الهاتف (BL-02): تنتقل بطاقة التوجيه تلقائيًا لأعلى الشاشة عند الإشارة إلى تبويب سفلي (Assets / Map) في الوضع الطولي والعرضي.',
        en: 'Non-Overlapping Mobile Academy Coachmarks (BL-02): Academy cards automatically dock to the top of compact/landscape screens whenever highlighting bottom navigation tabs like Assets or Map.',
      },
      {
        kind: 'fix',
        ar: 'تطابق شروط أهلية نادية في تدريب Sovereign 2.0 (BL-03): تم تزويد العصابة المرشّحة بكامل الشروط الأربعة ($285K ثروة، 168 FP، مصنع نشط، 31 يوم صمود) لتطابق طلب الانضمام للمجلس.',
        en: 'Consistent Academy Level 5 Petition Eligibility (BL-03): Nadia’s training crew now genuinely meets all four Commission Don thresholds ($285K NW, 168 FP, 1 active site, 31d survival).',
      },
      {
        kind: 'fix',
        ar: 'إزالة تكرار خصم الولاء والـ RP في كبش الفداء (BL-01) وتعريب لقب -1,300 UP (BL-05): عُرض خصم «-20 ولاء • -35 RP» مرة واحدة فقط في Heat Ops، وعُرّبت رتبة -1,300 UP إلى «الأسطورة».',
        en: 'Scapegoat Copy & Arabic Tier Localization (BL-01 & BL-05): Removed duplicate -20 Loyalty / -35 RP text in Heat Ops and localized the -1,300 UP Infamous tile to Arabic («الأسطورة»).',
      },
      {
        kind: 'fix',
        ar: 'حبس تركيز لوحة المفاتيح داخل النوافذ المنبثقة (ModalShell): نقل التركيز تلقائيًا داخل النافذة فور فتحها ومنع هروب زر Tab إلى العناصر الخلفية خلف نافذة Updates وجميع النوافذ الأخرى.',
        en: 'Airtight Modal Keyboard Focus Trap (ModalShell): Automatically moves initial focus inside open dialogs and keeps Tab/Shift+Tab strictly inside Updates and all modal panels.',
      },
      {
        kind: 'fix',
        ar: 'تحديث نص رئيس المجلس وتوحيد مدة الجاسوس (18 يومًا): تحديث ملخص رئاسة مجلس العرّاب فور تنصيبك (عبر المختبر أو الحرب أو التدريب)، وتصحيح زر تجنيد الجاسوس ليعرض 18 يومًا مطابقةً للمحرك.',
        en: 'Council Chair Sync & 18-Day Mole Button Parity: Updates the Commission chair summary whenever you take office (Sandbox, Cartel War, or Academy) and binds the Mole button duration directly to 18d.',
      },
      {
        kind: 'improvement',
        ar: 'تحسين نافذة التحديثات والوضع العرضي للهاتف: إضافة رسالة واضحة عند خلو أي فلتر وتقليص ارتفاع الترويسة والتذييل في الوضع العرضي لإتاحة مساحة قراءة أوسع.',
        en: 'Updates Filter Empty State & Landscape Reading Space: Added an explicit empty-state view for filters with zero matches and compacted modal header/footer chrome on short landscape screens.',
      },
    ],
  },
  {
    version: 'v2.4.0',
    date: '2026-12-09',
    badgeAr: 'تحديث 2.4',
    badgeEn: 'UPDATE 2.4',
    titleAr: 'بورصة الكارتيل الموحّدة (Cartel Bulk 2.0): عروض البيع والشراء والتسعير الحر',
    titleEn: 'Unified Cartel Bulk 2.0: Sell & Buy Order Book with Open Dollar Pricing',
    summaryAr:
      'دمج بورصة الجملة وحاويات الكارتيل في دفتر أوامر واحد نظيف يفتح من Rank 3+، مع إمكانية طرح عروض شراء بضمان مسترد 100%، تسعير مفتوح بالدولار ($)، وإلغاء فوري من واجهة الصفقات.',
    summaryEn:
      'Unifies Local Wholesale and Cartel Bulk into a single Rank 3+ Order Book supporting both Sell Orders and Escrow-backed Buy Orders, open custom dollar ($) pricing, continuous AI demand elasticity, and instant Cancel controls.',
    highlights: [
      {
        kind: 'feature',
        ar: 'عروض الشراء المضمونة (Cartel Buy Orders): اطرح عرض شراء لأي سلعة (25+ وحدة) بالسعر الذي تحدده، فيُحجز الضمان (Escrow) ليبيع لك مورّدو الـ AI أو اللاعبون الأونلاين مباشرةً، ويُسترد الضمان 100% عند الإلغاء أو انتهاء المدة.',
        en: 'Escrow-Backed Buy Orders: Post a 25+ unit Buy Order for any commodity at your target dollar price so AI suppliers or online players can sell straight into your order — with 100% Escrow refund on Cancel or expiry.',
      },
      {
        kind: 'feature',
        ar: 'تسعير مفتوح بالدولار ($) بدل شرائح Undercut: أزيلت شرائح (-10%/0%/+10%) بالكامل لصالح خانة سعر حر بالدولار مع أزرار مساعدة بسعر السوق ومعاينة فورية لاحتمال تنفيذ الـ AI يوميًا (Fill %/d).',
        en: 'Open Custom Dollar ($) Pricing: Replaced rigid Undercut/Market/Premium tiers with a free dollar price input, market-anchor quick buttons, and a live daily AI Fill Chance (%) preview.',
      },
      {
        kind: 'feature',
        ar: 'إلغاء فوري آمن من واجهة الصفقات (Cancel): زر إلغاء مباشر على كل عرض بيع أو شراء — يعيد البضاعة للمخزن أو الشنطة في البيع، ويعيد 100% من الضمان المحجوز في الشراء.',
        en: 'Instant Order Cancellation: Cancel any active Sell or Buy order directly from the Order Book — returning cargo to Stash/Pocket for Sell orders and refunding 100% Escrow for Buy orders.',
      },
      {
        kind: 'improvement',
        ar: 'تنظيف واجهة السوق وحماية صافي الثروة والإفلاس: إزالة تبويب Local Wholesale المكرر، وحماية الصفقات والضمانات النشطة من الإفلاس الكاذب على Legendary، وتحديث الكوديكس والأكاديمية التفاعلية بالكامل.',
        en: 'Streamlined Market UI & Integrity Hardening: Removed duplicate Local Wholesale UI, protected active orders/escrow from false Legendary bankruptcy, prevented custom-price Net Worth inflation, and synced Codex & Academy.',
      },
    ],
  },
  {
    version: 'v2.3.0',
    date: '2026-12-09',
    badgeAr: 'تحديث 2.3',
    badgeEn: 'UPDATE 2.3',
    titleAr: 'شبكة الجواسيس الحية (Mole Network 2.0) وشفافية الضربة القاضية للمقر',
    titleEn: 'Living Mole Network 2.0 & Stronghold Strike Combat Telemetry',
    summaryAr:
      'تحويل الجواسيس المؤسسيين من حماية صامتة إلى نظام تجسس حي بأوامر ميدانية وعدّاد انكشاف، مع إظهار نسبة النجاح الحقيقية قبل تنفيذ الضربة القاضية للمقر وإضافة مركز التحديثات.',
    summaryEn:
      'Transforms institutional moles from passive buffs into living operatives with field favors and Internal Affairs exposure, adds live Win Odds previews before Final Stronghold Hits, and introduces the in-game Updates Changelog.',
    highlights: [
      {
        kind: 'feature',
        ar: 'هوية حية وعداد إنقاذات وانكشاف لكل جاسوس (18 يومًا): اسم رمزي ورتبة، عداد إنقاذات فعلية (Saves)، وشريط انكشاف للشؤون الداخلية (0%–100%) في لوحة قيادة أعلى تبويب القانون.',
        en: 'Living Mole Dossiers (18d): Each recruited mole receives a codename, institutional role, verified Intercept Saves counter, and an Internal Affairs Exposure meter (0%–100%) right at the top of Law Enforcement.',
      },
      {
        kind: 'feature',
        ar: 'إنقاذات صادقة رياضيًا 100%: كل مرة يمنع فيها جاسوسك مداهمة ليلية أو تفتيش جمارك أو يُضعف قضية في المحكمة، يظهر إشعار فوري في الـ Pager والـ Ledger ويزيد عداد إنقاذاته.',
        en: 'Mathematically Verified Intercepts: Whenever a mole blocks a nightly raid, clears a customs inspection, or weakens a trial case, an instant intercept report fires in the Pager & Ledger.',
      },
      {
        kind: 'feature',
        ar: 'أوامر ميدانية نشطة لكل جهة (Call in a Favor): تجميد دوريات الشرطة المحلية (يومين)، فتح بوابة الجمارك (-35% خطر لمدة 3 أيام)، إتلاف أدلة الـ FBI (-120 WP)، أو مسح حرارة المسارات (Route Heat) عالميًا.',
        en: 'Agency-Specific Active Favors: Freeze Local PD patrols (2d), open a DEA Customs Backdoor (-35% risk for 3d), shred FBI evidence (-120 WP), or scrub global Route Heat via Interpol.',
      },
      {
        kind: 'feature',
        ar: 'إدارة أزمة الانكشاف: عند ارتفاع الانكشاف إلى 75%+ يصلك تنبيه حرج، ويمكنك دفع تكلفة «تغطية الأثر (-42%)» أو «حرق القناة بأمان» قبل تدخل الشؤون الداخلية.',
        en: 'Exposure Crisis Management: At 75%+ Exposure a critical alert fires — pay to Cover Tracks (-42% Exposure) or Cut Loose safely before Internal Affairs burns your asset.',
      },
      {
        kind: 'improvement',
        ar: 'شفافية الضربة القاضية للمقر (Final Stronghold Hit): عرض شريط نسبة النجاح (Win Odds %) وقوتك النارية مقابل حراسة المقر قبل الهجوم، مع تسجيل نتيجة الفشل وبانر قتال حي في مجلس العرّاب.',
        en: 'Stronghold Strike Transparency: Displays exact Win Odds % and Player FP vs Guard FP before striking, logs failed strikes in the Ledger, and shows live combat outcome banners in the Council.',
      },
      {
        kind: 'improvement',
        ar: 'تحديث الموسوعة (Codex) والأكاديمية التفاعلية وزر Updates في القائمة: مزامنة الشروحات التفاعلية وإضافة نافذة سجل التحديثات داخل زر Menu.',
        en: 'Codex, Academy & Menu Updates Hub: Synchronized all Academy walkthroughs and Codex formulas, and added this dedicated Updates changelog inside the Menu drawer.',
      },
    ],
  },
  {
    version: 'v2.2.0',
    date: '2026-12-08',
    badgeAr: 'تحديث السوق',
    badgeEn: 'MARKET 2.2',
    titleAr: 'ربط أوامر المخزن الذكية (Smart Orders) بسعر السوق الفعلي وتبسيط واجهة السوق',
    titleEn: 'Market-Price-Driven Stash 2.0 Smart Orders & Streamlined Market UI',
    summaryAr:
      'ربط أوامر التقطير وتفريغ الذروة التلقائي بسعر السوق الحي مباشرةً مع تسعير يومي متذبذب للمخازن البعيدة وإزالة القوائم المتداخلة.',
    summaryEn:
      'Binds Auto-Drip and Auto Peak Dump triggers directly to live Street Market prices, adds daily fluctuating quotes for remote stashes, and declutters the Market interface.',
    highlights: [
      {
        kind: 'feature',
        ar: 'تفعيل الأوامر على سعر السوق الحي: أوامر Drip Min Price وAuto Peak Dump تقارن مباشرةً بسعر السوق الفعلي (1:1 مع بورصة الشارع) مع عرض سعر السوق بجانب صافي القبض المتوقع.',
        en: 'Live Market Price Triggers: Drip Min Price and Auto Peak Dump trigger directly off live Street Market prices, displaying both Market trigger price and Net Payout.',
      },
      {
        kind: 'improvement',
        ar: 'أسعار يومية متذبذبة للمخازن البعيدة وأزرار تعبئة ذكية: المخازن في المدن البعيدة تتفاعل مع تقلبات السوق اليومية، وأزرار التعبئة السريعة تعتمد على سعر السوق (+15% / +35% / ×2).',
        en: 'Daily Remote Stash Quotes & Smart Presets: Remote city stashes now fluctuate daily with market conditions, and quick-fill buttons anchor to Market Price.',
      },
      {
        kind: 'improvement',
        ar: 'تبسيط واجهة السوق والمخزن: إزالة قائمة سياسة الكارتيل من شاشة المخزن لمنع التداخل والتركيز على العرض والعطش والأوامر الذكية.',
        en: 'Cleaner Stash Workspace: Removed the overlapping Cartel Policy panel from Market/Stash so players control pricing directly through Smart Orders.',
      },
    ],
  },
  {
    version: 'v2.1.0',
    date: '2026-12-06',
    badgeAr: 'توسعة 2.1',
    badgeEn: 'EXPANSION',
    titleAr: 'حروب الكارتيلات، مجلس العرّاب 2.0، ومحرك الأمان ثلاثي الأعمدة',
    titleEn: 'Cartel Warfare, Godfather Council 2.0 & 3-Pillar Security Engine',
    summaryAr:
      'إطلاق نمط حروب الكارتيلات (Last Don Standing)، ومراسيم العرّاب الموسعة، وفصل الحرارة الميدانية عن سمعة العالم السفلي والمطلوبية المؤسسية.',
    summaryEn:
      'Introduced Cartel War elimination mode, expanded Godfather decrees & legitimacy coups, and separated Tactical Heat, Underworld Standing, and Wanted Stars.',
    highlights: [
      {
        kind: 'feature',
        ar: 'حروب الكارتيلات (Cartel War Mode): غارات Smash & Grab وLoot & Burn (مع بونص RPG-7)، وحصانة 14 يومًا للعصابات الصاعدة، و3 مسارات لتصفية العائلات المنافسة.',
        en: 'Cartel War Mode: Smash & Grab and Loot & Burn facility raids (with RPG-7 demolition bonus), 14-day newcomer grace, and 3 Don elimination paths.',
      },
      {
        kind: 'feature',
        ar: 'مجلس العرّاب 2.0 والشرعية: 6 مراسيم استراتيجية، رعاية العصابات الصاعدة، وتصويت الأغلبية الصارمة (>50%) مع خطر الانقلاب عند هبوط الشرعية.',
        en: 'Godfather Council 2.0: 6 strategic decrees, Rising Crew patronage, strict majority (>50%) admissions, and snap Coup elections if Legitimacy collapses.',
      },
      {
        kind: 'improvement',
        ar: 'إلغاء أرضيات الحرارة الدائمة (0% Heat Floor): الحرارة تبرد حتى 0% بالكامل عند الهدوء، مع فصل سمعة المافيا (−1,500 إلى +1,500 UP) عن نجوم المطلوبية (0★–5★).',
        en: 'Zero Permanent Heat Floors: Heat cools cleanly all the way to 0%, decoupled from symmetric Underworld Standing (−1,500..+1,500 UP) and Wanted Stars (0★–5★).',
      },
    ],
  },
  {
    version: 'v2.0.0',
    date: '2026-12-01',
    badgeAr: 'الإطلاق الكبير',
    badgeEn: 'MAJOR RELEASE',
    titleAr: 'الاقتصاد الشامل 3.0، اللعب الجماعي أونلاين، والأكاديمية التفاعلية',
    titleEn: 'Grand Economy 3.0, Authoritative Multiplayer & Command Academy',
    summaryAr:
      'بناء العالم الكامل عبر 24 مدينة و20 سلعة، ومصانع ثلاثية الفيزياء، ونظام البنوك والأوفشور، وغرف أونلاين متزامنة مع PostgreSQL.',
    summaryEn:
      'Full world simulation across 24 cities and 20 commodities, 3-physics production facilities, Banking & Offshore overhaul, and real-time Multiplayer rooms.',
    highlights: [
      {
        kind: 'feature',
        ar: '24 مدينة و20 سلعة وعرض مادي مرتبط بالمصانع: إمداد عالمي يجمع بين 25% ورش مستقلة و75% مصانع فعلية للعائلات واللاعب.',
        en: '24 Cities, 20 Commodities & Asset-Backed Supply: Global stock blends a 25% artisanal floor with 75% real facilities owned by Dons and players.',
      },
      {
        kind: 'feature',
        ar: 'أونلاين متعدد اللاعبين (Socket.IO + Neon PostgreSQL): غرف محمية بكلمة مرور، مزامنة أدوار WeGo، تجارة جملة P2P، ومختبر Sandbox.',
        en: 'Authoritative Online Multiplayer: Password-protected rooms, synchronized WeGo turns, P2P Wholesale trading, and 3-Pillar Sandbox Lab.',
      },
      {
        kind: 'feature',
        ar: 'الأكاديمية التفاعلية (5 فصول / 40 مهمة) والموسوعة الشاملة (16 فصلاً): تدريب عملي خطوة بخطوة ومرجع كامل باللغتين العربية والإنجليزية.',
        en: '5-Chapter Interactive Academy (40 Steps) & 16-Chapter Codex: Step-by-step guided missions and bilingual reference tables.',
      },
    ],
  },
];

export const LATEST_GAME_UPDATE: GameUpdateRelease = GAME_UPDATES[0];
