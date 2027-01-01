import { validCover } from '../../data-access/event-rules';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { demoCovers } from '../../data-access/mock/demo-covers';
import { coverImage, EventCover } from './event-cover';

const photo = 'https://images.unsplash.com/photo-123?fit=crop&w=2000';

describe('Responsive event covers', () => {
  it('only preserves signed photos from the approved host', () => {
    const signed = photo + '&s=signature';
    expect(coverImage(signed, 'poster')).toEqual({ src: signed, srcset: null });
    for (const url of [
      'https://example.com/photo?sig=1',
      'https://images.unsplash.com.example.org/photo-1',
      'http://images.unsplash.com/photo-1',
      'https://images.unsplash.com:444/photo-1',
      'https://user@images.unsplash.com/photo-1',
      'https://images.unsplash.com/not-a-photo',
      'data:image/png;base64,AA',
    ]) {
      expect(coverImage(url, 'poster')).toEqual({ src: '/event-cover.svg', srcset: null });
      expect(validCover(url)).toBe(false);
    }
    expect(validCover(signed)).toBe(true);
    expect(coverImage(undefined, 'hero')).toEqual({ src: '/event-cover.svg', srcset: null });
  });

  it('shares identical mobile candidates across hero, cards and detail', () => {
    const candidate = (kind: 'hero' | 'poster' | 'card') =>
      coverImage(photo, kind)
        .srcset?.split(', ')
        .find((item) => item.endsWith(' 768w'));
    expect(candidate('hero')).toContain('w=768');
    expect(candidate('hero')).toContain('auto=format');
    expect(candidate('hero')).toContain('fit=crop');
    expect(candidate('poster')).toBe(candidate('hero'));
    expect(candidate('card')).toBe(candidate('hero'));
    expect(coverImage(photo, 'thumbnail').srcset).not.toContain('768w');
  });

  it('uses the same local photo for saved demo URLs and preserves other variants', () => {
    for (const url of Object.values(demoCovers)) {
      const image = coverImage(url, 'poster');
      expect(image.src).toMatch(/^\/covers\/.+-384\.avif$/);
      expect(image.srcset).toEqual(coverImage(url, 'hero').srcset);
      const thumb = coverImage(url, 'thumbnail');
      expect(thumb.srcset).not.toContain('768w');
      const pass = coverImage(url, 'pass');
      expect(pass.srcset).toContain(thumb.srcset);
      expect(pass.srcset).toContain('768w');
      const signed = url + (url.includes('?') ? '&' : '?') + 'sig=abc';
      expect(coverImage(signed, 'hero')).toEqual({ src: signed, srcset: null });
    }
  });

  it('keeps the subjects of the new posters in view in thumbnails and ticket summaries', () => {
    for (const kind of ['thumbnail', 'pass'] as const) {
      for (const slug of ['caracas-music-fest', 'lecheria-10k', 'noches-de-stand-up'] as const) {
        expect(coverImage(demoCovers[slug], kind)).toMatchObject({
          src: '/covers/' + slug + '-160.avif',
          focusRight: true,
        });
      }
      expect(coverImage(demoCovers['final-de-temporada'], kind).focusRight).toBe(false);
    }
  });

  it('falls back to the festival WebP before the generic cover if AVIF fails', () => {
    @Component({
      imports: [EventCover],
      template: '<img [appEventCover]="url" alt="">',
    })
    class Preview {
      readonly url = demoCovers['caracas-music-fest'];
    }
    const fixture = TestBed.createComponent(Preview);
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.srcset).toContain('.avif');
    for (const expected of ['/covers/caracas-music-fest-768.webp', '/event-cover.svg']) {
      img.dispatchEvent(new Event('error'));
      fixture.detectChanges();
      expect(img.getAttribute('src')).toBe(expected);
      expect(img.hasAttribute('srcset')).toBe(false);
    }
  });
  it('removes failed candidates and recovers when the event changes', () => {
    @Component({
      imports: [EventCover],
      template: '<img [appEventCover]="url()" sizes="80px" coverSize="thumbnail" alt="">',
    })
    class Preview {
      readonly url = signal(photo);
    }
    const fixture = TestBed.createComponent(Preview);
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.srcset).toContain('160w');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(img.getAttribute('src')).toBe('/event-cover.svg');
    expect(img.hasAttribute('srcset')).toBe(false);
    fixture.componentInstance.url.set('https://images.unsplash.com/photo-456');
    fixture.detectChanges();
    expect(img.srcset).toContain('photo-456');
  });
});
