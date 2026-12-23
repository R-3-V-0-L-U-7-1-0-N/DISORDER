export type LegalTabId = 'about' | 'privacy' | 'terms' | 'disclaimer';

export interface LegalSection {
  id: string;
  headingAr: string;
  headingEn: string;
  paragraphsAr: string[];
  paragraphsEn: string[];
  bulletsAr?: string[];
  bulletsEn?: string[];
}

export interface LegalDocument {
  id: LegalTabId;
  tabLabelAr: string;
  tabLabelEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  publicPath: string;
  sections: LegalSection[];
}

export const LEGAL_META = {
  appName: 'DISORDER',
  appFullTitleAr: 'DISORDER — محاكاة الاقتصاد السفلي وإمبراطوريات الكارتيل',
  appFullTitleEn: 'DISORDER — Underworld Economy & Syndicate Strategy Simulator',
  studioName: 'Revolution Games',
  contactEmail: 'disorder.admin@gmail.com',
  websiteUrl: 'https://disorder-game.vercel.app',
  privacyUrl: 'https://disorder-game.vercel.app/privacy.html',
  termsUrl: 'https://disorder-game.vercel.app/terms.html',
  aboutUrl: 'https://disorder-game.vercel.app/about.html',
  deleteAccountUrl: 'https://disorder-game.vercel.app/delete-account.html',
  effectiveDate: '2026-12-23',
  copyrightYear: '2026',
  governingLawAr: 'جمهورية مصر العربية',
  governingLawEn: 'Arab Republic of Egypt',
  ageRating: '18+',
} as const;

