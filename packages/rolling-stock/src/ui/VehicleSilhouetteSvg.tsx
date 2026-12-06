import type { Locale, LocalizedNames, SkId } from '@senkiro/contracts';
import { getSeriesIdentification } from '../identification.ts';

export interface PreviewVehicleLivery {
  readonly body: string;
  readonly roof: string;
  readonly underframe: string;
  readonly accentPrimary: string;
  readonly accentSecondary: string | null;
  readonly windowGlass?: string;
  readonly cabMask?: string;
}

export interface PreviewVehicleItem {
  readonly id: SkId<'vehicle'>;
  readonly seriesCode: string;
  readonly names: LocalizedNames;
  readonly hasPantograph: boolean;
  readonly dimensionsMm: {
    readonly doorsPerSide: number | null;
  };
  readonly livery: PreviewVehicleLivery;
}

export interface VehicleSilhouetteSvgProps {
  readonly item: PreviewVehicleItem;
  readonly lang: Locale;
  readonly className?: string | undefined;
}

/**
 * Pure SVG fallback silhouette differentiated by series/silhouette profile.
 * Deliberately imports zero Three.js modules so it can render synchronously in
 * non-WebGL environments and as a Suspense placeholder without bloating the entry chunk.
 */
export function VehicleSilhouetteSvg({ item, lang, className }: VehicleSilhouetteSvgProps) {
  const { livery, hasPantograph, dimensionsMm } = item;
  const windowGlass = livery.windowGlass ?? '#1e2733';
  const cabMask = livery.cabMask ?? '#1d2228';
  const profile = getSeriesIdentification(item.id)?.silhouette ?? 'flat';
  const name = item.names[lang === 'zh-CN' ? 'zh' : lang] ?? item.names.ja ?? item.seriesCode;
  const doors = dimensionsMm.doorsPerSide ?? 3;
  const doorXs = Array.from({ length: doors }, (_, i) => 66 + ((i + 0.5) / doors) * 214);
  const isKeihan8000 = item.id === 'sk:vehicle:jp:keihan-8000';
  const isJr223 = item.id === 'sk:vehicle:jp:jr-west-223';

  return (
    <svg
      viewBox="0 0 380 140"
      className={className}
      role="img"
      aria-label={`${name} static profile`}
      data-silhouette-profile={profile}
    >
      {/* Track plinth */}
      <rect
        x="12"
        y="116"
        width="356"
        height="6"
        rx="2"
        fill="var(--sk-color-hairline-strong, #8c95a3)"
      />

      {/* Bogies */}
      {profile !== 'beak' ? (
        <>
          <rect x="64" y="102" width="54" height="14" rx="3" fill={livery.underframe} />
          <circle cx="78" cy="111" r="6.5" fill="#23272e" />
          <circle cx="104" cy="111" r="6.5" fill="#23272e" />
          <rect x="236" y="102" width="54" height="14" rx="3" fill={livery.underframe} />
          <circle cx="250" cy="111" r="6.5" fill="#23272e" />
          <circle cx="276" cy="111" r="6.5" fill="#23272e" />
        </>
      ) : (
        <rect x="34" y="100" width="286" height="16" rx="4" fill={livery.underframe} />
      )}

      {/* Pantograph */}
      {hasPantograph ? (
        <path
          d="M68 42 L80 26 L98 26 L88 42 M72 26 L106 26"
          stroke="#555e6b"
          strokeWidth="2.4"
          fill="none"
        />
      ) : null}

      {profile === 'beak' ? (
        <>
          {/* Shinkansen N700S long duck-bill nose */}
          <path
            d="M28 46 L236 46 Q278 46 312 68 L358 92 Q364 96 356 102 L28 102 Z"
            fill={livery.body}
            stroke={cabMask}
            strokeWidth="1.3"
          />
          <path d="M28 46 L232 46 Q244 46 252 50 L28 50 Z" fill={livery.roof} />
          {/* Acoustic shroud over pantograph */}
          <rect x="58" y="39" width="44" height="7" rx="2" fill={livery.roof} />
          {/* Rear-set cockpit canopy */}
          <polygon points="244,54 274,59 282,68 248,68" fill={windowGlass} />
          {/* Small Shinkansen side windows */}
          {[50, 74, 98, 122, 146, 170, 194].map((wx) => (
            <rect key={wx} x={wx} y="62" width="16" height="10" rx="2" fill={windowGlass} />
          ))}
          {/* Twin Tokaido cobalt stripes tapering on the nose */}
          <path d="M30 78 L272 78 L322 88 L30 83 Z" fill={livery.accentPrimary} />
          <path
            d="M30 85 L268 85 L312 91 L30 88 Z"
            fill={livery.accentSecondary ?? livery.accentPrimary}
          />
          {/* Low shoulder lamp */}
          <ellipse cx="308" cy="79" rx="5" ry="2.5" fill="#fff3b8" />
        </>
      ) : profile === 'wedge' ? (
        <>
          {/* Kintetsu 80000 Hinotori raised high-decker wedge */}
          <path
            d="M30 44 L238 44 L274 36 L312 44 L350 86 L346 102 L30 102 Z"
            fill={livery.body}
            stroke={cabMask}
            strokeWidth="1.3"
          />
          <rect x="32" y="44" width="212" height="6" fill={livery.roof} />
          {/* Panoramic raised cab & continuous side window */}
          <polygon points="274,40 310,47 328,68 274,68" fill={windowGlass} />
          <rect x="44" y="55" width="224" height="17" rx="2" fill={windowGlass} />
          {/* Gold waist trim & brow */}
          <rect x="32" y="81" width="302" height="3.5" fill={livery.accentPrimary} />
          <polygon points="318,72 346,79 344,82 316,75" fill={livery.accentPrimary} />
          {/* Slim headlight strip */}
          <polygon points="326,83 347,87 345,90 324,86" fill="#fff5c0" />
          {/* Single end door */}
          <rect
            x="56"
            y="53"
            width="16"
            height="47"
            rx="1"
            fill={livery.body}
            stroke={livery.accentPrimary}
            strokeWidth="1"
          />
        </>
      ) : profile === 'rounded' ? (
        <>
          {/* JR West 281 Haruka rounded nose, navy cap & skirt, white centre door */}
          <path
            d="M32 45 L292 45 Q332 45 348 86 L346 102 L32 102 Z"
            fill={livery.body}
            stroke={livery.underframe}
            strokeWidth="1.2"
          />
          {/* Grey HVAC cowling on roof */}
          <rect x="130" y="38" width="84" height="7" rx="2" fill={livery.roof} />
          {/* Navy cab cap */}
          <path d="M266 45 L296 45 Q318 46 330 60 L274 60 Z" fill={livery.accentPrimary} />
          {/* Wide dark curved windscreen + white centre strip */}
          <path d="M294 56 L332 60 L341 78 L294 78 Z" fill={windowGlass} />
          <rect x="311" y="57" width="6" height="23" fill={livery.body} />
          {/* Continuous side window band */}
          <rect x="44" y="56" width="240" height="18" rx="2" fill={windowGlass} />
          {/* Navy lower skirt */}
          <rect x="34" y="88" width="312" height="13" fill={livery.accentPrimary} />
          {/* Low wide rounded lamp */}
          <rect x="331" y="82" width="12" height="4.5" rx="2" fill="#fff4b8" />
          {doorXs.map((dx) => (
            <rect
              key={dx}
              x={dx - 7}
              y="54"
              width="14"
              height="46"
              rx="1"
              fill={livery.body}
              stroke={livery.underframe}
              strokeWidth="1"
            />
          ))}
        </>
      ) : profile === 'stepped' ? (
        <>
          {/* JR West 225 stepped crashworthy nose: dark mask + jutting lower bulge + slanted lamps */}
          <rect x="34" y="42" width="286" height="8" rx="2" fill={livery.roof} />
          <rect x="108" y="36" width="46" height="6" rx="1.5" fill={livery.roof} />
          <rect x="196" y="36" width="46" height="6" rx="1.5" fill={livery.roof} />
          <path
            d="M34 48 L322 48 L326 78 L340 80 L340 103 L34 103 Z"
            fill={livery.body}
            stroke={cabMask}
            strokeWidth="1.2"
          />
          {/* Dark upper mask dipping forward */}
          <polygon points="316,49 332,49 332,81 316,78" fill="#3a4047" />
          {/* Silver corner post */}
          <rect x="328" y="49" width="5" height="54" fill="#d3d7dc" />
          {/* Slanted lamp housing */}
          <polygon points="321,74 333,77 332,82 320,79" fill="#fff4b8" />
          {/* Side windows & doors */}
          <rect x="44" y="56" width="260" height="18" rx="2" fill={windowGlass} />
          <rect x="36" y="82" width="282" height="5" fill={livery.accentPrimary} />
          {livery.accentSecondary ? (
            <rect x="36" y="87.5" width="282" height="2.5" fill={livery.accentSecondary} />
          ) : null}
          {/* Bulge-only front stripe */}
          <rect x="333" y="88" width="9" height="4" fill={livery.accentPrimary} />
          <rect x="333" y="92.5" width="9" height="2" fill={livery.accentSecondary ?? '#6b4423'} />
          {doorXs.map((dx) => (
            <rect
              key={dx}
              x={dx - 8}
              y="54"
              width="16"
              height="48"
              rx="1"
              fill={livery.body}
              stroke={livery.underframe}
              strokeWidth="1"
            />
          ))}
        </>
      ) : (
        <>
          {/* Flat face: Keihan 8000 (red over yellow) or JR West 223 (flat light-grey face + paired lamps) */}
          <rect x="34" y="42" width="292" height="8" rx="2" fill={livery.roof} />
          <rect x="108" y="36" width="46" height="6" rx="1.5" fill={livery.roof} />
          <rect x="196" y="36" width="46" height="6" rx="1.5" fill={livery.roof} />
          <rect
            x="34"
            y="48"
            width="298"
            height="55"
            rx="2"
            fill={livery.body}
            stroke={cabMask}
            strokeWidth="1.2"
          />
          {isKeihan8000 ? (
            <>
              <rect x="34" y="48" width="298" height="28" fill={livery.accentPrimary} />
              <rect x="44" y="56" width="262" height="19" rx="2" fill={windowGlass} />
              <rect x="314" y="55" width="18" height="22" fill={cabMask} />
              <rect x="320" y="58" width="10" height="15" fill={windowGlass} />
              {/* Lower square corner lamp */}
              <rect x="323" y="87" width="8" height="6" rx="1" fill="#fff4b8" />
            </>
          ) : (
            <>
              <rect x="314" y="49" width="18" height="53" fill="#b9bec5" />
              <rect x="44" y="56" width="260" height="18" rx="2" fill={windowGlass} />
              <rect x="318" y="56" width="12" height="17" fill={windowGlass} />
              {/* Horizontal line running across face & side */}
              <rect x="36" y="81" width="296" height="4.5" fill={livery.accentPrimary} />
              {livery.accentSecondary ? (
                <rect x="36" y="86" width="296" height="2.5" fill={livery.accentSecondary} />
              ) : null}
              {isJr223 ? (
                <>
                  <circle cx="320" cy="94" r="2.6" fill="#fff4b8" />
                  <circle cx="327" cy="94" r="2.6" fill="#fff4b8" />
                </>
              ) : null}
            </>
          )}
          {doorXs.map((dx) => (
            <rect
              key={dx}
              x={dx - 8}
              y="54"
              width="16"
              height="48"
              rx="1"
              fill={livery.body}
              stroke={livery.underframe}
              strokeWidth="1"
            />
          ))}
        </>
      )}
    </svg>
  );
}
