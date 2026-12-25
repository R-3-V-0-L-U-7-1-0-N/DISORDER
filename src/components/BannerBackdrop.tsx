import React, { useId } from 'react';

export interface BannerBackdropProps {
  bannerId: string;
  variant?: 'hero' | 'card' | 'bar' | 'compact';
  className?: string;
}

/**
 * 32 Bespoke Architectural & Thematic SVG Backdrops — Zero Shared Templates.
 * Every Boss Card Banner renders its own hand-crafted noir/luxury vector scene
 * behind the card content with unique lighting, silhouettes, and readability scrim.
 */
export const BannerBackdrop: React.FC<BannerBackdropProps> = ({
  bannerId,
  variant = 'hero',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gA = `blba-${uid}`;
  const gB = `blbb-${uid}`;
  const gC = `blbc-${uid}`;

  const renderScene = () => {
    switch (bannerId) {
      case 'velvet_obsidian':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.06" />
                <stop offset="50%" stopColor="#fde68a" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.06" />
              </linearGradient>
              <radialGradient id={gB} cx="82%" cy="22%" r="55%">
                <stop offset="0%" stopColor="#d97706" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gB})`} />
            <path d="M0 0 Q34 60 12 120 M42 0 Q72 58 54 120 M240 0 Q218 62 246 120 M284 0 Q262 60 296 120" stroke="#fbbf24" strokeOpacity="0.18" strokeWidth="1.4" />
            <path d="M236 12 L276 12 L308 44 L308 108" stroke={`url(#${gA})`} strokeWidth="1.5" />
            <polygon points="274,34 294,54 274,74 254,54" fill="#f59e0b" fillOpacity="0.12" stroke="#fcd34d" strokeOpacity="0.48" strokeWidth="1.2" />
            <polygon points="274,43 285,54 274,65 263,54" fill="#fde68a" fillOpacity="0.28" />
            <line x1="16" y1="106" x2="210" y2="106" stroke={`url(#${gA})`} strokeWidth="1" />
          </>
        );

      case 'bronx_midnight':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="78%" cy="30%" r="44%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.36" />
                <stop offset="65%" stopColor="#0284c7" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M0 120 V78 H24 V60 H52 V82 H76 V48 H110 V76 H142 V58 H172 V88 H208 V44 H240 V74 H274 V52 H320 V120 Z" fill="#0f172a" fillOpacity="0.72" stroke="#38bdf8" strokeOpacity="0.26" strokeWidth="1" />
            <path d="M126 106 Q204 54 292 106" stroke="#7dd3fc" strokeOpacity="0.46" strokeWidth="1.8" />
            <path d="M158 88 V106 M186 76 V106 M214 75 V106 M242 84 V106 M268 95 V106" stroke="#38bdf8" strokeOpacity="0.3" strokeWidth="1.1" />
            <circle cx="250" cy="34" r="5" fill="#e0f2fe" fillOpacity="0.75" />
            <g stroke="#bae6fd" strokeOpacity="0.28" strokeWidth="1">
              <line x1="48" y1="6" x2="36" y2="38" />
              <line x1="112" y1="10" x2="98" y2="48" />
              <line x1="184" y1="8" x2="170" y2="44" />
              <line x1="276" y1="14" x2="262" y2="54" />
              <line x1="306" y1="4" x2="292" y2="42" />
            </g>
          </>
        );

      case 'harbor_fog':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#064e3b" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M214 92 L226 30 L286 20 M226 30 L240 92 M242 27 L242 64 M268 23 L268 58" stroke="#6ee7b7" strokeOpacity="0.48" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M150 92 L160 44 L204 36 M160 44 L172 92" stroke="#34d399" strokeOpacity="0.32" strokeWidth="1.3" />
            <path d="M0 90 Q46 78 96 90 T192 90 T288 88 T320 92 V120 H0 Z" fill="#10b981" fillOpacity="0.18" />
            <path d="M0 104 Q60 94 120 104 T240 104 T320 100" stroke="#6ee7b7" strokeOpacity="0.42" strokeWidth="1.4" />
            <circle cx="286" cy="20" r="3" fill="#a7f3d0" fillOpacity="0.9" />
          </>
        );

      case 'crimson_dossier':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="80%" cy="54%" r="46%">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#18181b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M18 14 H104 L118 28 H302 V106 H18 Z" stroke="#fb7185" strokeOpacity="0.26" strokeWidth="1.2" />
            <g fill="#f43f5e" fillOpacity="0.25">
              <rect x="30" y="38" width="64" height="5" rx="1.5" />
              <rect x="30" y="50" width="92" height="5" rx="1.5" />
              <rect x="30" y="62" width="48" height="5" rx="1.5" />
            </g>
            <g stroke="#fda4af" strokeOpacity="0.42" strokeWidth="1.3" strokeLinecap="round">
              <circle cx="256" cy="60" r="34" strokeDasharray="8 5" />
              <path d="M236 60 A20 20 0 1 1 276 60" />
              <path d="M242 60 A14 14 0 1 1 270 60" />
              <path d="M248 60 A8 8 0 1 1 264 60" />
              <line x1="216" y1="60" x2="296" y2="60" stroke="#f43f5e" strokeOpacity="0.48" />
            </g>
          </>
        );

      case 'mahogany_club':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#92400e" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#451a03" stopOpacity="0.12" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#d97706" strokeOpacity="0.28" strokeWidth="1.2">
              <rect x="14" y="14" width="68" height="92" rx="4" />
              <rect x="92" y="14" width="68" height="92" rx="4" />
              <rect x="170" y="14" width="68" height="92" rx="4" />
              <rect x="248" y="14" width="58" height="92" rx="4" />
            </g>
            <path d="M210 116 C228 92 204 70 232 48 C252 32 238 14 258 4" stroke="#fcd34d" strokeOpacity="0.42" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M234 116 C250 86 226 68 256 42 C272 28 262 12 282 4" stroke="#f59e0b" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="278" cy="96" r="10" stroke="#fbbf24" strokeOpacity="0.4" strokeWidth="1.5" />
          </>
        );

      case 'steel_bunker':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#475569" stopOpacity="0.4" />
                <stop offset="50%" stopColor="#1e293b" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M0 24 H320 M0 96 H320 M160 0 V120" stroke="#94a3b8" strokeOpacity="0.28" strokeWidth="1.6" />
            <polygon points="210,18 296,18 312,60 296,102 210,102 194,60" fill="#0f172a" fillOpacity="0.45" stroke="#cbd5e1" strokeOpacity="0.38" strokeWidth="1.6" />
            <path d="M226 42 L244 60 L226 78 M252 42 L270 60 L252 78 M278 42 L296 60 L278 78" stroke="#94a3b8" strokeOpacity="0.44" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <g fill="#cbd5e1" fillOpacity="0.5">
              <circle cx="16" cy="12" r="2.2" />
              <circle cx="148" cy="12" r="2.2" />
              <circle cx="172" cy="12" r="2.2" />
              <circle cx="304" cy="12" r="2.2" />
              <circle cx="16" cy="108" r="2.2" />
              <circle cx="304" cy="108" r="2.2" />
            </g>
          </>
        );

      case 'zurich_gold_vault':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="78%" cy="50%" r="48%">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#fbbf24" strokeOpacity="0.48" strokeWidth="1.8">
              <circle cx="250" cy="60" r="44" />
              <circle cx="250" cy="60" r="34" strokeDasharray="6 4" strokeOpacity="0.38" />
              <circle cx="250" cy="60" r="14" fill="#fbbf24" fillOpacity="0.18" />
              <line x1="250" y1="16" x2="250" y2="46" />
              <line x1="250" y1="74" x2="250" y2="104" />
              <line x1="206" y1="60" x2="236" y2="60" />
              <line x1="264" y1="60" x2="294" y2="60" />
              <line x1="219" y1="29" x2="240" y2="50" />
              <line x1="260" y1="70" x2="281" y2="91" />
              <line x1="281" y1="29" x2="260" y2="50" />
              <line x1="240" y1="70" x2="219" y2="91" />
            </g>
            <polygon points="24,104 38,88 78,88 92,104" fill="#f59e0b" fillOpacity="0.26" stroke="#fde68a" strokeOpacity="0.46" strokeWidth="1.2" />
            <polygon points="48,88 60,74 96,74 108,88" fill="#fbbf24" fillOpacity="0.22" stroke="#fde68a" strokeOpacity="0.42" strokeWidth="1.2" />
          </>
        );

      case 'red_wedding_velvet':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="74%" cy="46%" r="54%">
                <stop offset="0%" stopColor="#e11d48" stopOpacity="0.48" />
                <stop offset="70%" stopColor="#881337" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M190 120 V48 Q242 4 294 48 V120" stroke="#fb7185" strokeOpacity="0.38" strokeWidth="1.6" />
            <path d="M214 90 L270 26 M270 90 L214 26" stroke="#fde68a" strokeOpacity="0.56" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M210 78 L224 92 M274 78 L260 92" stroke="#f59e0b" strokeOpacity="0.68" strokeWidth="2.4" strokeLinecap="round" />
            <g fill="#f43f5e" fillOpacity="0.5">
              <ellipse cx="152" cy="28" rx="6" ry="3" transform="rotate(-24 152 28)" />
              <ellipse cx="182" cy="84" rx="5" ry="2.5" transform="rotate(32 182 84)" />
              <ellipse cx="294" cy="34" rx="6" ry="3" transform="rotate(18 294 34)" />
              <ellipse cx="242" cy="60" rx="5" ry="5" fill="#fb7185" fillOpacity="0.65" />
            </g>
          </>
        );

      case 'lab_crystal_cyan':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="76%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#083344" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#67e8f9" strokeOpacity="0.48" strokeWidth="1.4" strokeLinejoin="round">
              <polygon points="212,26 234,14 256,26 256,52 234,64 212,52" fill="#22d3ee" fillOpacity="0.12" />
              <polygon points="256,52 278,40 300,52 300,78 278,90 256,78" fill="#06b6d4" fillOpacity="0.16" />
              <polygon points="212,78 234,64 256,78 256,104 234,116 212,104" fill="#67e8f9" fillOpacity="0.1" />
              <line x1="176" y1="64" x2="212" y2="52" />
              <circle cx="176" cy="64" r="4" fill="#cffafe" fillOpacity="0.75" />
              <circle cx="234" cy="14" r="3" fill="#22d3ee" />
              <circle cx="300" cy="52" r="3.5" fill="#a5f3fc" />
            </g>
            <polygon points="26,18 52,58 26,98 8,58" fill="#22d3ee" fillOpacity="0.12" stroke="#67e8f9" strokeOpacity="0.34" strokeWidth="1.2" />
          </>
        );

      case 'interpol_red_alert':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.4" />
                <stop offset="50%" stopColor="#0f172a" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#38bdf8" strokeOpacity="0.4" strokeWidth="1.2">
              <circle cx="250" cy="60" r="42" strokeDasharray="5 4" />
              <circle cx="250" cy="60" r="28" stroke="#f43f5e" strokeOpacity="0.56" />
              <circle cx="250" cy="60" r="12" stroke="#fca5a5" strokeOpacity="0.7" />
              <line x1="196" y1="60" x2="304" y2="60" stroke="#ef4444" strokeOpacity="0.48" />
              <line x1="250" y1="8" x2="250" y2="112" stroke="#38bdf8" strokeOpacity="0.48" />
            </g>
            <path d="M18 18 H34 M18 18 V34 M302 18 H286 M302 18 V34 M18 102 H34 M18 102 V86 M302 102 H286 M302 102 V86" stroke="#f87171" strokeOpacity="0.56" strokeWidth="1.8" />
          </>
        );

      case 'commission_senate':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#fde047" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#1c1917" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <polygon points="184,32 252,8 318,32" fill="#fbbf24" fillOpacity="0.16" stroke="#fde047" strokeOpacity="0.52" strokeWidth="1.4" />
            <g stroke="#fde68a" strokeOpacity="0.38" strokeWidth="2.2">
              <line x1="202" y1="36" x2="202" y2="108" />
              <line x1="226" y1="36" x2="226" y2="108" />
              <line x1="252" y1="36" x2="252" y2="108" />
              <line x1="278" y1="36" x2="278" y2="108" />
              <line x1="302" y1="36" x2="302" y2="108" />
            </g>
            <line x1="184" y1="108" x2="318" y2="108" stroke="#fcd34d" strokeOpacity="0.56" strokeWidth="2" />
            <path d="M234 25 Q252 17 270 25" stroke="#fef08a" strokeOpacity="0.75" strokeWidth="1.4" />
          </>
        );

      case 'ironman_emerald_forge':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="75%" cy="76%" r="54%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#022c22" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M196 58 H292 L278 74 H222 L206 102 H286 L274 74" fill="#064e3b" fillOpacity="0.48" stroke="#34d399" strokeOpacity="0.58" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M20 112 L68 78 L98 92 L152 44" stroke="#6ee7b7" strokeOpacity="0.34" strokeWidth="1.5" />
            <g fill="#a7f3d0">
              <circle cx="222" cy="40" r="2.2" fillOpacity="0.9" />
              <circle cx="246" cy="26" r="2.6" fillOpacity="0.8" />
              <circle cx="268" cy="44" r="1.8" fillOpacity="0.92" />
              <circle cx="288" cy="22" r="2" fillOpacity="0.75" />
              <circle cx="204" cy="30" r="1.6" fillOpacity="0.7" />
            </g>
          </>
        );

      case 'tokyo_cyber_rain':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d946ef" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.38" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M0 94 H320 M0 106 H320 M64 94 L18 120 M128 94 L108 120 M192 94 L212 120 M256 94 L302 120" stroke="#22d3ee" strokeOpacity="0.4" strokeWidth="1.1" />
            <path d="M242 94 L256 14 L270 94 M248 54 H264 M245 74 H267" stroke="#f0abfc" strokeOpacity="0.7" strokeWidth="1.6" />
            <rect x="206" y="34" width="18" height="60" fill="#1e1b4b" fillOpacity="0.6" stroke="#e879f9" strokeOpacity="0.5" strokeWidth="1.1" />
            <rect x="282" y="40" width="22" height="54" fill="#083344" fillOpacity="0.6" stroke="#22d3ee" strokeOpacity="0.5" strokeWidth="1.1" />
            <line x1="215" y1="42" x2="215" y2="78" stroke="#f472b6" strokeOpacity="0.75" strokeWidth="2.4" strokeDasharray="6 4" />
            <line x1="293" y1="48" x2="293" y2="82" stroke="#67e8f9" strokeOpacity="0.75" strokeWidth="2.4" strokeDasharray="5 4" />
          </>
        );

      case 'obsidian_gold_eclipse':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="76%" cy="50%" r="44%">
                <stop offset="0%" stopColor="#fef08a" stopOpacity="0.66" />
                <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <ellipse cx="244" cy="60" rx="66" ry="20" transform="rotate(-14 244 60)" stroke="#fbbf24" strokeOpacity="0.4" strokeWidth="1.3" />
            <circle cx="244" cy="60" r="28" fill="#09090b" stroke="#fde047" strokeWidth="2.4" />
            <path d="M222 40 A28 28 0 0 1 268 46" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="2" strokeLinecap="round" />
            <circle cx="170" cy="24" r="1.8" fill="#fef08a" />
            <circle cx="298" cy="26" r="2.2" fill="#fde047" />
            <circle cx="292" cy="96" r="1.6" fill="#fbbf24" />
          </>
        );

      case 'imperial_ruby_throne':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#9f1239" stopOpacity="0.48" />
                <stop offset="50%" stopColor="#e11d48" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#18181b" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <polygon points="252,14 294,48 252,108 210,48" fill="#e11d48" fillOpacity="0.26" stroke="#fda4af" strokeOpacity="0.64" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="252,14 272,48 252,108 232,48" fill="#fb7185" fillOpacity="0.24" stroke="#ffe4e6" strokeOpacity="0.54" strokeWidth="1.1" />
            <line x1="210" y1="48" x2="294" y2="48" stroke="#fecdd3" strokeOpacity="0.6" strokeWidth="1.2" />
            <path d="M168 120 L186 24 L204 120 M298 120 L312 34 L320 120" stroke="#fbbf24" strokeOpacity="0.3" strokeWidth="1.2" />
          </>
        );

      case 'eclipse_diamond_aurora':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.38" />
                <stop offset="50%" stopColor="#e879f9" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.44" />
              </linearGradient>
            </defs>
            <path d="M0 78 C64 26 144 96 226 30 C268 0 296 26 320 14 V66 C274 88 214 54 146 98 C88 128 36 96 0 112 Z" fill={`url(#${gA})`} />
            <polygon points="262,16 284,48 262,84 240,48" fill="#09090b" fillOpacity="0.55" stroke="#67e8f9" strokeOpacity="0.76" strokeWidth="1.6" />
            <polygon points="214,68 228,88 214,108 200,88" fill="#1e1b4b" fillOpacity="0.55" stroke="#f0abfc" strokeOpacity="0.68" strokeWidth="1.2" />
            <line x1="240" y1="48" x2="284" y2="48" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.1" />
          </>
        );

      case 'medellin_emerald_hills':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="78%" cy="22%" r="46%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.32" />
                <stop offset="55%" stopColor="#10b981" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#052e16" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M0 120 L58 64 L118 92 L192 44 L264 82 L320 50 V120 Z" fill="#065f46" fillOpacity="0.48" stroke="#34d399" strokeOpacity="0.38" strokeWidth="1.3" />
            <path d="M0 120 L42 88 L112 104 L184 72 L248 98 L320 76 V120 Z" fill="#022c22" fillOpacity="0.72" stroke="#6ee7b7" strokeOpacity="0.32" strokeWidth="1.2" />
            <circle cx="256" cy="26" r="14" fill="#fef08a" fillOpacity="0.24" stroke="#fde047" strokeOpacity="0.45" strokeWidth="1.2" />
          </>
        );

      case 'marseille_dusk_port':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="84%" y1="30%" x2="12%" y2="54%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points="274,36 74,10 54,76" fill={`url(#${gA})`} />
            <path d="M266 108 L270 36 H280 L284 108 Z" fill="#1e293b" stroke="#fbbf24" strokeOpacity="0.65" strokeWidth="1.4" />
            <circle cx="275" cy="32" r="5" fill="#fef08a" fillOpacity="0.92" />
            <path d="M0 104 Q32 96 64 104 T128 104 T192 104 T256 104 T320 104" stroke="#7dd3fc" strokeOpacity="0.46" strokeWidth="1.6" />
            <path d="M24 114 H210" stroke="#f59e0b" strokeOpacity="0.36" strokeWidth="1.2" strokeDasharray="10 6" />
          </>
        );

      case 'grand_symmetry_gold':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#fde047" stopOpacity="0.38" />
                <stop offset="65%" stopColor="#10b981" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M36 120 V46 Q86 8 136 46 V120 M184 120 V46 Q234 8 284 46 V120" stroke="#fde047" strokeOpacity="0.42" strokeWidth="1.5" />
            <polygon points="160,18 182,60 160,102 138,60" fill="#10b981" fillOpacity="0.22" stroke="#fde047" strokeOpacity="0.7" strokeWidth="1.6" />
            <circle cx="160" cy="60" r="10" fill="#fde047" fillOpacity="0.32" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" />
            <line x1="16" y1="60" x2="124" y2="60" stroke="#34d399" strokeOpacity="0.36" strokeWidth="1.1" />
            <line x1="196" y1="60" x2="304" y2="60" stroke="#34d399" strokeOpacity="0.36" strokeWidth="1.1" />
          </>
        );

      case 'courtroom_scales_marble':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7e22ce" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.26" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M0 98 C72 72 132 108 206 42 C244 10 282 26 320 6" stroke="#e9d5ff" strokeOpacity="0.26" strokeWidth="1.6" />
            <path d="M36 120 C104 82 156 102 240 62 C272 48 296 60 320 46" stroke="#fde68a" strokeOpacity="0.24" strokeWidth="1.2" />
            <g stroke="#fde047" strokeOpacity="0.62" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <line x1="252" y1="20" x2="252" y2="96" />
              <line x1="230" y1="96" x2="274" y2="96" />
              <line x1="214" y1="36" x2="290" y2="36" />
              <path d="M214 36 L202 68 H226 Z" fill="#c084fc" fillOpacity="0.3" />
              <path d="M290 36 L278 68 H302 Z" fill="#c084fc" fillOpacity="0.3" />
            </g>
          </>
        );

      case 'armorer_forge_glow':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="78%" cy="84%" r="58%">
                <stop offset="0%" stopColor="#f97316" stopOpacity="0.58" />
                <stop offset="60%" stopColor="#9a3412" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#fb923c" strokeOpacity="0.38" strokeWidth="2">
              <line x1="206" y1="12" x2="206" y2="108" />
              <line x1="230" y1="12" x2="230" y2="108" />
              <line x1="254" y1="12" x2="254" y2="108" />
              <line x1="278" y1="12" x2="278" y2="108" />
              <line x1="302" y1="12" x2="302" y2="108" />
            </g>
            <circle cx="254" cy="60" r="26" stroke="#fdba74" strokeOpacity="0.56" strokeWidth="3" strokeDasharray="8 6" />
            <circle cx="254" cy="60" r="10" fill="#fb923c" fillOpacity="0.38" stroke="#ffedd5" strokeWidth="1.4" />
            <g fill="#fde047">
              <circle cx="176" cy="86" r="2.2" />
              <circle cx="192" cy="54" r="1.8" />
              <circle cx="218" cy="30" r="2.4" />
              <circle cx="290" cy="40" r="2" />
            </g>
          </>
        );

      case 'atlas_world_meridian':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="76%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#38bdf8" strokeOpacity="0.36" strokeWidth="1.2">
              <circle cx="250" cy="60" r="46" />
              <ellipse cx="250" cy="60" rx="24" ry="46" />
              <ellipse cx="250" cy="60" rx="46" ry="18" />
              <line x1="204" y1="60" x2="296" y2="60" />
            </g>
            <path d="M36 96 Q132 14 252 44" stroke="#2dd4bf" strokeOpacity="0.7" strokeWidth="1.6" strokeDasharray="5 4" />
            <path d="M74 106 Q168 48 278 72" stroke="#fde047" strokeOpacity="0.62" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx="252" cy="44" r="3.5" fill="#2dd4bf" />
            <circle cx="278" cy="72" r="3.5" fill="#fde047" />
            <circle cx="36" cy="96" r="3" fill="#7dd3fc" />
          </>
        );

      case 'velvet_eclipse_royal':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7e22ce" stopOpacity="0.46" />
                <stop offset="50%" stopColor="#c026d3" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#e11d48" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M204 120 V52 Q204 12 252 6 Q300 12 300 52 V120" stroke="#f0abfc" strokeOpacity="0.5" strokeWidth="1.6" />
            <path d="M218 120 V56 Q218 26 252 20 Q286 26 286 56 V120" stroke="#fda4af" strokeOpacity="0.34" strokeWidth="1.1" />
            <path d="M242 36 A22 22 0 1 0 268 78 A18 18 0 1 1 242 36 Z" fill="#f5d0fe" fillOpacity="0.54" stroke="#fde047" strokeOpacity="0.74" strokeWidth="1.2" />
            <polygon points="274,40 278,48 286,52 278,56 274,64 270,56 262,52 270,48" fill="#fde047" fillOpacity="0.82" />
          </>
        );

      case 'syndicate_sovereign_obsidian':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.4" />
                <stop offset="55%" stopColor="#18181b" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.4" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M214 82 L224 38 L244 58 L256 26 L268 58 L288 38 L298 82 Z" fill="#fbbf24" fillOpacity="0.25" stroke="#fde047" strokeOpacity="0.78" strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="218" y="88" width="76" height="8" rx="2" fill="#22d3ee" fillOpacity="0.3" stroke="#67e8f9" strokeOpacity="0.7" strokeWidth="1.2" />
            <path d="M180 120 L256 60 L320 120 M160 0 L256 60 L320 8" stroke="#fde047" strokeOpacity="0.2" strokeWidth="1.2" />
            <circle cx="256" cy="26" r="3.5" fill="#ffffff" />
          </>
        );

      case 'havana_cigar_lounge':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.44" />
                <stop offset="100%" stopColor="#292524" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g fill={`url(#${gA})`}>
              <polygon points="150,0 184,0 108,120 74,120" />
              <polygon points="204,0 238,0 162,120 128,120" />
              <polygon points="258,0 292,0 216,120 182,120" />
            </g>
            <path d="M266 108 C248 80 284 56 262 28 C252 16 268 6 286 4" stroke="#fed7aa" strokeOpacity="0.4" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M12 104 Q48 76 86 108 M28 96 Q56 62 94 82" stroke="#d97706" strokeOpacity="0.34" strokeWidth="1.5" strokeLinecap="round" />
          </>
        );

      case 'rotterdam_container_yard':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points="224,14 176,120 272,120" fill={`url(#${gA})`} />
            <g stroke="#7dd3fc" strokeOpacity="0.48" strokeWidth="1.3">
              <rect x="190" y="84" width="44" height="22" fill="#0c4a6e" fillOpacity="0.52" />
              <rect x="238" y="84" width="44" height="22" fill="#1e293b" fillOpacity="0.62" />
              <rect x="212" y="60" width="48" height="22" fill="#0369a1" fillOpacity="0.48" />
              <rect x="264" y="60" width="40" height="22" fill="#334155" fillOpacity="0.52" />
            </g>
            <path d="M180 18 H308 M224 18 V58 M284 18 V58" stroke="#bae6fd" strokeOpacity="0.46" strokeWidth="1.6" />
            <circle cx="224" cy="14" r="3.5" fill="#e0f2fe" />
          </>
        );

      case 'narco_sub_abyss':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="78%" cy="54%" r="52%">
                <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#042f2e" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M248 60 L294 22 A52 52 0 0 1 298 78 Z" fill="#2dd4bf" fillOpacity="0.25" />
            <g stroke="#5eead4" strokeOpacity="0.38" strokeWidth="1.2">
              <circle cx="248" cy="60" r="46" strokeDasharray="4 4" />
              <circle cx="248" cy="60" r="28" />
            </g>
            <path d="M174 74 C174 62 198 56 236 56 C274 56 296 62 296 74 C296 84 274 88 236 88 C198 88 174 84 174 74 Z" fill="#0f172a" fillOpacity="0.7" stroke="#2dd4bf" strokeOpacity="0.68" strokeWidth="1.5" />
            <path d="M224 56 V40 H248 V56 M236 40 V28 H246" stroke="#99f6e4" strokeOpacity="0.72" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="212" cy="72" r="2.8" fill="#5eead4" />
            <circle cx="236" cy="72" r="2.8" fill="#5eead4" />
            <circle cx="260" cy="72" r="2.8" fill="#5eead4" />
          </>
        );

      case 'swiss_bullion_chamber':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#78350f" stopOpacity="0.4" />
                <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#fef08a" stopOpacity="0.26" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#fde047" strokeOpacity="0.42" strokeWidth="1.4">
              <rect x="196" y="10" width="108" height="100" rx="54" />
              <rect x="210" y="22" width="80" height="88" rx="40" />
              <rect x="224" y="34" width="52" height="76" rx="26" />
            </g>
            <g fill="#fbbf24" fillOpacity="0.38" stroke="#fef3c7" strokeOpacity="0.65" strokeWidth="1">
              <polygon points="222,102 232,88 268,88 278,102" />
              <polygon points="232,88 240,76 260,76 268,88" />
              <polygon points="240,76 246,66 254,66 260,76" />
            </g>
          </>
        );

      case 'fbi_wiretap_matrix':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.12" />
                <stop offset="50%" stopColor="#34d399" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.22" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <path d="M0 60 H42 L54 44 L66 78 L78 26 L92 92 L106 38 L118 74 L132 54 H176 L190 22 L204 98 L218 32 L232 84 L244 48 L256 68 L268 58 H320" stroke="#34d399" strokeOpacity="0.72" strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M0 60 H320" stroke="#a7f3d0" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="4 4" />
            <g stroke="#10b981" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="3 5">
              <line x1="210" y1="6" x2="210" y2="114" />
              <line x1="252" y1="6" x2="252" y2="114" />
              <line x1="286" y1="6" x2="286" y2="114" />
            </g>
            <circle cx="190" cy="22" r="3.2" fill="#a7f3d0" />
            <circle cx="204" cy="98" r="3.2" fill="#34d399" />
          </>
        );

      case 'blood_pact_cathedral':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="78%" cy="50%" r="48%">
                <stop offset="0%" stopColor="#fb7185" stopOpacity="0.48" />
                <stop offset="55%" stopColor="#9f1239" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#fde68a" strokeOpacity="0.56" strokeWidth="1.4">
              <circle cx="250" cy="60" r="44" />
              <circle cx="250" cy="60" r="30" stroke="#fb7185" strokeOpacity="0.62" />
              <circle cx="250" cy="60" r="12" fill="#e11d48" fillOpacity="0.48" />
              <line x1="250" y1="16" x2="250" y2="104" />
              <line x1="206" y1="60" x2="294" y2="60" />
              <line x1="219" y1="29" x2="281" y2="91" />
              <line x1="281" y1="29" x2="219" y2="91" />
            </g>
            <circle cx="250" cy="23" r="4.5" fill="#f43f5e" fillOpacity="0.6" stroke="#fde047" strokeWidth="1" />
            <circle cx="250" cy="97" r="4.5" fill="#f43f5e" fillOpacity="0.6" stroke="#fde047" strokeWidth="1" />
            <circle cx="213" cy="60" r="4.5" fill="#f43f5e" fillOpacity="0.6" stroke="#fde047" strokeWidth="1" />
            <circle cx="287" cy="60" r="4.5" fill="#f43f5e" fillOpacity="0.6" stroke="#fde047" strokeWidth="1" />
          </>
        );

      case 'cyber_tokyo_penthouse':
        return (
          <>
            <defs>
              <linearGradient id={gA} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ec4899" stopOpacity="0.38" />
                <stop offset="50%" stopColor="#312e81" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.42" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#e2e8f0" strokeOpacity="0.22" strokeWidth="2.4">
              <line x1="108" y1="0" x2="108" y2="120" />
              <line x1="214" y1="0" x2="214" y2="120" />
              <line x1="0" y1="78" x2="320" y2="78" />
            </g>
            <g>
              <circle cx="242" cy="34" r="14" fill="#f472b6" fillOpacity="0.32" />
              <circle cx="278" cy="48" r="18" fill="#22d3ee" fillOpacity="0.32" />
              <circle cx="256" cy="86" r="12" fill="#e879f9" fillOpacity="0.34" />
              <circle cx="176" cy="42" r="10" fill="#38bdf8" fillOpacity="0.28" />
              <circle cx="146" cy="96" r="8" fill="#f43f5e" fillOpacity="0.3" />
              <circle cx="298" cy="24" r="6" fill="#fbcfe8" fillOpacity="0.56" />
            </g>
            <g stroke="#cffafe" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round">
              <line x1="230" y1="12" x2="226" y2="28" />
              <line x1="268" y1="16" x2="264" y2="34" />
              <line x1="192" y1="54" x2="188" y2="70" />
            </g>
          </>
        );

      case 'mythic_disorder_crown':
        return (
          <>
            <defs>
              <radialGradient id={gA} cx="76%" cy="50%" r="54%">
                <stop offset="0%" stopColor="#fde047" stopOpacity="0.56" />
                <stop offset="48%" stopColor="#e11d48" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#3b0764" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={gC} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>
            </defs>
            <rect width="320" height="120" fill={`url(#${gA})`} />
            <g stroke="#fde047" strokeOpacity="0.3" strokeWidth="1.2">
              <line x1="250" y1="60" x2="164" y2="8" />
              <line x1="250" y1="60" x2="152" y2="60" />
              <line x1="250" y1="60" x2="164" y2="112" />
              <line x1="250" y1="60" x2="250" y2="2" />
              <line x1="250" y1="60" x2="318" y2="16" />
              <line x1="250" y1="60" x2="318" y2="104" />
            </g>
            <path d="M214 78 L222 36 L240 54 L250 22 L260 54 L278 36 L286 78 Z" fill={`url(#${gC})`} fillOpacity="0.36" stroke="#fef08a" strokeWidth="1.9" strokeLinejoin="round" />
            <polygon points="250,84 264,96 250,108 236,96" fill="#e11d48" fillOpacity="0.58" stroke="#fde047" strokeWidth="1.4" />
            <circle cx="250" cy="22" r="3.6" fill="#ffffff" />
          </>
        );

      default:
        return (
          <circle cx="260" cy="60" r="38" stroke="#fbbf24" strokeOpacity="0.25" strokeWidth="1.5" />
        );
    }
  };

  const scrimClass =
    variant === 'card'
      ? 'bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent'
      : variant === 'compact'
      ? 'bg-gradient-to-t from-zinc-950/70 via-zinc-950/18 to-transparent'
      : variant === 'bar'
      ? 'bg-gradient-to-r from-zinc-950/75 via-zinc-950/30 to-zinc-950/15'
      : 'bg-gradient-to-r from-zinc-950/68 via-zinc-950/28 to-zinc-950/52';

  return (
    <div
      data-banner-backdrop={bannerId}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden z-0 select-none ${className}`}
    >
      <svg
        viewBox="0 0 320 120"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        data-banner-art={bannerId}
        className="w-full h-full object-cover"
      >
        {renderScene()}
      </svg>
      <div className={`absolute inset-0 ${scrimClass}`} />
    </div>
  );
};