export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [
  {
    id: 'about',
    tabLabelAr: 'عن اللعبة',
    tabLabelEn: 'About',
    titleAr: 'عن DISORDER واستوديو Revolution Games',
    titleEn: 'About DISORDER & Revolution Games',
    subtitleAr: 'محاكاة استراتيجية مستقلة بتكافؤ شامل بين اللاعب والذكاء الاصطناعي — على الويب وAndroid',
    subtitleEn: 'Independent Grand-Symmetry strategy simulation built for Web, PWA & Android',
    publicPath: '/about.html',
    sections: [
      {
        id: 'about-game',
        headingAr: '1. ما هي لعبة DISORDER؟',
        headingEn: '1. What Is DISORDER?',
        paragraphsAr: [
          'DISORDER هي لعبة محاكاة واستراتيجية اقتصادية وجيوسياسية سوداء من تطوير استوديو Revolution Games المستقل. تضعك اللعبة في قيادة إمبراطورية افتراضية تمتد عبر 24 مدينة عالمية و20 سلعة ديناميكية و7 محاور قيادة مترابطة (السوق، أطلس السفر، المصانع، البنك، العصابة، المافيا، والقانون).',
          'تُبنى DISORDER على مبدأ «التكافؤ الشامل (Grand Symmetry)» حيث يخضع اللاعب والدونات المنافسون لقواعد اقتصادية ومعلوماتية متكافئة، مع واجهة ثنائية اللغة بالكامل (العربية RTL والإنجليزية LTR) و3 ثيمات فاخرة.',
        ],
        paragraphsEn: [
          'DISORDER is an independent dark-economy and syndicate strategy simulator developed by Revolution Games. Command a fictional underground network spanning 24 global cities, 20 dynamic commodities, and 7 interconnected command pillars (Market, Travel Atlas, Production Assets, Bank, Gang, Mafia, and Law Enforcement).',
          'Built around our Grand Symmetry design philosophy, both the player and AI rivals operate under unified economic, logistical, and Fog-of-War rules — paired with a fully bilingual Arabic (RTL) / English (LTR) Luxury Noir interface and 3 switchable visual themes.',
        ],
      },
      {
        id: 'about-charter',
        headingAr: '2. ميثاق اللعب العادل والشفافية (Zero Pay-to-Win)',
        headingEn: '2. Fair-Play Charter (Strictly Zero Pay-to-Win)',
        paragraphsAr: [
          'نلتزم في Revolution Games بأن تظل المهارة الاستراتيجية هي المعيار الوحيد للتفوّق في DISORDER:',
        ],
        paragraphsEn: [
          'Revolution Games is committed to keeping strategic skill the sole determinant of success in DISORDER:',
        ],
        bulletsAr: [
          'صفر Pay-to-Win: جميع المشتريات الاختيارية داخل اللعبة تجميلية (خلفيات، صور، إطارات، ألقاب، خطوط أسماء، شارات) أو أدوات راحة وجودة حياة، ولا تمنح أي أفضلية قتالية أو سوقية غير عادلة.',
          'إعلانات متوازنة لدعم التشغيل المجاني: قد تتضمن النسخة المجانية إعلانات عبر شبكات إعلانية معتمدة لتغطية تكاليف السيرفرات والتطوير المستمر.',
          'حفظ محلي أولًا مع مزامنة سحابية اختيارية: يمكنك اللعب فورًا كضيف (Guest) بدون إنشاء حساب، أو ربط حسابك سحابيًا وقتما تشاء.',
        ],
        bulletsEn: [
          'Strictly Zero Pay-to-Win: Optional in-app purchases are limited to cosmetic prestige items (Banners, Portraits, Frames, Titles, Name Styles, Badges) and quality-of-life convenience tools — never unfair combat or competitive stat boosts.',
          'Ad-Supported Free Access: Free tiers may include advertisements served by certified ad partners to fund server hosting and ongoing updates.',
          'Local-First & Cloud-Optional: Play immediately as a Guest with instant local saves, or optionally link a Cloud Account anytime.',
        ],
      },
      {
        id: 'about-contact',
        headingAr: '3. التواصل والدعم الفني والقنوات الرسمية',
        headingEn: '3. Support, Contact & Official Channels',
        paragraphsAr: [
          `للدعم الفني، الإبلاغ عن الأعطال، طلبات الخصوصية أو حذف البيانات، أو الاستفسارات التجارية، تواصل معنا مباشرة عبر البريد الرسمي: ${LEGAL_META.contactEmail}.`,
          'القنوات المجتمعية الرسمية (سيرفر Discord ومنصات التواصل لاستوديو Revolution Games): قريبًا — قيد التجهيز وسيتم إضافتها هنا فور إطلاقها رسميًا.',
        ],
        paragraphsEn: [
          `For player support, bug reports, privacy/data deletion inquiries, or business correspondence, contact us directly at: ${LEGAL_META.contactEmail}.`,
          'Official Revolution Games community channels (Discord server & social pages): Coming Soon — currently in preparation and will be listed here once live.',
        ],
        bulletsAr: [
          `المطوّر / الاستوديو: ${LEGAL_META.studioName}`,
          `البريد الرسمي للدعم والخصوصية: ${LEGAL_META.contactEmail}`,
          `الموقع الرسمي: ${LEGAL_META.websiteUrl}`,
          'المنصات: Web / PWA (متاح الآن) • Android عبر Google Play (قريبًا)',
        ],
        bulletsEn: [
          `Developer / Studio: ${LEGAL_META.studioName}`,
          `Official Support & Privacy Email: ${LEGAL_META.contactEmail}`,
          `Official Website: ${LEGAL_META.websiteUrl}`,
          'Platforms: Web / PWA (Live) • Android on Google Play (Coming Soon)',
        ],
      },
    ],
  },
  {
    id: 'privacy',
    tabLabelAr: 'الخصوصية',
    tabLabelEn: 'Privacy',
    titleAr: 'سياسة الخصوصية وحماية البيانات (Privacy Policy)',
    titleEn: 'Privacy Policy & Data Safety',
    subtitleAr: `سارية اعتبارًا من ${LEGAL_META.effectiveDate} • متوافقة مع متطلبات الويب وGoogle Play وOAuth والإعلانات`,
    subtitleEn: `Effective ${LEGAL_META.effectiveDate} • Aligned with Web, Google Play Data Safety, OAuth & Ad Networks`,
    publicPath: '/privacy.html',
    sections: [
      {
        id: 'priv-intro',
        headingAr: '1. مقدمة ونطاق السياسة',
        headingEn: '1. Introduction & Scope',
        paragraphsAr: [
          `تحترم Revolution Games خصوصيتك وتلتزم بحماية بياناتك الشخصية عند استخدامك لعبة DISORDER عبر الويب (${LEGAL_META.websiteUrl}) أو تطبيق PWA أو نسخة Android. توضح هذه السياسة بدقة البيانات التي نجمعها، وكيف نستخدمها، والأطراف الثالثة الموثوقة المشاركة في التشغيل، وحقوقك الكاملة في التحكم ببياناتك وحذفها.`,
        ],
        paragraphsEn: [
          `Revolution Games respects your privacy and is committed to protecting your personal data when you play DISORDER on the Web (${LEGAL_META.websiteUrl}), PWA, or Android. This Privacy Policy explains exactly what data is processed, why it is used, which trusted third-party services operate behind the scenes, and how you can access or permanently delete your data.`,
        ],
      },
      {
        id: 'priv-data-collected',
        headingAr: '2. البيانات التي نجمعها أو نخزّنها',
        headingEn: '2. Information We Collect & Store',
        paragraphsAr: [
          'نجمع الحد الأدنى اللازم فقط لتشغيل اللعبة ومزامنة تقدمك وعرض الإعلانات ومعالجة المشتريات:',
        ],
        paragraphsEn: [
          'We collect only the minimum data required to run the game, sync optional cloud profiles, serve advertisements, and verify optional purchases:',
        ],
        bulletsAr: [
          'بيانات الحفظ المحلي (على جهازك فقط): الجولات المحفوظة، الإعدادات، اللغة، الثيم، وملف الضيف تُحفظ محليًا في متصفحك/جهازك (localStorage) أو عبر ملفات التصدير (.blsave / .blprofile.json) ولا تُرسل لخوادمنا ما لم تختر المزامنة السحابية.',
          'بيانات الحساب السحابي الاختياري (Supabase): عند اختيار ربط حسابك عبر Google أو Discord أو (@Username وكلمة مرور)، نخزّن معرّف الحساب الداخلي، اسم الشخصية، المعرّف الفريد (@Username)، بريد الاسترداد الإلكتروني (اختياري أو عبر مزود OAuth)، الإنجازات، إحصائيات المسيرة، الإكسسوارات المفعّلة، وقاعة المشاهير.',
          'بيانات اللعب الجماعي (Online Multiplayer): عند الانضمام لغرفة أونلاين، يعالج خادم اللعبة (Render + Neon PostgreSQL) اسم العرض، حالة الجولة داخل الغرفة، رسائل الدردشة داخل الغرفة، ورمز جلسة مشفّر (SHA-256 authToken) لإعادة الاتصال ومنع الغش.',
          'بيانات الإعلانات والأجهزة: عند تفعيل الإعلانات (مثل Google AdMob أو شبكات الإعلان المعتمدة)، قد تجمع الشبكة الإعلانية معرّف الإعلان للجهاز (Advertising ID / AdID)، عنوان IP التقريبي لتحديد المنطقة، نوع الجهاز ونظام التشغيل، وبيانات التفاعل مع الإعلان لمنع الاحتيال وتحديد وتيرة العرض.',
          'بيانات المشتريات داخل التطبيق (IAP): تتم معالجة المدفوعات بالكامل عبر Google Play Billing أو مزودي الدفع المعتمدين. نحن لا نجمع ولا نطّلع ولا نخزّن أرقام بطاقات الائتمان أو بياناتك البنكية أبدًا؛ بل نستلم فقط إيصال التحقق من الصلاحية لفتح العناصر المشتراة على حسابك.',
        ],
        bulletsEn: [
          'Local Save Data (On-Device Only): Campaign saves, settings, language, theme, and Guest profile data remain stored locally on your device (localStorage) or exported .blsave / .blprofile.json files unless you opt into Cloud Sync.',
          'Optional Cloud Account Data (Supabase): If you link an account via Google OAuth, Discord OAuth, or @Username & Password, we store your internal user ID, display character name, unique @Username, optional recovery/OAuth email, career stats, unlocked achievements, equipped cosmetics, and Hall of Fame records.',
          'Online Multiplayer Data: When joining an online room, our multiplayer server (Render + Neon PostgreSQL) temporarily processes your display name, room gameplay state, in-room chat messages, and a rotating SHA-256 session authToken for reconnection and anti-cheat validation.',
          'Advertising & Device Identifiers: Where ads are active (such as Google AdMob or certified ad networks), ad partners may collect your device Advertising ID (AdID), coarse IP-based region, device/OS diagnostics, and ad interaction events for frequency capping, attribution, and ad-fraud prevention.',
          'In-App Purchase (IAP) Receipts: Payments for cosmetic items or premium features are processed exclusively by Google Play Billing or authorized store processors. Revolution Games never collects, sees, or stores your credit card or banking credentials — we only store verified entitlement tokens to unlock your purchases.',
        ],
      },
      {
        id: 'priv-ads-consent',
        headingAr: '3. الإعلانات وخيارات التحكم بالخصوصية',
        headingEn: '3. Advertising, Consent & Opt-Out Controls',
        paragraphsAr: [
          'تدعم DISORDER الإعلانات (بما في ذلك إعلانات البانر، الإعلانات البينية، والإعلانات الاختيارية بمكافآت) لإبقاء اللعبة متاحة مجانًا. يلتزم شركاء الإعلان لدينا (مثل Google AdMob) بسياسات الخصوصية الدولية بما في ذلك اللائحة الأوروبية (GDPR) وقانون كاليفورنيا (CCPA).',
        ],
        paragraphsEn: [
          'DISORDER may display advertisements (banner, interstitial, and optional rewarded ads) to support free-to-play access. Our advertising partners (such as Google AdMob) operate under international privacy frameworks including GDPR and CCPA.',
        ],
        bulletsAr: [
          'في المناطق التي تتطلب موافقة مسبقة (مثل المنطقة الاقتصادية الأوروبية والمملكة المتحدة)، يُعرض لك خيار الموافقة لاختيار الإعلانات المخصصة أو غير المخصصة.',
          'يمكنك دائمًا إعادة تعيين معرّف الإعلانات أو إيقاف تخصيص الإعلانات من إعدادات جهاز Android (Settings → Google → Ads) أو من إعدادات المتصفح.',
          'نحن لا نبيع بياناتك الشخصية لأطراف ثالثة بأي شكل تجاري مباشر.',
        ],
        bulletsEn: [
          'Where required by law (e.g., EEA/UK), you are presented with a consent choice between personalized and non-personalized ads.',
          'You can reset or opt out of personalized advertising anytime via your Android device settings (Settings → Google → Ads) or browser privacy settings.',
          'Revolution Games does not sell your personal information to data brokers.',
        ],
      },
      {
        id: 'priv-third-parties',
        headingAr: '4. مزودو الخدمة الموثوقون (Third-Party Processors)',
        headingEn: '4. Trusted Third-Party Service Providers',
        paragraphsAr: [
          'نعتمد على بنية تحتية سحابية موثوقة ومشفّرة لتشغيل اللعبة بأمان:',
        ],
        paragraphsEn: [
          'DISORDER relies on encrypted, industry-standard infrastructure providers to operate reliably:',
        ],
        bulletsAr: [
          'Vercel: استضافة واجهة الويب وملفات PWA مع سياسة أمان صارمة (HTTPS & CSP).',
          'Supabase: مصادقة الحسابات (Google / Discord / @Username) وتخزين الملف الشخصي السحابي بقواعد أمان Row-Level Security.',
          'Render وNeon PostgreSQL: استضافة خادم الأونلاين وحفظ الغرف النشطة مؤقتًا بمهلة حذف تلقائية (24h TTL).',
          'Google Play Services / Google AdMob (على Android): معالجة مشتريات المظاهر التجميلية وعرض الإعلانات ومكافحة الاحتيال.',
        ],
        bulletsEn: [
          'Vercel: Web & PWA frontend hosting with enforced HTTPS and strict Content Security Policy (CSP).',
          'Supabase: Optional account authentication (Google / Discord / @Username) and cloud profile storage protected by PostgreSQL Row-Level Security (RLS).',
          'Render & Neon PostgreSQL: Authoritative online multiplayer rooms with automatic 24-hour TTL expiration.',
          'Google Play Services / Google AdMob (on Android): Cosmetic in-app billing, entitlement verification, and ad delivery.',
        ],
      },
      {
        id: 'priv-retention-deletion',
        headingAr: '5. الاحتفاظ بالبيانات وحذف الحساب نهائيًا',
        headingEn: '5. Data Retention & Permanent Account Deletion',
        paragraphsAr: [
          'نحتفظ ببيانات حسابك السحابي فقط طالما ظل حسابك نشطًا. تُحذف غرف الأونلاين غير النشطة تلقائيًا بعد 24 ساعة. لديك الحق الكامل في حذف حسابك وبياناتك نهائيًا في أي وقت:',
        ],
        paragraphsEn: [
          'We retain your cloud profile only while your account remains active. Inactive online multiplayer rooms are automatically purged after 24 hours. You have the unconditional right to permanently delete your account and data at any time:',
        ],
        bulletsAr: [
          'الحذف الفوري داخل اللعبة: افتح «ملف الزعيم (Profile) ← تبويب الحساب (Account) ← حذف الحساب والبيانات نهائيًا» وأكّد الحذف لمسح ملفك المحلي والسحابي وتحرير @Username فورًا.',
          `صفحة طلب الحذف عبر الويب (لـ Google Play): ${LEGAL_META.deleteAccountUrl}`,
          `الحذف عبر البريد الإلكتروني: أرسل طلبًا من بريدك المرتبط أو بمعرّف ملفك إلى ${LEGAL_META.contactEmail} وسننفّذ الحذف الكامل خلال 7 أيام عمل بحد أقصى (مع الاحتفاظ فقط بسجلات الفوترة القانونية إن وجدت بموجب القانون).`,
        ],
        bulletsEn: [
          'Instant In-App Deletion: Open Boss Profile → Account Tab → "Permanently Delete Account" to immediately erase your local & cloud profile and release your @Username.',
          `Web Deletion Guide (Google Play Compliant): ${LEGAL_META.deleteAccountUrl}`,
          `Email Deletion Request: Email ${LEGAL_META.contactEmail} with your @Username or Profile ID and we will complete permanent erasure within 7 business days (retaining only mandatory financial transaction logs where required by tax/store law).`,
        ],
      },
      {
        id: 'priv-children-security',
        headingAr: '6. خصوصية القُصّر (18+) وأمن المعلومات',
        headingEn: '6. Age Restriction (18+) & Data Security',
        paragraphsAr: [
          `لعبة DISORDER موجّهة للبالغين (+18) فقط نظرًا لطابعها الخيالي الذي يتناول الجريمة المنظمة واقتصاد السوق السوداء. نحن لا نجمع عن علم أي بيانات شخصية من أشخاص دون سن 18 عامًا. إذا علمت بأن قاصرًا قدّم بيانات لنا، يُرجى مراسلتنا فورًا على ${LEGAL_META.contactEmail} لحذفها دون تأخير.`,
          'نطبّق إجراءات أمنية تقنية وتنظيمية تشمل التشفير عبر HTTPS/TLS، عزل قواعد البيانات بصلاحيات RLS، وعدم تخزين كلمات المرور كنص واضح.',
        ],
        paragraphsEn: [
          `DISORDER is intended strictly for mature audiences (18+) due to fictional themes involving organized crime and illicit market economics. We do not knowingly collect personal data from anyone under 18. If you believe a minor has provided personal data, please contact ${LEGAL_META.contactEmail} for immediate removal.`,
          'We apply technical safeguards including HTTPS/TLS encryption in transit, PostgreSQL Row-Level Security, hashed authentication tokens, and strict password hashing via Supabase Auth.',
        ],
      },
    ],
  },
  {
    id: 'terms',
    tabLabelAr: 'الشروط',
    tabLabelEn: 'Terms',
    titleAr: 'الشروط والأحكام (Terms & Conditions)',
    titleEn: 'Terms & Conditions of Use',
    subtitleAr: `سارية اعتبارًا من ${LEGAL_META.effectiveDate} • تحكم استخدام DISORDER والمشتريات والإعلانات والأونلاين`,
    subtitleEn: `Effective ${LEGAL_META.effectiveDate} • Governs gameplay, accounts, cosmetics/IAP, ads & multiplayer`,
    publicPath: '/terms.html',
    sections: [
      {
        id: 'terms-accept',
        headingAr: '1. القبول والأهلية القانونية',
        headingEn: '1. Acceptance of Terms & Eligibility',
        paragraphsAr: [
          'بدخولك إلى لعبة DISORDER أو تحميلها أو إنشاء حساب فيها، فإنك توافق على الالتزام بهذه الشروط والأحكام وبسياسة الخصوصية. يجب أن تكون بالغًا (18 عامًا فأكثر) لاستخدام اللعبة. إذا لم توافق على أي بند، يُرجى التوقف عن استخدام اللعبة.',
        ],
        paragraphsEn: [
          'By accessing, downloading, or creating an account in DISORDER, you agree to be bound by these Terms & Conditions and our Privacy Policy. You must be at least 18 years old (or the age of majority in your jurisdiction) to play. If you do not agree, do not use the game.',
        ],
      },
      {
        id: 'terms-ip',
        headingAr: '2. الترخيص والملكية الفكرية',
        headingEn: '2. Limited License & Intellectual Property',
        paragraphsAr: [
          'تمنحك Revolution Games ترخيصًا شخصيًا محدودًا وغير حصري وغير قابل للتحويل وقابلًا للإلغاء لتشغيل DISORDER للترفيه الشخصي غير التجاري فقط. تظل كافة الحقوق في الكود البرمجي، محرك المحاكاة، التصميمات، الرسوميات، الأيقونات، النصوص، الأصوات، والعلامتين التجاريتين DISORDER وRevolution Games ملكًا حصريًا للاستوديو.',
        ],
        paragraphsEn: [
          'Revolution Games grants you a personal, limited, non-exclusive, non-transferable, revocable license to play DISORDER for personal, non-commercial entertainment. All rights in the source code, simulation engine, UI, artwork, badges, text, audio, and the DISORDER and Revolution Games names remain the exclusive intellectual property of Revolution Games.',
        ],
      },
      {
        id: 'terms-conduct',
        headingAr: '3. الحسابات وسلوك اللعب النزيه',
        headingEn: '3. Accounts, Handles & Fair Conduct',
        paragraphsAr: [
          'أنت مسؤول عن سرية بيانات دخول حسابك السحابي. يُحظر تمامًا ما يلي:',
        ],
        paragraphsEn: [
          'You are responsible for safeguarding your account credentials. The following conduct is strictly prohibited:',
        ],
        bulletsAr: [
          'استخدام أدوات غش، تعديل حزم الشبكة، استغلال الثغرات في غرف الأونلاين، أو محاولة اختراق أو إغراق خوادم اللعبة.',
          'اختيار أسماء أو معرّفات @Username مسيئة، تحض على الكراهية، أو تنتحل صفة الإدارة أو مطوّري Revolution Games.',
          'إرسال رسائل مسيئة أو تهديدات أو إعلانات مزعجة (Spam) في دردشة الأونلاين.',
          'نحتفظ بحق تعليق أو إنهاء الحسابات المخالفة أو سحب المعرّفات المسيئة دون إشعار مسبق.',
        ],
        bulletsEn: [
          'Cheating, tampering with network traffic, exploiting bugs in online rooms, or attempting to disrupt or attack game servers.',
          'Using abusive, hateful, illegal, or impersonating display names or @Username handles (including impersonating Revolution Games staff).',
          'Harassment, hate speech, threats, or spam inside Online Multiplayer chat.',
          'We reserve the right to suspend or terminate violating accounts or reclaim abusive handles without prior notice.',
        ],
      },
      {
        id: 'terms-iap-ads',
        headingAr: '4. المشتريات داخل التطبيق (IAP) والعناصر الافتراضية والإعلانات',
        headingEn: '4. In-App Purchases (IAP), Virtual Items & Ads',
        paragraphsAr: [
          'توفّر اللعبة عناصر تجميلية اختيارية (خلفيات، بورتريهات، إطارات، ألقاب، خطوط أسماء، شارات، ومزايا سحابية) مقابل رسوم عبر متاجر التطبيقات المعتمدة (مثل Google Play Billing)، كما تتضمن إعلانات مجانية لدعم التطوير:',
        ],
        paragraphsEn: [
          'DISORDER offers optional digital cosmetics (Banners, Portraits, Frames, Titles, Name Styles, Badges) and convenience features via authorized app stores (such as Google Play Billing), alongside advertisements supporting free play:',
        ],
        bulletsAr: [
          'العناصر الافتراضية عبارة عن ترخيص استخدام رقمي داخل اللعبة فقط، وليست لها أي قيمة نقدية حقيقية ولا يجوز بيعها أو مبادلتها أو استردادها نقدًا خارج اللعبة.',
          'تخضع جميع عمليات الدفع والاسترداد (Refunds) لسياسات المتجر الذي تم الشراء عبره (مثل Google Play). في حال وجود مشكلة تقنية في تفعيل عنصر تم شراؤه، راسلنا بإيصال العملية على disorder.admin@gmail.com.',
          'العملات والأرصدة الافتراضية داخل جولات اللعبة ($) هي نقاط محاكاة فقط تُصفّر مع الجولات الجديدة ولا تُشترى ولا تُستبدل بأموال حقيقية.',
          'توفر الإعلانات والمكافآت الإعلانية يعتمد على الشبكة والمنطقة؛ وأي محاولة لتزوير إشارات إكمال الإعلان تُعد مخالفة لهذه الشروط.',
        ],
        bulletsEn: [
          'Virtual cosmetics and unlocks are licensed digital content for in-game use only. They carry zero real-world monetary value and cannot be sold, traded, or redeemed for cash.',
          'All billing, taxes, and refund requests are governed by the platform store where the purchase occurred (e.g., Google Play Store). For technical delivery issues, email your order receipt to disorder.admin@gmail.com.',
          'In-game simulation currencies ($) represent fictional gameplay points only and cannot be purchased with or exchanged for real money.',
          'Ad availability and rewarded ad offers depend on network/regional inventory; spoofing ad completion callbacks violates these Terms.',
        ],
      },
      {
        id: 'terms-liability',
        headingAr: '5. توفر الخدمة، التحديثات، وحدود المسؤولية',
        headingEn: '5. Availability, Updates & Limitation of Liability',
        paragraphsAr: [
          'تُقدَّم DISORDER «كما هي» و«حسب التوافر». قد نقوم بتحديث موازنات اللعبة أو تعديل المزايا أو إجراء صيانة لخوادم الأونلاين في أي وقت لتحسين التجربة. وإلى أقصى حد يسمح به القانون، لا تتحمل Revolution Games مسؤولية أي أضرار غير مباشرة أو فقدان للحفظ المحلي ناتج عن مسح بيانات المتصفح أو تلف الجهاز.',
        ],
        paragraphsEn: [
          'DISORDER is provided "AS IS" and "AS AVAILABLE." We may rebalance game mechanics, update features, or perform server maintenance at any time. To the fullest extent permitted by applicable law, Revolution Games shall not be liable for indirect, incidental, or consequential damages, or for loss of local saves caused by clearing browser data or device failure.',
        ],
      },
      {
        id: 'terms-law',
        headingAr: '6. القانون الحاكم وتعديلات الشروط',
        headingEn: '6. Governing Law & Changes to Terms',
        paragraphsAr: [
          `تخضع هذه الشروط وتُفسَّر وفقًا لقوانين ${LEGAL_META.governingLawAr}، دون الإخلال بأي حقوق إلزامية لحماية المستهلك في بلد إقامتك. قد نحدّث هذه الشروط عند إضافة مزايا جديدة، ويُعد استمرارك في اللعب بعد التحديث موافقةً على النسخة المحدّثة.`,
        ],
        paragraphsEn: [
          `These Terms are governed by and construed in accordance with the laws of the ${LEGAL_META.governingLawEn}, without prejudice to mandatory consumer protection laws in your country of residence. We may update these Terms as the game evolves; continued use after updates constitutes acceptance.`,
        ],
      },
    ],
  },
  {
    id: 'disclaimer',
    tabLabelAr: 'إخلاء 18+',
    tabLabelEn: '18+ Notice',
    titleAr: 'إخلاء المسؤولية والتصنيف العمري (18+ Fictional Disclaimer)',
    titleEn: 'Fictional Content Disclaimer & 18+ Advisory',
    subtitleAr: 'عمل ترفيهي خيالي واستراتيجي بحت — بدون أي قمار حقيقي أو تحريض على مخالفات',
    subtitleEn: 'Purely fictional strategy entertainment — zero real-money gambling or illegal endorsement',
    publicPath: '/about.html#disclaimer',
    sections: [
      {
        id: 'disc-fiction',
        headingAr: '1. محاكاة خيالية بالكامل',
        headingEn: '1. Strictly Fictional Simulation',
        paragraphsAr: [
          'جميع الشخصيات والعائلات والسلع والمدن والبنوك والجهات الرقابية والأحداث الواردة داخل DISORDER هي عناصر خيالية بحتة صُمّمت لأغراض المحاكاة الاقتصادية واللعب الاستراتيجي فقط. أي تشابه مع أشخاص أو كيانات حقيقية هو محض صدفة.',
        ],
        paragraphsEn: [
          'All characters, syndicates, commodities, financial institutions, agencies, and events depicted in DISORDER are strictly fictional game constructs built solely for economic strategy entertainment. Any resemblance to real individuals or organizations is purely coincidental.',
        ],
      },
      {
        id: 'disc-no-endorsement',
        headingAr: '2. عدم التحريض أو التشجيع على الأنشطة غير القانونية',
        headingEn: '2. No Endorsement of Illegal Activity',
        paragraphsAr: [
          'يدين استوديو Revolution Games بشكل قاطع المخدرات، الجريمة المنظمة، غسيل الأموال، والعنف بكل أشكاله. لا تحتوي لعبة DISORDER على أي إرشادات أو معلومات واقعية لارتكاب أي فعل مخالف للقانون، بل تُصوّر بوضوح مخاطر وعواقب الصراع والملاحقة القانونية ضمن سياق درامي استراتيجي.',
        ],
        paragraphsEn: [
          'Revolution Games strictly condemns illicit drugs, organized crime, money laundering, and real-world violence. DISORDER contains zero real-world instructions and does not promote, glorify, or facilitate any unlawful behavior.',
        ],
      },
      {
        id: 'disc-no-gambling',
        headingAr: '3. خالية تمامًا من القمار بأموال حقيقية',
        headingEn: '3. Zero Real-Money Gambling',
        paragraphsAr: [
          'لا تتضمن DISORDER أي مراهنات بأموال حقيقية ولا تمنح أي فرصة لربح أموال أو جوائز مالية حقيقية. كافة الأرقام والعملات داخل اللعبة وهمية بالكامل.',
        ],
        paragraphsEn: [
          'DISORDER does not offer real-money gambling or any opportunity to win real money or tangible financial prizes. All in-game balances and assets are strictly virtual simulation figures.',
        ],
      },
    ],
  },
];

export const LEGAL_DOC_MAP: Record<LegalTabId, LegalDocument> = Object.fromEntries(
  LEGAL_DOCUMENTS.map((doc) => [doc.id, doc])
) as Record<LegalTabId, LegalDocument>;
