import { SITE_NAME } from '@/lib/seo';

/**
 * The proof-sheet values the card shares with the public catalog. Inline literals rather than CSS
 * variables because Satori renders this JSX without ever loading a stylesheet.
 */
const PAPER = '#F6F1E7';
const INK = '#17131A';
const MAGENTA = '#E5177B';
const MAGENTA_TEXT = '#B80E5E';
const CYAN = '#17B0A7';
const YELLOW = '#FFD23F';

/** The colour bar's uneven segment weights, grounded on ink like the page's. */
const BAR_SEGMENTS = [
  { weight: 2.4, color: MAGENTA },
  { weight: 1.1, color: INK },
  { weight: 1.5, color: YELLOW },
  { weight: 0.8, color: CYAN },
  { weight: 3.1, color: INK },
  { weight: 0.9, color: MAGENTA },
  { weight: 1.7, color: CYAN },
  { weight: 0.5, color: YELLOW },
] as const;

/** Product names run longer than a site name; the type steps down so a long one still fits. */
const LONG_TITLE = 42;
const VERY_LONG_TITLE = 64;

function titleSize(title: string): number {
  if (title.length > VERY_LONG_TITLE) {
    return 56;
  }

  if (title.length > LONG_TITLE) {
    return 68;
  }

  return 92;
}

interface OgCardProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly meta: string | null;
}

/**
 * A 1200×630 social card in the catalog's proof-sheet identity: paper ground, ink type, a
 * magenta rule and the uneven colour bar. Presentational only — the image routes supply every
 * string it shows.
 *
 * Hierarchy comes from scale and tracking rather than weight: `next/og` bundles a single regular
 * font, so asking for a bold weight would either fall back silently or fail rendering.
 */
export function OgCard({ eyebrow, title, meta }: OgCardProps) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: PAPER,
        color: INK,
      }}
    >
      <div style={{ display: 'flex', width: '100%', height: 18 }}>
        {BAR_SEGMENTS.map((segment, index) => (
          <div
            key={index}
            style={{ display: 'flex', flexGrow: segment.weight, backgroundColor: segment.color }}
          />
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          flexGrow: 1,
          padding: '56px 72px 64px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 22,
            letterSpacing: 6,
          }}
        >
          <span>{SITE_NAME.toUpperCase()}</span>
          <span style={{ color: MAGENTA_TEXT }}>{eyebrow}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', paddingRight: 80 }}>
          <span style={{ fontSize: titleSize(title), lineHeight: 1.02, letterSpacing: -2 }}>
            {title}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                width: 56,
                height: 6,
                backgroundColor: MAGENTA,
                marginRight: 18,
              }}
            />
            <span style={{ fontSize: 26, letterSpacing: 1 }}>{meta ?? 'prova de catálogo'}</span>
          </div>
          <span style={{ fontSize: 20, letterSpacing: 5 }}>PROVA DE CATÁLOGO</span>
        </div>
      </div>
    </div>
  );
}
