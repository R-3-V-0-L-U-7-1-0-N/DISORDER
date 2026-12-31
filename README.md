<div align="center">

# ♠️ DISORDER (`v6.10.1`)

**A deep black-market economy, syndicate logistics, and 3-pillar cartel strategy game — playable Solo or Online Multiplayer (Android, Web & PWA).**

[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Multiplayer-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)
[![PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL-00E599?style=for-the-badge&logo=postgresql&logoColor=black)](https://neon.tech/)
[![Capacitor Android](https://img.shields.io/badge/Android-Capacitor_9-3DDC84?style=for-the-badge&logo=android&logoColor=black)](https://capacitorjs.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Edge_Functions-3ECF8E?style=for-the-badge&logo=supabase&logoColor=black)](https://supabase.com/)
[![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

[**Play Live on Vercel**](https://disorder-game.vercel.app) • [**3-Pillar Engine**](#-the-3-pillar-security--perception-engine) • [**Core Systems**](#-core-game-systems) • [**Local Setup**](#-local-development)

</div>

---

## Overview

**DISORDER** (*DISORDER: Mafia Simulator*) puts you in command of an underground syndicate spanning **24 global cities** (across 6 strategic tiers) and **20 dynamic commodities** across **7 unified Luxury Noir command tabs** (`Market`, `Map`, `Assets`, `Bank`, `Gang`, `Mafia`, and `Law`). Scale from street-level arbitrage and compounding debt into a multi-city cartel with 3-physics production facilities, container bulk contracts, hierarchical paramilitary forces, institutional blackmail, and monthly **Godfather Council** elections — solo against 7 AI Market Makers or in real-time synchronized **Online Multiplayer rooms**.

Built with a **bilingual Arabic (RTL) / English (LTR)** Luxury Noir interface, live tactical milestone toasts, a responsive **Phone-First PWA Shell**, and a full desktop command console.

---

## The 3-Pillar Security & Perception Engine

1. **Tactical Heat (`0% – 100%`)**
   * Short-term street visibility that cools all the way to **`0%`** when calm — all permanent wealth/rank Heat floors have been eliminated, retaining only temporary situational floors (`Post-Firefight Aftermath`, `City Crackdown`, and `Hot Pocket Contraband > 60%`).
   * Managed through the quick **Tactical Heat Ops** modal (`Go Dark`, `Burn Dossier`, `Preemptive Scapegoat`).

2. **Symmetric 5×5 Underworld Standing (`-1,500` ← `0` → `+1,500 UP`)**
   * An independent bipolar reputation ladder inside the unified **Mafia Hub**:
     * **Path of Infamy:** `Cold-Blooded` → `The Ruthless` → `The Butcher` → `The Scourge` → **`The Infamous`** (`+38%` Direct Threat odds, `-16%` combat hire discount, `-25%` convoy escort fee, rival extortion deterrence).
     * **Path of Honor:** `Stand-Up Guy` → `Man of Honor` → `The Consigliere` → `The Patron` → **`The Untouchable`** (`-9%` broker tax discount, `1.30×` Council election weight, exclusive `VIP` Cartel Bulk contracts + `+6%` payout).
   * Dynamically shaped by trades, firefights, Loan Shark discipline, sabotage, decrees, family gifts/extortion, and reputation washing (`Underworld Tribute` & `Blood Statement`).

3. **Escalating Institutional Wanted Level & Counter-Intel 4.0 (`0★ – 5★` | `0 – 2,500 WP`)**
   * Non-linear escalating thresholds (`100 → 300 → 650 → 1,200 → 2,000 WP`) backed by **4 independent Agency Case Files** (`Local PD`, `Customs & DEA`, `FBI`, `Interpol`), live FBI/DEA **Wiretaps**, 1-day advance **Mole Raid Tip-Offs**, and a **5★ Biometric Red Notice** requiring Clean Identity Pouches or an Interpol Mole.
   * Managed inside the restructured **Law Enforcement** tab with jurisdiction-authentic operations (`Precinct Payroll`, `Port Greenlane`, `Counter-Surveillance Sweep`, `Plant RICO Evidence`, `Clean Identity Pouch`, `Witness & ID Purge`), targeted `Tier 1–3` `Kompromat` ops (usable for expungement, 18d **Living Moles**, or **Courtroom Blackmail** inside active Trials), Direct Threat restricted strictly to `Local PD` & `Customs/DEA`, and 3 upgraded Law Perks (`Counter-Surveillance Network`, `Legal & Media Fixer`, `Syndicate Clout`).

---

## Core Game Systems

* **Two Flagship Game Modes (`MODE_CONFIGS`):** Switch cleanly between **Syndicate Tycoon** (economic & political domination across timed/endless runs) and **Cartel War — Last Don Standing** (kinetic facility raids, rational blood feuds, and total syndicate elimination).
* **Market & Living Economy 4.0:** Unified real chemical Purity (`70%–99%`) across Street, Matrix, Stash, Cargo & Assets, **Cut Product** batch dilution (`+30%` qty → `70%` street grade for `-35` Honor & `+2%` Heat), **Stash House Bust Risk** (`≥60%` full + `≥70%` Heat, shielded by city Precinct Payroll / Moles / Go Dark), live **Broker Tax Breakdown**, **Cartel Bulk 2.0** convoys wired into Gang Loyalty, Armorer & Fleet Postures (`Stealth -15%` / `Overload +15%`), and AI Market Makers strictly gated on active facilities — alongside 20 commodities (all 20 covered in **Cartel Bulk Market**), **Dual-Layer Asset-Backed Physical Supply** (`25%` Artisanal Baseline + `75%` world facilities), per-city **Price Wars (`Undercut 1.75×`)**, **Local Monopolies (`75%+`)**, **Category Lock** (blocking substitution escape), **Source Bottlenecks (`+10%`)**, and explicit **Cargo Masking (`-12%..-20%`)**.
* **Production Empire & Logistics 4.0:** Real chemical Purity display (`70%` street-grade → `99%` Lab-Pure, `+38%` price premium) with improvised no-precursor purity penalties (`-0.10×`), **Direct-to-Stash** same-city transfers + **Cloud Premium `Auto-Stash` & `Auto-Collect to Cargo`** automation, **Scrub Site** inspector bribery (`-25%` Asset Heat with IA Sting risk), hot **Fire-Sale Liquidation (`35%` + `+6%` Heat at ≥65% Asset Heat)**, Gang 4.0 morale/Armorer/Medic garrison integration, and symmetric AI Don facility OpEx, Site Raids & Mutinies — built on 6 facility blueprints with flexible **Duplicate Scaling + Drag** (no rigid hard cap), non-stacking **Industrial Synergies** (`Pharma Diversion` launder/precursor boost & `Cannabis Estate` loyalty/mutiny protection), 4 purity tiers (`1.38×`), automatic **Standby 30% OpEx**, and **Weighted Quality Garrisons**.
* **Mafia, Symmetric Fog of War & Cartel Warfare 4.1:** Symmetric `intelMatrix` Fog of War hiding exact wealth & Offshore vaults from both Player and AI until Recon/Mole, non-guaranteed relative Extortion tiers (`5%`/`12%`/`20%`), per-actor `Oathbreaker` parity, Real `SyndicateActor` Dons with owned sites & firepower, **4-Tier Diplomatic Treaty Ladder** (`NAP` → `Trade & Smuggling Pact` → auto-joining `Defensive Pact` → `Blood Pact / Syndicate Bloc`) active in **both Tycoon and Cartel War**, **Shadow Conspiracies** (`The Red Wedding` even against Blood Allies, `Buy Capo / Subvert Vassal`, `Secret Proxy Funding`, `Night of the Long Knives` Coup), **Cartel Mole Exposure** & **0-Infamy Law Mole Weaponization**, interactive **Vassal Mutiny** crises, real **Oathbreaker** penalties cleared via **Blood-Price Penance**, `Capture Intact` facility takeovers, **Forced Tributary Vassalage**, and **Pax Mafiosa** war-freeze.
* **Gang, Morale & Logistics 4.0:** Loyalty combat morale (`+10%` to `-25%` FP) with crew desertion & police leaks (`<25%`), **Cartel Armorer** & **Trauma Surgeon** specialists, **Cargo Fleet Postures** (`Stealth` / `Balanced` / `Overload`), realistic high-security arms Heat, burnable **Fake Passport** & **Safe House** when compromised, and symmetric AI Don gang wages & desertion.
* **Travel Atlas 4.0 (`Map` Tab):** Interactive 24-city / 6-tier global network with live route heat, sorting (`Recommended`, `Cheapest`, `Safest`, `Fastest`, `Highest Profit`), customs risk & bribe telemetry, local Precinct Payroll / Port Greenlane indicators, and instant 1d escape routing.
* **Bank & Finance 2.1 (4-Panel Command Hub):** Predatory Loan Shark rates up to `250%` with 8 default actions (`Double Debt ×2`, `Debt Enlist`, `Roll Over +50%`), Pawn/AAA exploit seals, Live **Credit Rating (`300–850` / `AAA–D`)**, Formal Bank Credit (with Refinancing & Street Debt Consolidation), **Swiss Lombard Offshore Credit (`70%` LTV, `0%` Suspicion)**, **Cargo Pawn Bridge Loans**, **Allied Don Syndicate Credit**, a live **World-Linked Lending Deal Board** (`Weekly Vig`, Collateral Clauses, `Recall` / `Factor` / `Reroute`, 5-way default resolution), and tiered Offshore interest capped at `$500K/month`.
* **Audit Ledger 4.0 & Multi-Theme Luxury UI:** 4-tab Forensic CFO Dossier featuring an S–F strategic grade, **Operational Readiness Telemetry Strip** (Credit Score, Fleet Posture, Combat Morale & Peak Agency Case/Wiretap), **6 cross-pillar CFO leak signals**, reconciled Opening→Closing Daily Journal bridges, Fleet-accurate Burn Rate & Runway, and CSV/JSON export — styled across **3 switchable themes** (`Classic Noir`, `Velvet Eclipse`, and `Neon Synthwave`).
* **Post-QA Polish, Mobile Header Fit & Go Dark Manhunt Seal (`v6.10.1`):** Replaced the star icon in the `MainMenu` `REVOLUTION GAMES` badge with the official developer emblem (`public/logo-revolution-games.webp`) and balanced mobile header spacing so the version badge centers cleanly without clipping or void; fixed duplicate `"Don Don"` / `"الدون الدون"` titles across 6 engine log/gameover sites via `withDonTitleAr/En`; enforced a real minimum federal sweep floor when hiding (`Go Dark`) at 90%+ Heat or 95%+ Indictment (closing `EXPLOIT_GODARK_FBI_DODGE`); and synced QA stress auditors (`versionCode 22`).
* **Living World Trade 5.0 & Grand Symmetry — Wave 2 (`v6.10.0`):** Eliminated repetitive `A ↔ B` Ping-Pong loops via emergent economics: persistent city `supplyDepletion` memory (~20%/day refill + up to +25% scarcity lift + `0.90` saturation retention), 6-region `getRouteTravelMetrics(from, to)` geographic routing, non-reciprocal secondary export specialties (`0.70x–0.74x`) across all 6 Luxury hubs for Directed Trade Circuits, regionalized 75% Market Maker physical supply (`1.45x` same-region weight), extended 5–8d Global Events & 6-slot 7d Bulk Tenders, Live Market Intel badges in `TravelTab`, multi-day AI Don transit (`inTransitDaysLeft`), 4-agency AI Law Enforcement (`local_pd`/`fbi`/`customs_dea`/`interpol`), idle AI market-share decay & Monopoly Skim, Rising Crew OpEx/wages/heat busts, and an Online MP 5★ Red Notice Fake Passport security fix (`versionCode 18`).
* **Grand Symmetry Economy 5.0 — Wave 1 (`v6.9.0`):** Eliminated the daily 65% AI Don cash reset in favor of atomic Don treasury accounting (`adjustSyndicateDonTreasury`) across facility OpEx, gang wages, chemical precursors, Field Recon, Shadow Plots, AI-to-AI Treaties, Vassal Don Tributes, Godfather `market_tax`, Family Gifts, Council Lobbying & Wholesale buys; wired AI facility `storedQty` to real daily liquidation & physical wholesale supply; upgraded `Cartel Bulk` to real 75% AI Don / 25% Port Broker counterparty matching with Partial Fills, city saturation/thirst impact & real Buy Order supplier payouts; enforced real Don cash & insolvency defaults in Syndicate Borrowing/Lending; and activated live incoming AI `buy_capo` conspiracies with clean UI counter-intel isolation (`versionCode 17`).
* **Android Keyboard Double-IME Fix, Scrollable Modals & `.dsave`/`.dprofile` Rebrand (`v6.8.2`):** Eliminated the Android soft-keyboard black gap by establishing `MainActivity` as the single Edge-to-Edge/IME inset authority (`setDecorFitsSystemWindows(window, false)`, `Math.max(sysBars.bottom, ime.bottom)`, `StatusBar.overlaysWebView: true`, `android.adjustMarginsForEdgeToEdge: "disable"`, and `adjustResize`), portaled and enabled vertical scrolling on the `ProfileModal` delete dialog (`OverlayPortal` + `dvh` sizing across `StoreModal`/`LegalModal`), and rebranded portable exports to `.dsave` (`.dsave.json` on Android) and `.dprofile.json` with full backward-compatible `.blsave`/`.blprofile` import support (`versionCode 16`).
* **Native Android File Export & Streamlined Save Vault (`v6.8.1`):** Added native Capacitor `FileExportPlugin` (`ACTION_CREATE_DOCUMENT` Save to Device + `FileProvider` Android Share Sheet) so `.blsave.json` saves, `.blprofile.json` backups, and Audit Ledger CSV/JSON exports work reliably inside Android WebView (`versionCode 15`), removed the redundant Export button from the live Auto-Save card, and wired awaited export status feedback across Save Vault, Ledger & Profile.
* **Android Launch Security Seal, Play Billing 8, Play Games v2 & Custom Tabs OAuth (`v6.8.0`):** Upgraded to Google Play Billing Library `8.0.0` with server-authoritative receipt validation (`verify-play-purchase` Supabase Edge Function calling Google Play Android Publisher API v3 + service-role-only `wallet_record_play_purchase_verified` RPC with cross-account replay protection), **Verify-Before-Consume** (`deferConsume` + `consumePurchase`), and live localized store pricing (`queryPlayProducts`); integrated **Google Play Games Services v2** (`play-services-games-v2:20.1.2`) with 25 official Achievements (1,000 pts), 5 global Leaderboards, and a dedicated Android Connect card in Profile → Account; fixed Google & Discord sign-in on Android via native **Chrome Custom Tabs** (`OAuthBrowserPlugin`, PKCE + `com.revolutiongames.disorder://auth-callback`); added AdMob **GDPR/UMP** consent before ad init; enforced a 6/UTC day cap + 3m cooldown on `wallet_credit_run_reward`; and updated Privacy Policy & Legal Hub disclosures (`versionCode 14`).
* **Android Play Billing, Edge-to-Edge Insets, AdMob & Cloud Run Sync (`v6.7.5`):** Integrated Google Play Billing Library `7.1.1` via a native Capacitor `PlayBillingPlugin` (`com.android.vending.BILLING`, permanent unlocks, consumable Diamond packs, Restore Purchases & Supabase receipt sync), applied `WindowInsetsCompat` in `MainActivity` (`overlaysWebView: false`) with `.pb-mobile-dock` clearance and mobile TopBar Row-1 refinement, updated production AdMob IDs & `app-ads.txt` (with Vercel static passthrough and surfaced AdMob error diagnostics), pre-gated the 4/day consumable ad cap before playback, and added `wallet_credit_run_reward` RPC for end-of-run Coins & 2× Multiplier cloud sync (`versionCode 7`).
* **Desktop & Android QA UI/UX & Accessibility Seal (`v6.7.4`):** Eliminated Gold/Ledger overlap in the classic desktop TopBar (`min-w-fit shrink-0`), fixed Velvet theme's mobile campaign drawer on Android Chrome (removing nested `backdrop-filter`), added short-landscape mobile viewport adaptation (`≤540px` height unsticks header & compacts bottom dock), removed the `*/*` wildcard from `.blsave` import to stop Android camera prompts, pinned Academy Step 2 `Back`/`Skip` controls with top-aligned tall-panel scrolling, hardened Hold-to-Inspect against touch text selection, and added full `Tab`/`Shift+Tab` keyboard focus trapping to the Codex modal.
* **Boss Profile, Wardrobe Studio & Protected Dual-Currency Store (`v6.7.3`):** Persistent career profile with **140 Achievements** across 7 categories, **334 customizable accessories** (`24` Boss Banners displayed across Main Menu, Mobile/Desktop HUD & Run Summary, `48` Portraits & Bespoke Vector Crests, `36` Prestige Frames, `48` Boss Titles, `60` uniform-scale `scaleEm=1.0` Name Styles, and `48` Profile Badges), Top-10 Hall of Fame, Pure Ironman certification, and an in-game **Coins & Diamonds Store** featuring 7-Day UTC Login Streaks, Daily Diamond Contracts, expandable **5–10 Manual Save Slots**, **Second Chance Rescue** tokens, **2× End-of-Run Multipliers**, and **@Username Rename Tokens** — backed by a read-only RLS `public.user_wallets` table with atomic Supabase RPCs (including server-synced rewarded ads, 24h cosmetic trials & atomic `@Username` rename token consumption), fail-closed production ads/billing, and recovery-email sign-in.
* **PC TopBar Redesign & 334-Accessory Artistic Remaster (`v6.7.0–v6.7.3`):** Relocated Desktop **Diamonds & Coins** into the central Tier-1 bar (freeing the Boss Card to full 2-row height), remastered all banners with **9 Noir architectural pattern overlays**, upgraded badges to **Metallic Enamel Pins**, deepened vector crests with metallic SVG gradients, and expanded the Wardrobe to **334 total accessories** (32 Banners, 66 Avatars incl. 42 illustrated Noir portraits, 44 Frames, 60 Titles, 60 Badges & 72 uniform Name Styles) with 92 server-priced premium SKUs.
* **Hardened Online Multiplayer, Mobile Performance, Command Academy & Interactive Codex:** Server-authoritative Socket.IO backend with Neon PostgreSQL persistence (plus 24h TTL file fallback), rotating SHA-256 `authToken` security, per-player private warfare & betrayal preservation across turns, 60s offline-player turn skip (preventing 5m room freezes), server-enforced Fog-of-War redaction, fail-closed CORS, debounced mobile Auto-Save & Rewind persistence, strict Vercel CSP + Permissions-Policy, Service Worker v3 (SWR + preserved `/assets/` cache), and Android/Capacitor release readiness, 5-Chapter Interactive Command Academy (`40` live steps), and a searchable **16-Chapter Interactive Codex** with live engine tables.

---

## Architecture

```text
disorder/
├── android/app/src/main/java/com/revolutiongames/disorder/
│   ├── MainActivity.java       # Edge-to-Edge WindowInsetsCompat, PlayGamesSdk & native Capacitor plugin registry
│   ├── PlayBillingPlugin.java  # Google Play Billing 8.0.0 (verify-before-consume, localized pricing, restore)
│   ├── PlayGamesPlugin.java    # Google Play Games Services v2 (25 achievements, 5 leaderboards, GamerTag)
│   ├── OAuthBrowserPlugin.java # Chrome Custom Tabs native OAuth launcher (Google & Discord PKCE)
│   └── FileExportPlugin.java   # Native Android Storage Access Framework (Save As) & FileProvider Share Sheet
├── server/
│   ├── index.ts                # Server-authoritative Express + Socket.IO multiplayer engine
│   └── store.ts                # Debounced Neon PostgreSQL room persistence + local file fallback
├── src/
│   ├── engine/                 # Deterministic simulation core (wanted, underworld, bulkMarket, market, economy, assets, bank, combat, council, sandbox)
│   │   └── __tests__/          # 133 Vitest automated engine, UI, security, localization, achievements & regression suites (569 tests)
│   ├── data/                   # Static game tables (cities, commodities, assets, upgrades, difficulties, 16-chapter codex, legal & updates)
│   ├── hooks/                  # useCloudProfile.ts (Supabase sync + deep-link OAuth), useMultiplayer.ts, useGameActions.ts & useTutorialRunner.ts
│   ├── components/             # Unified Luxury Noir UI (7 main tabs, StoreModal, Profile Studio, Codex, Academy, TopBar & Pager)
│   ├── tutorial/               # 5-chapter Interactive Command Academy (40 steps, Beginner → Sovereign 2.0)
│   └── utils/                  # Cloud/Wallet/Billing/PlayGames bridges, Save Manager (.dsave / legacy .blsave + FNV-1a seal), formatters & Web Audio SFX
├── supabase/
│   ├── functions/verify-play-purchase/  # Deno Edge Function verifying Play receipts via Google Play Android Publisher API v3
│   └── migrations/                      # PostgreSQL SECURITY INVOKER RLS triggers, read-only user_wallets & atomic store/auth RPCs
├── public/                     # PWA manifest, icons, app-ads.txt, legal pages (privacy/terms/delete-account), theme-init.js & Service Worker (v3 SWR)
└── index.html
```

---

## Local Development

```bash
# 1. Install dependencies (Node.js 20+)
npm install

# 2. Run Frontend (Vite) & Multiplayer Server (:3001)
npm run dev
npm run server

# 3. Verify TypeScript, Oxlint, full Vitest suite, Production Build & Daily QA
npx tsc -b
npm run lint
npm test
npm run build
npm run qa:daily
```

---

## Deployment (Android Google Play + Supabase + Vercel + Render + Neon)

| Service | Role | Required Environment Variables / Secrets |
| :--- | :--- | :--- |
| **Google Play** | Android AAB (`com.revolutiongames.disorder`), Billing 8.0.0, Play Games v2 & AdMob UMP | Signed `app-release.aab`, Play Games Project ID `725925902931`, AdMob `app-ads.txt` |
| **Supabase** | Auth (Google/Discord PKCE + `@Username`), PostgreSQL RLS Vault & `verify-play-purchase` Edge Function | Edge Secrets: `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `GOOGLE_PLAY_PACKAGE_NAME`; Redirect URL: `com.revolutiongames.disorder://auth-callback` |
| **Vercel** | Frontend Web / PWA & Public Legal Pages (`/privacy.html`, `/delete-account.html`, `/app-ads.txt`) | `VITE_SERVER_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| **Render** | Node.js Socket.IO Server (`npm run start:server`, `/ready` health check) | `DATABASE_URL=<neon-pooled-url>`, `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app` |
| **Neon** | Managed PostgreSQL (Multiplayer rooms) | Auto-creates `disorder_rooms` table on startup |

---

## License

MIT — Built by [R-3-V-0-L-U-7-1-0-N](https://github.com/R-3-V-0-L-U-7-1-0-N).
