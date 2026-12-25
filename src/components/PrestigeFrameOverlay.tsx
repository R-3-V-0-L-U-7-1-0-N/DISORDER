import React, { useId } from 'react';
import { ProfileFrameItem } from '../data/profileCatalog';

interface PrestigeFrameOverlayProps {
  frame: ProfileFrameItem;
  compact?: boolean;
}

export const PrestigeFrameOverlay: React.FC<PrestigeFrameOverlayProps> = ({
  frame,
  compact = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const gMain = `blf-m-${uid}`;
  const gAcc = `blf-a-${uid}`;
  const p = frame.primaryHex;
  const s = frame.secondaryHex;

  const animClass =
    frame.animation === 'shimmer'
      ? 'bl-frame-shimmer'
      : frame.animation === 'ember'
      ? 'bl-frame-ember'
      : frame.animation === 'prism'
      ? 'bl-frame-prism'
      : frame.animation === 'pulse'
      ? 'bl-frame-pulse'
      : '';

  const renderArtwork = () => {
    switch (frame.id) {
      case 'obsidian_matte':
        /* 01: Art-Deco stepped obsidian titanium bevel with 4 cardinal diamond clasps */
        return (
          <>
            <polygon
              points="14,3 86,3 97,14 97,86 86,97 14,97 3,86 3,14"
              stroke={`url(#${gMain})`}
              strokeWidth="4.2"
              strokeLinejoin="miter"
            />
            <polygon
              points="18,8 82,8 92,18 92,82 82,92 18,92 8,82 8,18"
              stroke="#a1a1aa"
              strokeWidth="1.2"
              opacity="0.7"
            />
            {!compact && (
              <>
                <polygon points="50,0.5 55,5.5 50,10.5 45,5.5" fill="#d4d4d8" stroke="#18181b" strokeWidth="1" />
                <polygon points="50,89.5 55,94.5 50,99.5 45,94.5" fill="#d4d4d8" stroke="#18181b" strokeWidth="1" />
                <polygon points="0.5,50 5.5,45 10.5,50 5.5,55" fill="#d4d4d8" stroke="#18181b" strokeWidth="1" />
                <polygon points="89.5,50 94.5,45 99.5,50 94.5,55" fill="#d4d4d8" stroke="#18181b" strokeWidth="1" />
              </>
            )}
          </>
        );

      case 'noir_brass':
        /* 02: Riveted antique brass vault frame with corner plates, mini gears & spades */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="7" stroke={`url(#${gMain})`} strokeWidth="5.2" />
            <rect x="9.5" y="9.5" width="81" height="81" rx="4" stroke="#451a03" strokeWidth="1.3" opacity="0.85" />
            <path d="M3 20V5A2 2 0 0 1 5 3H20L14 14Z" fill={`url(#${gMain})`} stroke="#451a03" strokeWidth="1" />
            <path d="M97 20V5A2 2 0 0 0 95 3H80L86 14Z" fill={`url(#${gMain})`} stroke="#451a03" strokeWidth="1" />
            <path d="M3 80V95A2 2 0 0 0 5 97H20L14 86Z" fill={`url(#${gMain})`} stroke="#451a03" strokeWidth="1" />
            <path d="M97 80V95A2 2 0 0 1 95 97H80L86 86Z" fill={`url(#${gMain})`} stroke="#451a03" strokeWidth="1" />
            {!compact && (
              <>
                <circle cx="9.5" cy="9.5" r="2.2" fill="#451a03" />
                <circle cx="90.5" cy="9.5" r="2.2" fill="#451a03" />
                <circle cx="9.5" cy="90.5" r="2.2" fill="#451a03" />
                <circle cx="90.5" cy="90.5" r="2.2" fill="#451a03" />
                <circle cx="50" cy="4" r="2.3" fill="#fde68a" stroke="#451a03" strokeWidth="0.9" />
                <circle cx="50" cy="96" r="2.3" fill="#fde68a" stroke="#451a03" strokeWidth="0.9" />
              </>
            )}
          </>
        );

      case 'velvet_ledger':
        /* 03: Bookbinding crimson-velvet leather frame with gold double hairlines & stitched corners */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="6" stroke={`url(#${gMain})`} strokeWidth="4.6" />
            <rect x="8.5" y="8.5" width="83" height="83" rx="3" stroke={s} strokeWidth="1.2" strokeDasharray="3 2" />
            <path d="M4 18V6H18" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M96 18V6H82" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M4 82V94H18" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M96 82V94H82" stroke={s} strokeWidth="3.2" strokeLinecap="round" />
            {!compact && (
              <>
                <circle cx="50" cy="5.5" r="3.5" fill="#9f1239" stroke={s} strokeWidth="1.2" />
                <circle cx="50" cy="94.5" r="2.5" fill={s} />
              </>
            )}
          </>
        );

      case 'steel_vault':
        /* 04: Zurich Swiss bank octagonal vault bezel with heavy bolted lugs */
        return (
          <>
            <polygon
              points="15,3.5 85,3.5 96.5,15 96.5,85 85,96.5 15,96.5 3.5,85 3.5,15"
              stroke={`url(#${gMain})`}
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <polygon
              points="18,8.5 82,8.5 91.5,18 91.5,82 82,91.5 18,91.5 8.5,82 8.5,18"
              stroke="#1e293b"
              strokeWidth="1.4"
            />
            {!compact && (
              <>
                {[
                  [17, 6],
                  [83, 6],
                  [94, 17],
                  [94, 83],
                  [83, 94],
                  [17, 94],
                  [6, 83],
                  [6, 17],
                ].map(([cx, cy], i) => (
                  <circle key={i} cx={cx} cy={cy} r="2.3" fill={s} stroke="#0f172a" strokeWidth="1" />
                ))}
              </>
            )}
          </>
        );

      case 'art_deco_gilt':
        /* 05: 1920s Gatsby stepped Art Deco gold geometry with corner sunbursts */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" stroke={`url(#${gMain})`} strokeWidth="3.2" />
            <rect x="8.5" y="8.5" width="83" height="83" stroke={p} strokeWidth="1.1" opacity="0.8" />
            <path d="M4 22L22 4M4 15L15 4M78 4L96 22M85 4L96 15" stroke={p} strokeWidth="1.8" />
            <path d="M4 78L22 96M4 85L15 96M78 96L96 78M85 96L96 85" stroke={p} strokeWidth="1.8" />
            {!compact && (
              <>
                <path d="M40 4L50 1L60 4L50 9Z" fill={p} />
                <path d="M40 96L50 99L60 96L50 91Z" fill={p} />
              </>
            )}
          </>
        );

      case 'smuggler_compass':
        /* 06: Maritime brass compass ring with 4 cardinal needles & engraved degree ticks */
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="4.2" />
            <circle cx="50" cy="50" r="42" stroke={s} strokeWidth="1.1" strokeDasharray="2 4" opacity="0.9" />
            <polygon points="50,0 53.5,8.5 50,11 46.5,8.5" fill={s} stroke="#0c4a6e" strokeWidth="0.8" />
            <polygon points="50,100 53.5,91.5 50,89 46.5,91.5" fill={p} stroke="#0c4a6e" strokeWidth="0.8" />
            <polygon points="0,50 8.5,46.5 11,50 8.5,53.5" fill={p} stroke="#0c4a6e" strokeWidth="0.8" />
            <polygon points="100,50 91.5,46.5 89,50 91.5,53.5" fill={p} stroke="#0c4a6e" strokeWidth="0.8" />
          </>
        );

      case 'casino_spade':
        /* 07: High-roller black & gold table trim with 4 corner suit diamonds/spades */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="8" stroke={`url(#${gAcc})`} strokeWidth="4" />
            <rect x="8.5" y="8.5" width="83" height="83" rx="5" stroke={p} strokeWidth="1.4" />
            {!compact && (
              <>
                <polygon points="10,4 14,10 10,16 6,10" fill={p} stroke={s} strokeWidth="1" />
                <polygon points="90,4 94,10 90,16 86,10" fill={p} stroke={s} strokeWidth="1" />
                <polygon points="10,84 14,90 10,96 6,90" fill={p} stroke={s} strokeWidth="1" />
                <polygon points="90,84 94,90 90,96 86,90" fill={p} stroke={s} strokeWidth="1" />
                <path d="M50 1C47 5 44 7 44 9.5A3 3 0 0 0 50 10A3 3 0 0 0 56 9.5C56 7 53 5 50 1Z" fill={s} />
              </>
            )}
          </>
        );

      case 'midnight_neon':
        /* 08: Sleek Cyberpunk cyan & electric-blue tactical HUD corner brackets */
        return (
          <>
            <polygon
              points="14,4 86,4 96,14 96,86 86,96 14,96 4,86 4,14"
              stroke={s}
              strokeWidth="1.6"
              opacity="0.65"
            />
            <path d="M4 28V14L14 4H28" stroke={p} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M72 4H86L96 14V28" stroke={p} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M96 72V86L86 96H72" stroke={p} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M28 96H14L4 86V72" stroke={p} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {!compact && (
              <>
                <line x1="38" y1="4" x2="62" y2="4" stroke={p} strokeWidth="2.4" strokeLinecap="round" />
                <line x1="38" y1="96" x2="62" y2="96" stroke={p} strokeWidth="2.4" strokeLinecap="round" />
              </>
            )}
          </>
        );

      case 'silver_pinstripe':
        /* 09: Tailored platinum double frame with subtle diagonal suit corner accents */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="5" stroke={`url(#${gMain})`} strokeWidth="3.8" />
            <rect x="9" y="9" width="82" height="82" rx="2" stroke="#e4e4e7" strokeWidth="0.9" opacity="0.7" />
            <rect x="3" y="3" width="11" height="11" rx="2" fill="#27272a" stroke="#e4e4e7" strokeWidth="1.5" />
            <rect x="86" y="3" width="11" height="11" rx="2" fill="#27272a" stroke="#e4e4e7" strokeWidth="1.5" />
            <rect x="3" y="86" width="11" height="11" rx="2" fill="#27272a" stroke="#e4e4e7" strokeWidth="1.5" />
            <rect x="86" y="86" width="11" height="11" rx="2" fill="#27272a" stroke="#e4e4e7" strokeWidth="1.5" />
          </>
        );

      case 'mahogany_club':
        /* 10: Warm bronze & mahogany cigar-lounge inlaid frame with corner escutcheons */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="8" stroke={`url(#${gMain})`} strokeWidth="5.2" />
            <rect x="9" y="9" width="82" height="82" rx="5" stroke="#fcd34d" strokeWidth="1.1" opacity="0.65" />
            <path d="M12 4Q4 4 4 12M88 4Q96 4 96 12M4 88Q4 96 12 96M96 88Q96 96 88 96" stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" />
            {!compact && (
              <>
                <rect x="42" y="2" width="16" height="5" rx="2" fill="#fcd34d" stroke="#451a03" strokeWidth="1" />
                <rect x="42" y="93" width="16" height="5" rx="2" fill="#fcd34d" stroke="#451a03" strokeWidth="1" />
              </>
            )}
          </>
        );

      case 'ironman_emerald':
        /* 11 (Earned): Forged armored hexagonal shield frame with 6 glowing emerald gems */
        return (
          <>
            <polygon
              points="50,2 95,26 95,74 50,98 5,74 5,26"
              stroke={`url(#${gMain})`}
              strokeWidth="5.2"
              strokeLinejoin="miter"
            />
            <polygon
              points="50,7 90,28.5 90,71.5 50,93 10,71.5 10,28.5"
              stroke="#064e3b"
              strokeWidth="1.8"
            />
            {[
              [50, 3],
              [94, 26],
              [94, 74],
              [50, 97],
              [6, 74],
              [6, 26],
            ].map(([cx, cy], i) => (
              <polygon
                key={i}
                points={`${cx},${cy - 4.2} ${cx + 3.6},${cy} ${cx},${cy + 4.2} ${cx - 3.6},${cy}`}
                fill="#6ee7b7"
                stroke="#064e3b"
                strokeWidth="1.2"
              />
            ))}
          </>
        );

      case 'godfather_gold':
        /* 12 (Earned): Opulent baroque 24K gold scroll frame topped with sculpted crown */
        return (
          <>
            <rect x="5" y="7" width="90" height="88" rx="6" stroke={`url(#${gMain})`} strokeWidth="4.8" />
            <rect x="9.5" y="11.5" width="81" height="79" rx="3" stroke="#fef08a" strokeWidth="1.1" opacity="0.8" />
            {/* Top sculpted Commission Crown */}
            <path
              d="M35 10L38 1.5L44.5 6.5L50 0.5L55.5 6.5L62 1.5L65 10Z"
              fill={`url(#${gMain})`}
              stroke="#78350f"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {!compact && (
              <>
                <circle cx="50" cy="6.5" r="1.6" fill="#dc2626" />
                <path d="M6 22C1.5 17 2 10 8 7M94 22C98.5 17 98 10 92 7" stroke="#fcd34d" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M6 80C1.5 85 2 92 8 95M94 80C98.5 85 98 92 92 95" stroke="#fcd34d" strokeWidth="2.4" strokeLinecap="round" />
              </>
            )}
          </>
        );

      case 'ghost_silver':
        /* 13 (Earned): Razor-sharp phantom silver-teal frame with diagonal stiletto blades */
        return (
          <>
            <polygon
              points="14,4 86,4 96,14 96,86 86,96 14,96 4,86 4,14"
              stroke={`url(#${gMain})`}
              strokeWidth="3.6"
            />
            <path d="M2 18L18 2M82 2L98 18M98 82L82 98M18 98L2 82" stroke="#f4f4f5" strokeWidth="3" strokeLinecap="round" />
            {!compact && (
              <>
                <path d="M40 4L50 0.5L60 4" stroke="#5eead4" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M40 96L50 99.5L60 96" stroke="#5eead4" strokeWidth="2.2" strokeLinecap="round" />
              </>
            )}
          </>
        );

      case 'cartel_chains':
        /* 14 (Earned): Forged warlord iron links with crimson war studs & jagged corner spikes */
        return (
          <>
            <polygon
              points="14,4 86,4 96,14 96,86 86,96 14,96 4,86 4,14"
              stroke="#52525b"
              strokeWidth="5.4"
              strokeDasharray="8 3"
            />
            <polygon
              points="15,6 85,6 94,15 94,85 85,94 15,94 6,85 6,15"
              stroke={p}
              strokeWidth="1.8"
            />
            <polygon points="3,3 14,5 5,14" fill={p} />
            <polygon points="97,3 86,5 95,14" fill={p} />
            <polygon points="3,97 14,95 5,86" fill={p} />
            <polygon points="97,97 86,95 95,86" fill={p} />
          </>
        );

      case 'monopoly_crest':
        /* 15 (Earned): Sovereign coin medallion circle with scalloped gold milling & top scales */
        return (
          <>
            <circle cx="50" cy="50" r="46.5" stroke={`url(#${gMain})`} strokeWidth="4.6" />
            <circle cx="50" cy="50" r="41.8" stroke="#fef08a" strokeWidth="1.5" strokeDasharray="3 2.5" />
            <polygon points="50,0.5 55,6.5 50,11 45,6.5" fill="#fde047" stroke="#713f12" strokeWidth="1" />
            <polygon points="50,89 55,93.5 50,99.5 45,93.5" fill="#fde047" stroke="#713f12" strokeWidth="1" />
          </>
        );

      case 'sovereign_obsidian':
        /* 16 (Earned R10): Mythic obsidian-gold hexagonal crown bezel with winged apex */
        return (
          <>
            <polygon points="50,3 94,26 94,74 50,97 6,74 6,26" stroke="#18181b" strokeWidth="6.4" />
            <polygon points="50,3 94,26 94,74 50,97 6,74 6,26" stroke={`url(#${gMain})`} strokeWidth="3.2" />
            <path d="M34 11L50 1L66 11L50 7.5Z" fill="#fcd34d" stroke="#78350f" strokeWidth="1" />
            <polygon points="50,90 55,95 50,99.5 45,95" fill="#f5b942" />
          </>
        );

      case 'crimson_ember':
        /* 17 (Premium): Dark forged iron split by molten ruby veins & glowing flame corners */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="6" stroke="#27272a" strokeWidth="6" />
            <rect x="4" y="4" width="92" height="92" rx="6" stroke={`url(#${gMain})`} strokeWidth="2.8" />
            <path d="M4 30L10 22L5 12L15 8L24 3" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M96 30L90 22L95 12L85 8L76 3" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 70L10 78L5 88L15 92L24 97" stroke="#f43f5e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M96 70L90 78L95 88L85 92L76 97" stroke="#fb923c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            {!compact && (
              <>
                <circle cx="14" cy="14" r="2.2" fill="#fde047" />
                <circle cx="86" cy="86" r="2.2" fill="#fde047" />
                <circle cx="86" cy="14" r="1.8" fill="#fb7185" />
                <circle cx="14" cy="86" r="1.8" fill="#fb7185" />
              </>
            )}
          </>
        );

      case 'holo_prism':
        /* 18 (Premium): Iridescent cyber-crystal bevel brackets & floating holo shards */
        return (
          <>
            <polygon
              points="15,4 85,4 96,15 96,85 85,96 15,96 4,85 4,15"
              stroke={`url(#${gMain})`}
              strokeWidth="4.2"
            />
            <polygon
              points="18,8.5 82,8.5 91.5,18 91.5,82 82,91.5 18,91.5 8.5,82 8.5,18"
              stroke="#e0f2fe"
              strokeWidth="1.1"
              opacity="0.75"
            />
            {!compact && (
              <>
                <polygon points="8,1 14,7 8,13 2,7" fill="#38bdf8" stroke="#f0f9ff" strokeWidth="0.9" />
                <polygon points="92,1 98,7 92,13 86,7" fill="#c084fc" stroke="#f0f9ff" strokeWidth="0.9" />
                <polygon points="8,87 14,93 8,99 2,93" fill="#c084fc" stroke="#f0f9ff" strokeWidth="0.9" />
                <polygon points="92,87 98,93 92,99 86,93" fill="#38bdf8" stroke="#f0f9ff" strokeWidth="0.9" />
              </>
            )}
          </>
        );

      case 'liquid_gold_24k':
        /* 19 (Premium): Solid 24K liquid gold double baroque bezel with corner diamonds */
        return (
          <>
            <rect x="3.5" y="3.5" width="93" height="93" rx="7" stroke={`url(#${gMain})`} strokeWidth="5.4" />
            <rect x="9" y="9" width="82" height="82" rx="4" stroke="#fef9c3" strokeWidth="1.4" />
            <polygon points="50,0.5 57,5.5 50,10.5 43,5.5" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
            <polygon points="50,89.5 57,94.5 50,99.5 43,94.5" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
            {!compact && (
              <>
                <polygon points="8,8 14,4 14,14 4,14" fill="#fde047" />
                <polygon points="92,8 86,4 86,14 96,14" fill="#fde047" />
                <polygon points="8,92 14,96 14,86 4,86" fill="#fde047" />
                <polygon points="92,92 86,96 86,86 96,86" fill="#fde047" />
              </>
            )}
          </>
        );

      case 'blood_ruby_crown':
        /* 20 (Premium): Imperial heraldic shield cut with blood ruby apex & crossed gold guards */
        return (
          <>
            <polygon
              points="10,4 90,4 96,18 92,62 50,97 8,62 4,18"
              stroke={`url(#${gMain})`}
              strokeWidth="4.8"
              strokeLinejoin="round"
            />
            <polygon
              points="14,8.5 86,8.5 91,20 87.5,59.5 50,92 12.5,59.5 9,20"
              stroke={s}
              strokeWidth="1.4"
            />
            <polygon points="50,0.5 56,7 50,14 44,7" fill="#e11d48" stroke="#fde047" strokeWidth="1.3" />
          </>
        );

      case 'emerald_viper':
        /* 21 (Premium): Twin sculpted golden-emerald coiled serpent arcs around circular ring */
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="4.8" />
            <path d="M16 18C28 6 72 6 84 18" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M16 82C28 94 72 94 84 82" stroke="#34d399" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="50" cy="4.5" r="3.4" fill="#10b981" stroke="#fde047" strokeWidth="1.2" />
            <circle cx="50" cy="95.5" r="3.4" fill="#10b981" stroke="#fde047" strokeWidth="1.2" />
          </>
        );

      case 'cyber_circuit':
        /* 22 (Premium): Hexagonal neon neural matrix with luminous PCB corner nodes */
        return (
          <>
            <polygon points="50,2.5 94.5,26 94.5,74 50,97.5 5.5,74 5.5,26" stroke={`url(#${gMain})`} strokeWidth="4.4" />
            <polygon points="50,8 89.5,29 89.5,71 50,92 10.5,71 10.5,29" stroke={s} strokeWidth="1.4" strokeDasharray="6 3" />
            {[
              [50, 3],
              [94, 26],
              [94, 74],
              [50, 97],
              [6, 74],
              [6, 26],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="3" fill="#09090f" stroke={p} strokeWidth="2" />
            ))}
          </>
        );

      case 'venetian_baroque':
        /* 23 (Premium): Ornate Venetian gold masquerade scrolls inlaid with crimson & pearl studs */
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="9" stroke={`url(#${gMain})`} strokeWidth="4.8" />
            <rect x="8.5" y="8.5" width="83" height="83" rx="6" stroke="#9f1239" strokeWidth="1.8" />
            <path d="M16 4C22 10 30 2 36 4M64 4C70 2 78 10 84 4" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M16 96C22 90 30 98 36 96M64 96C70 98 78 90 84 96" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round" />
            {!compact && (
              <>
                <circle cx="8" cy="8" r="2.6" fill="#fef2f2" stroke="#b45309" strokeWidth="1" />
                <circle cx="92" cy="8" r="2.6" fill="#fef2f2" stroke="#b45309" strokeWidth="1" />
                <circle cx="8" cy="92" r="2.6" fill="#fef2f2" stroke="#b45309" strokeWidth="1" />
                <circle cx="92" cy="92" r="2.6" fill="#fef2f2" stroke="#b45309" strokeWidth="1" />
              </>
            )}
          </>
        );

      case 'armorer_tungsten':
        return (
          <>
            <polygon points="15,3 85,3 97,15 97,85 85,97 15,97 3,85 3,15" stroke="#09090b" strokeWidth="8.2" strokeLinejoin="round" opacity="0.88" />
            <polygon points="16,4 84,4 96,16 96,84 84,96 16,96 4,84 4,16" stroke={`url(#${gMain})`} strokeWidth="5.4" strokeLinejoin="round" />
            <polygon points="20,9.5 80,9.5 90.5,20 90.5,80 80,90.5 20,90.5 9.5,80 9.5,20" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="6 3" opacity="0.85" />
            <rect x="43" y="0.5" width="14" height="5.5" rx="1.5" fill={`url(#${gAcc})`} stroke="#09090b" strokeWidth="0.9" />
            <rect x="43" y="94" width="14" height="5.5" rx="1.5" fill={`url(#${gAcc})`} stroke="#09090b" strokeWidth="0.9" />
            <circle cx="15" cy="15" r="2.1" fill="#e2e8f0" stroke="#09090b" strokeWidth="0.7" />
            <circle cx="85" cy="15" r="2.1" fill="#e2e8f0" stroke="#09090b" strokeWidth="0.7" />
            <circle cx="15" cy="85" r="2.1" fill="#e2e8f0" stroke="#09090b" strokeWidth="0.7" />
            <circle cx="85" cy="85" r="2.1" fill="#e2e8f0" stroke="#09090b" strokeWidth="0.7" />
          </>
        );

      case 'lombard_vault_ring':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.4" opacity="0.88" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.6" />
            <circle cx="50" cy="50" r="41" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.85" />
            <circle cx="50" cy="50" r="39" stroke="#fef3c7" strokeWidth="0.6" opacity="0.45" />
            <polygon points="50,0.5 56,8 50,15 44,8" fill={`url(#${gMain})`} stroke="#fffbeb" strokeWidth="1" />
            <circle cx="7" cy="50" r="3.2" fill="#38bdf8" stroke="#09090b" strokeWidth="1" />
            <circle cx="93" cy="50" r="3.2" fill="#38bdf8" stroke="#09090b" strokeWidth="1" />
            <rect x="44" y="91.5" width="12" height="6.5" rx="2" fill={`url(#${gAcc})`} stroke="#09090b" strokeWidth="0.9" />
          </>
        );

      case 'red_wedding_crest':
        return (
          <>
            <path d="M50 3 L92 14 V56 C92 78 73 91 50 97 C27 91 8 78 8 56 V14 Z" stroke="#09090b" strokeWidth="8.2" strokeLinejoin="round" opacity="0.88" />
            <path d="M50 3 L92 14 V56 C92 78 73 91 50 97 C27 91 8 78 8 56 V14 Z" stroke={`url(#${gMain})`} strokeWidth="5.5" strokeLinejoin="round" />
            <path d="M50 9.5 L86 19.5 V55 C86 73 70 84.5 50 90 C30 84.5 14 73 14 55 V19.5 Z" stroke="#fbbf24" strokeWidth="1.3" opacity="0.85" />
            <polygon points="50,-0.5 56.5,9 50,16.5 43.5,9" fill="#be123c" stroke="#fde68a" strokeWidth="1.3" />
            <polygon points="50,3 53,9 50,13 47,9" fill="#fda4af" opacity="0.7" />
            <circle cx="13" cy="18" r="2.8" fill="#fde047" stroke="#450a0a" strokeWidth="0.9" />
            <circle cx="87" cy="18" r="2.8" fill="#fde047" stroke="#450a0a" strokeWidth="0.9" />
          </>
        );

      case 'lab_crystal_hex':
        return (
          <>
            <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" stroke="#09090b" strokeWidth="8.2" strokeLinejoin="round" opacity="0.88" />
            <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" stroke={`url(#${gMain})`} strokeWidth="5.4" strokeLinejoin="round" />
            <polygon points="50,9.5 85.5,29 85.5,71 50,90.5 14.5,71 14.5,29" stroke={s} strokeWidth="1.3" opacity="0.85" />
            <polygon points="50,0 54.5,5.5 50,11 45.5,5.5" fill="#67e8f9" stroke="#ecfeff" strokeWidth="1" />
            <circle cx="92" cy="26" r="2.8" fill="#34d399" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="8" cy="26" r="2.8" fill="#34d399" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="50" cy="96" r="3" fill="#67e8f9" stroke="#09090b" strokeWidth="0.9" />
          </>
        );

      case 'grand_symmetry_halo':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.4" opacity="0.88" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.5" />
            <circle cx="50" cy="50" r="41" stroke="#34d399" strokeWidth="1.4" strokeDasharray="8 4" />
            <circle cx="50" cy="50" r="38.8" stroke="#fef08a" strokeWidth="0.7" opacity="0.5" />
            <polygon points="50,0 56.5,8 50,15.5 43.5,8" fill="#fde047" stroke="#ffffff" strokeWidth="1" />
            <polygon points="50,84.5 55.5,92 50,100 44.5,92" fill="#34d399" stroke="#fde047" strokeWidth="1" />
            <polygon points="0,50 8,44.5 14.5,50 8,55.5" fill="#fde047" stroke="#09090b" strokeWidth="0.8" />
            <polygon points="100,50 92,44.5 85.5,50 92,55.5" fill="#fde047" stroke="#09090b" strokeWidth="0.8" />
          </>
        );

      case 'sovereign_aurora_crown':
        return (
          <>
            <path d="M50 3 L93 15 V56 C93 79 74 92 50 98 C26 92 7 79 7 56 V15 Z" stroke="#09090b" strokeWidth="8.6" strokeLinejoin="round" opacity="0.88" />
            <path d="M50 3 L93 15 V56 C93 79 74 92 50 98 C26 92 7 79 7 56 V15 Z" stroke={`url(#${gMain})`} strokeWidth="5.8" strokeLinejoin="round" />
            <path d="M50 10 L86 20 V55 C86 73 70 84.5 50 90 C30 84.5 14 73 14 55 V20 Z" stroke="#67e8f9" strokeWidth="1.1" opacity="0.75" />
            <path d="M35 10 L42.5 2 L50 8.5 L57.5 2 L65 10 Z" fill="#fde047" stroke="#f5d0fe" strokeWidth="1.1" strokeLinejoin="round" />
            <circle cx="9" cy="36" r="2.8" fill="#67e8f9" stroke="#09090b" strokeWidth="0.9" />
            <circle cx="91" cy="36" r="2.8" fill="#67e8f9" stroke="#09090b" strokeWidth="0.9" />
            <polygon points="50,88.5 55.5,95 50,100.5 44.5,95" fill="#e879f9" stroke="#ffffff" strokeWidth="1" />
          </>
        );

      case 'harbor_iron_ring':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.2" opacity="0.88" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.2" />
            <circle cx="50" cy="50" r="40.8" stroke={s} strokeWidth="1.4" strokeDasharray="6 4" />
            <circle cx="50" cy="4.5" r="3.2" fill={p} stroke="#09090b" strokeWidth="1" />
            <circle cx="50" cy="95.5" r="3.2" fill={p} stroke="#09090b" strokeWidth="1" />
            <circle cx="4.5" cy="50" r="3.2" fill={p} stroke="#09090b" strokeWidth="1" />
            <circle cx="95.5" cy="50" r="3.2" fill={p} stroke="#09090b" strokeWidth="1" />
          </>
        );

      case 'velvet_satin_bezel':
        return (
          <>
            <rect x="4" y="4" width="92" height="92" rx="11" stroke="#09090b" strokeWidth="8" opacity="0.88" />
            <rect x="4" y="4" width="92" height="92" rx="11" stroke={`url(#${gMain})`} strokeWidth="5.2" />
            <rect x="9.5" y="9.5" width="81" height="81" rx="7" stroke={s} strokeWidth="1.3" opacity="0.85" />
            <polygon points="50,1 55.5,6.5 50,12 44.5,6.5" fill="#f5d0fe" stroke="#581c87" strokeWidth="0.9" />
            <polygon points="50,88 55.5,93.5 50,99 44.5,93.5" fill="#f43f5e" stroke="#4c0519" strokeWidth="0.9" />
          </>
        );

      case 'courtroom_scales_frame':
        return (
          <>
            <polygon points="15,4 85,4 96,15 96,85 85,96 15,96 4,85 4,15" stroke="#09090b" strokeWidth="8.2" strokeLinejoin="round" opacity="0.88" />
            <polygon points="15,4 85,4 96,15 96,85 85,96 15,96 4,85 4,15" stroke={`url(#${gMain})`} strokeWidth="5.3" strokeLinejoin="round" />
            <polygon points="19.5,9.5 80.5,9.5 90.5,19.5 90.5,80.5 80.5,90.5 19.5,90.5 9.5,80.5 9.5,19.5" stroke={s} strokeWidth="1.3" />
            <polygon points="50,0 56.5,7 50,13.5 43.5,7" fill="#fbbf24" stroke="#ffffff" strokeWidth="0.9" />
            <circle cx="12" cy="12" r="2.7" fill="#c084fc" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="88" cy="12" r="2.7" fill="#c084fc" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="12" cy="88" r="2.7" fill="#fbbf24" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="88" cy="88" r="2.7" fill="#fbbf24" stroke="#09090b" strokeWidth="0.8" />
          </>
        );

      case 'blood_pact_ring':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.4" opacity="0.88" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.5" />
            <circle cx="50" cy="50" r="40.5" stroke="#fde047" strokeWidth="1.3" opacity="0.85" />
            <polygon points="50,-0.5 56.5,9 50,16.5 43.5,9" fill="#be123c" stroke="#fde047" strokeWidth="1.2" />
            <polygon points="50,83.5 55.5,91 50,99.5 44.5,91" fill="#be123c" stroke="#fde047" strokeWidth="1.1" />
          </>
        );

      case 'neon_shogun_hex':
        return (
          <>
            <polygon points="50,3 93,26 93,74 50,97 7,74 7,26" stroke="#09090b" strokeWidth="8.4" strokeLinejoin="round" opacity="0.88" />
            <polygon points="50,3 93,26 93,74 50,97 7,74 7,26" stroke={`url(#${gMain})`} strokeWidth="5.5" strokeLinejoin="round" />
            <polygon points="50,9.5 86.5,29 86.5,71 50,90.5 13.5,71 13.5,29" stroke="#f43f5e" strokeWidth="1.4" strokeDasharray="7 3" />
            <polygon points="50,0 56.5,7 50,14 43.5,7" fill="#22d3ee" stroke="#ffffff" strokeWidth="1" />
            <circle cx="93" cy="26" r="2.9" fill="#f43f5e" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="7" cy="26" r="2.9" fill="#f43f5e" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="93" cy="74" r="2.9" fill="#22d3ee" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="7" cy="74" r="2.9" fill="#22d3ee" stroke="#09090b" strokeWidth="0.8" />
          </>
        );

      case 'disorder_mythic_halo':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.8" opacity="0.9" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.8" />
            <circle cx="50" cy="50" r="41" stroke="#67e8f9" strokeWidth="1.4" strokeDasharray="5 3" />
            <circle cx="50" cy="50" r="38.5" stroke="#fde047" strokeWidth="0.7" opacity="0.55" />
            <path d="M35 10 L42 2 L50 8 L58 2 L65 10 Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.1" strokeLinejoin="round" />
            <polygon points="50,86 56,93 50,100 44,93" fill="#e879f9" stroke="#fde047" strokeWidth="1.1" />
            <circle cx="4" cy="50" r="3.1" fill="#67e8f9" stroke="#09090b" strokeWidth="0.9" />
            <circle cx="96" cy="50" r="3.1" fill="#67e8f9" stroke="#09090b" strokeWidth="0.9" />
          </>
        );

      case 'mahogany_cigar_bezel':
        return (
          <>
            <polygon points="16,4 84,4 96,16 96,84 84,96 16,96 4,84 4,16" stroke="#09090b" strokeWidth="8.2" strokeLinejoin="round" opacity="0.88" />
            <polygon points="16,4 84,4 96,16 96,84 84,96 16,96 4,84 4,16" stroke={`url(#${gMain})`} strokeWidth="5.4" strokeLinejoin="round" />
            <polygon points="21,10 79,10 90,21 90,79 79,90 21,90 10,79 10,21" stroke="#fcd34d" strokeWidth="1.2" opacity="0.78" />
            <path d="M10 22 L22 10 M78 10 L90 22 M90 78 L78 90 M22 90 L10 78" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="50" cy="4.5" r="2.8" fill="#fbbf24" stroke="#451a03" strokeWidth="1" />
            <circle cx="50" cy="95.5" r="2.8" fill="#fbbf24" stroke="#451a03" strokeWidth="1" />
            <circle cx="4.5" cy="50" r="2.4" fill="#d97706" stroke="#09090b" strokeWidth="0.8" />
            <circle cx="95.5" cy="50" r="2.4" fill="#d97706" stroke="#09090b" strokeWidth="0.8" />
          </>
        );

      case 'armorer_kevlar_hex':
        return (
          <>
            <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" stroke="#09090b" strokeWidth="8.4" strokeLinejoin="round" opacity="0.88" />
            <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" stroke={`url(#${gMain})`} strokeWidth="5.6" strokeLinejoin="round" />
            <polygon points="50,10 85,29 85,71 50,90 15,71 15,29" stroke={s} strokeWidth="1.4" strokeDasharray="7 3" />
            <path d="M38 5 L50 1 L62 5 M38 95 L50 99 L62 95" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="89" y="44" width="6" height="12" rx="1.5" fill={`url(#${gAcc})`} stroke="#0f172a" strokeWidth="0.9" />
            <rect x="5" y="44" width="6" height="12" rx="1.5" fill={`url(#${gAcc})`} stroke="#0f172a" strokeWidth="0.9" />
          </>
        );

      case 'swiss_vault_gold_ring':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.6" opacity="0.9" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.6" />
            <circle cx="50" cy="50" r="40" stroke="#fef08a" strokeWidth="1.4" strokeDasharray="3 5" />
            <path d="M50 1 V11 M50 89 V99 M1 50 H11 M89 50 H99 M15 15 L22 22 M78 78 L85 85 M85 15 L78 22 M22 78 L15 85" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="50" cy="6" r="3.4" fill="#09090b" stroke="#fde047" strokeWidth="1.6" />
            <circle cx="50" cy="94" r="2.7" fill="#fbbf24" stroke="#09090b" strokeWidth="0.8" />
          </>
        );

      case 'biometric_red_scanner':
        return (
          <>
            <polygon points="15,4 85,4 96,15 96,85 85,96 15,96 4,85 4,15" stroke="#09090b" strokeWidth="7.8" strokeLinejoin="round" opacity="0.88" />
            <polygon points="15,4 85,4 96,15 96,85 85,96 15,96 4,85 4,15" stroke={`url(#${gMain})`} strokeWidth="4.8" strokeLinejoin="round" />
            <path d="M4 26 V15 L15 4 H26 M74 4 H85 L96 15 V26 M96 74 V85 L85 96 H74 M26 96 H15 L4 85 V74" stroke="#f43f5e" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="22" y1="8.5" x2="78" y2="8.5" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="4 3" />
            <line x1="22" y1="91.5" x2="78" y2="91.5" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="4 3" />
            <circle cx="50" cy="4" r="3" fill="#ef4444" stroke="#ffffff" strokeWidth="1" />
            <circle cx="50" cy="96" r="2.6" fill="#38bdf8" stroke="#09090b" strokeWidth="0.8" />
          </>
        );

      case 'benzene_99_hex':
        return (
          <>
            <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" stroke="#09090b" strokeWidth="8.2" strokeLinejoin="round" opacity="0.88" />
            <polygon points="50,3 92,26 92,74 50,97 8,74 8,26" stroke={`url(#${gMain})`} strokeWidth="5.4" strokeLinejoin="round" />
            <line x1="50" y1="10" x2="84" y2="29" stroke="#67e8f9" strokeWidth="1.8" />
            <line x1="84" y1="71" x2="50" y2="90" stroke="#34d399" strokeWidth="1.8" />
            <line x1="16" y1="29" x2="16" y2="71" stroke="#67e8f9" strokeWidth="1.8" />
            <circle cx="50" cy="3.5" r="3.4" fill="#cffafe" stroke="#06b6d4" strokeWidth="1.2" />
            <circle cx="92" cy="26" r="2.8" fill="#34d399" stroke="#09090b" strokeWidth="0.7" />
            <circle cx="92" cy="74" r="2.8" fill="#22d3ee" stroke="#09090b" strokeWidth="0.7" />
            <circle cx="50" cy="96.5" r="3.4" fill="#a7f3d0" stroke="#10b981" strokeWidth="1.2" />
            <circle cx="8" cy="74" r="2.8" fill="#34d399" stroke="#09090b" strokeWidth="0.7" />
            <circle cx="8" cy="26" r="2.8" fill="#22d3ee" stroke="#09090b" strokeWidth="0.7" />
          </>
        );

      case 'sicilian_wax_shield':
        return (
          <>
            <path d="M50 4 L92 15 V56 C92 78 73 91 50 97 C27 91 8 78 8 56 V15 Z" stroke="#09090b" strokeWidth="8.4" strokeLinejoin="round" opacity="0.88" />
            <path d="M50 4 L92 15 V56 C92 78 73 91 50 97 C27 91 8 78 8 56 V15 Z" stroke={`url(#${gMain})`} strokeWidth="5.6" strokeLinejoin="round" />
            <path d="M50 11 L85 20 V55 C85 73 69 84 50 89 C31 84 15 73 15 55 V20 Z" stroke="#fde047" strokeWidth="1.3" strokeDasharray="5 3" />
            <circle cx="50" cy="7.5" r="6.2" fill="#be123c" stroke="#fde047" strokeWidth="1.6" />
            <circle cx="50" cy="7.5" r="2.4" fill="#fef08a" />
            <path d="M50 90 C53 93.5 54 96 54 97.5 A4 4 0 0 1 46 97.5 C46 96 47 93.5 50 90 Z" fill="#f43f5e" stroke="#fde68a" strokeWidth="0.9" />
          </>
        );

      case 'narco_sonar_prism':
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.2" opacity="0.88" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.4" />
            <path d="M50 6 A44 44 0 0 1 94 50" stroke="#5eead4" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M50 94 A44 44 0 0 1 6 50" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="50" cy="50" r="40" stroke="#99f6e4" strokeWidth="1" strokeDasharray="2 6" />
            <polygon points="50,1 54.5,8 50,13.5 45.5,8" fill="#2dd4bf" stroke="#ecfeff" strokeWidth="0.9" />
            <circle cx="84" cy="20" r="3" fill="#5eead4" stroke="#ffffff" strokeWidth="0.9" />
            <circle cx="16" cy="80" r="2.6" fill="#38bdf8" stroke="#09090b" strokeWidth="0.7" />
          </>
        );

      case 'pharaoh_obsidian_crown_frame':
        return (
          <>
            <path d="M50 5 L93 16 V56 C93 79 74 92 50 98 C26 92 7 79 7 56 V16 Z" stroke="#09090b" strokeWidth="8.8" strokeLinejoin="round" opacity="0.9" />
            <path d="M50 5 L93 16 V56 C93 79 74 92 50 98 C26 92 7 79 7 56 V16 Z" stroke={`url(#${gMain})`} strokeWidth="6" strokeLinejoin="round" />
            <path d="M50 11 L86 21 V55 C86 74 70 85 50 91 C30 85 14 74 14 55 V21 Z" stroke="#f43f5e" strokeWidth="1.5" />
            <path d="M31 11 L39 2 L46 8 L50 1 L54 8 L61 2 L69 11 Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.1" strokeLinejoin="round" />
            <polygon points="10,30 16,35 10,40 4,35" fill="#f43f5e" stroke="#fde047" strokeWidth="1" />
            <polygon points="90,30 96,35 90,40 84,35" fill="#f43f5e" stroke="#fde047" strokeWidth="1" />
            <polygon points="50,88 56,95 50,101 44,95" fill="#fde047" stroke="#f43f5e" strokeWidth="1.1" />
          </>
        );

      case 'eclipse_diamond':
      default:
        return (
          <>
            <circle cx="50" cy="50" r="46" stroke="#09090b" strokeWidth="8.4" opacity="0.9" />
            <circle cx="50" cy="50" r="46" stroke={`url(#${gMain})`} strokeWidth="5.2" />
            <circle cx="50" cy="50" r="41" stroke="#f5d0fe" strokeWidth="1.2" opacity="0.85" />
            <polygon points="50,0 56,7 50,14 44,7" fill="#18181b" stroke="#fde047" strokeWidth="1.5" />
            <polygon points="50,86 55,93 50,100 45,93" fill="#e879f9" stroke="#fef08a" strokeWidth="1.1" />
            <circle cx="4" cy="50" r="2.8" fill="#fde047" />
            <circle cx="96" cy="50" r="2.8" fill="#fde047" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      data-frame-art={frame.id}
      className={`pointer-events-none absolute -inset-[5%] w-[110%] h-[110%] z-10 overflow-visible ${animClass}`}
      style={
        frame.glowHex
          ? { filter: `drop-shadow(0 0 5px ${frame.glowHex})` }
          : undefined
      }
    >
      <defs>
        <linearGradient id={gMain} x1="8%" y1="4%" x2="92%" y2="96%">
          <stop offset="0%" stopColor="#fffdf7" stopOpacity="0.92" />
          <stop offset="22%" stopColor={p} />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.72" />
          <stop offset="76%" stopColor={s} />
          <stop offset="100%" stopColor="#18181b" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={gAcc} x1="95%" y1="5%" x2="5%" y2="95%">
          <stop offset="0%" stopColor={s} />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="100%" stopColor={p} />
        </linearGradient>
      </defs>
      {renderArtwork()}
    </svg>
  );
};
