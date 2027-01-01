import { approvedCover } from '../../data-access/cover-policy';
import { demoCovers } from '../../data-access/mock/demo-covers';

// Keep the saved URLs as identifiers for the new artwork, whose subject sits on the right.
const artwork = ['caracas-music-fest', 'lecheria-10k', 'noches-de-stand-up'] as const;
const originals = new Map<string, string>(artwork.map((slug) => [demoCovers[slug], slug]));
const bundled = new Map(
  Object.values(demoCovers).map((url) => [
    url,
    '/covers/' + (originals.get(url) ?? new URL(url).pathname.slice('/photo-'.length)),
  ]),
);
const fallback = '/event-cover.svg';

export const coverSizes = {
  list: '(min-width: 640px) 152px, 92px',
  grid: '(min-width:1280px) 390px, (min-width:1024px) 31vw, (min-width:640px) 46vw, 94vw',
  featured: '(min-width:1280px) 406px, (min-width:848px) 32vw, (min-width:640px) 58vw, 78vw',
  hero: '(min-width: 1280px) 780px, (min-width: 848px) 62vw, (min-width: 640px) calc(100vw - 64px), calc(100vw - 32px)',
  queue: '(min-width:64rem) 810px, max(100vw, 540px)',
  poster:
    '(min-width: 1280px) 736px, (min-width: 1024px) calc(65vw - 96px), (min-width: 640px) calc(100vw - 64px), calc(100vw - 32px)',
};

export function bundledCover(url: string | undefined, width: number) {
  const base = url && bundled.get(url);
  return base ? base + '-' + width + '.avif' : undefined;
}

// Sharing width candidates lets the browser reuse a cover between discovery and checkout.
export type CoverKind = keyof typeof covers;
const covers = {
  hero: { widths: [384, 540, 768, 1080, 1280, 1600, 2048], defaultWidth: 1280 },
  poster: { widths: [384, 540, 768, 1080, 1280, 1600], defaultWidth: 768 },
  card: { widths: [320, 384, 540, 768, 1080], defaultWidth: 540 },
  pass: { widths: [160, 240, 320, 540, 768, 1080], defaultWidth: 320 },
  thumbnail: { widths: [80, 120, 160, 240, 320], defaultWidth: 160 },
} as const;

export function coverImage(url: string | undefined, kind: CoverKind) {
  if (!approvedCover(url)) return { src: fallback, srcset: null };

  if (bundled.has(url)) {
    const source = (w: number) => bundledCover(url, w)!;
    const widths =
      kind === 'thumbnail'
        ? [160, 320]
        : kind === 'pass'
          ? [160, 320, 768]
          : kind === 'card'
            ? [384, 768]
            : [384, 768, 1280];
    return {
      src: source(widths[0]),
      focusRight: (kind === 'thumbnail' || kind === 'pass') && originals.has(url),
      srcset: widths.map((w) => source(w) + ' ' + w + 'w').join(', '),
    };
  }
  const image = new URL(url);
  const params = image.searchParams;
  if (params.has('s') || params.has('sig')) return { src: url, srcset: null };
  params.set('auto', 'format');
  params.set('q', kind === 'thumbnail' ? '68' : '74');
  const source = (width: number) => {
    params.set('w', String(width));
    return image.href;
  };
  const { widths, defaultWidth } = covers[kind];
  return {
    src: source(defaultWidth),
    srcset: widths.map((width) => source(width) + ' ' + width + 'w').join(', '),
  };
}
