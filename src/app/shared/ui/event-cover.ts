import { computed, Directive, input, linkedSignal } from '@angular/core';

const fallback = '/event-cover.svg';

export const coverSizes = {
  hero: '(min-width: 1280px) 780px, (min-width: 848px) 62vw, (min-width: 640px) calc(100vw - 64px), calc(100vw - 32px)',
  poster:
    '(min-width: 1280px) 736px, (min-width: 1024px) calc(65vw - 96px), (min-width: 640px) calc(100vw - 64px), calc(100vw - 32px)',
};

// Sharing width candidates lets the browser reuse a cover between discovery and checkout.
const covers = {
  hero: { widths: [384, 540, 768, 1080, 1280, 1600, 2048], defaultWidth: 1280 },
  poster: { widths: [384, 540, 768, 1080, 1280, 1600], defaultWidth: 768 },
  card: { widths: [320, 384, 540, 768, 1080], defaultWidth: 540 },
  thumbnail: { widths: [80, 120, 160, 240, 320], defaultWidth: 160 },
} as const;

export function coverImage(url: string | undefined, kind: keyof typeof covers) {
  if (!url?.startsWith('https://images.unsplash.com/'))
    return { src: url || fallback, srcset: null };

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

@Directive({
  selector: 'img[appEventCover]',
  host: {
    '[attr.srcset]': 'image().srcset',
    '[src]': 'image().src',
    '(error)': 'failed.set(true)',
  },
})
export class EventCover {
  readonly url = input.required<string | undefined>({ alias: 'appEventCover' });
  readonly coverSize = input<keyof typeof covers>('poster');
  protected readonly failed = linkedSignal({ source: this.url, computation: () => false });
  protected readonly image = computed(() =>
    coverImage(this.failed() ? undefined : this.url(), this.coverSize()),
  );
}
