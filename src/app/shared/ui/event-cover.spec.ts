import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { demoCovers } from '../../data-access/mock/demo-covers';
import { coverImage, EventCover } from './event-cover';

const photo = 'https://images.unsplash.com/photo-123?fit=crop&w=2000';

describe('Responsive event covers', () => {
  it('keeps external and signed URLs intact without generating extra requests', () => {
    for (const url of ['https://example.com/photo?sig=1', photo + '&s=signature']) {
      expect(coverImage(url, 'poster')).toEqual({ src: url, srcset: null });
    }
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
