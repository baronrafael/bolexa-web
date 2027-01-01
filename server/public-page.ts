import '@angular/compiler';
import {
  Component,
  DOCUMENT,
  enableProdMode,
  inject,
  InjectionToken,
  ViewEncapsulation,
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServerRendering, renderApplication } from '@angular/platform-server';
import { publicOrigin, setPublicMetadata } from '../src/app/core/content/public-metadata';
import { isOnSale } from '../src/app/data-access/event-availability';
import { createInitialMockDatabase } from '../src/app/data-access/mock/mock-data';
import { formatDateEsVe } from '../src/app/shared/formatting/formatters';
import { coverImage, bundledCover } from '../src/app/shared/ui/cover-sources';

enableProdMode();

// Explicit projection. Never bootstrap the demo account, wallet or checkout on the server.
export function publicCatalog() {
  const { events, venues } = createInitialMockDatabase();
  return events
    .filter(isOnSale)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .map(({ slug, title, category, description, coverImageUrl, startsAt, venueId }) => {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Invalid public slug');
      const venue = venues.find((v) => v.id === venueId)!;
      return {
        path: '/events/' + slug,
        title,
        category,
        description,
        coverImageUrl,
        startsAt,
        date: formatDateEsVe(startsAt),
        venue: venue.name + ', ' + venue.city,
        srcset: coverImage(coverImageUrl, 'poster').srcset,
        thumbnail: bundledCover(coverImageUrl, 320),
      };
    });
}

type Catalog = ReturnType<typeof publicCatalog>;
const PAGE = new InjectionToken<{ path: string; events: Catalog }>('Public page');

@Component({
  selector: 'app-public-page',
  encapsulation: ViewEncapsulation.None,
  template: `
    <header>
      <a class="brand-link" href="/"><span class="brand-word">Bolexa</span></a>
      <a class="text-sm text-muted" href="/events">Explorar eventos</a>
    </header>
    <main
      [class]="catalog ? 'catalog-start catalog-list pt-5 lg:pt-10' : ''"
      [class.billboard]="!catalog && !detail && !!featured"
    >
      @if (catalog) {
        <div class="grid items-center gap-3 lg:grid-cols-[1fr_40%]">
          <h1 class="page-title">Explorar</h1>
          <div aria-hidden="true" class="search"></div>
        </div>
        <div aria-hidden="true" class="filters">
          <span></span><span></span><span></span><span></span>
        </div>
      } @else if (featured) {
        <div [class]="detail ? 'detail-start' : 'home-start'">
          @if (!detail) {
            <div class="rail" aria-hidden="true"></div>
          }
          <div class="pass">
            <div [class]="detail ? 'poster-art detail-cover' : 'art poster-art home-cover'">
              <picture>
                <source
                  media="(scripting: none)"
                  [attr.srcset]="featured.srcset"
                  sizes="(min-width: 800px) 768px, 100vw"
                />
                <img alt="" />
              </picture>
              <h1
                class="poster-title"
                [attr.data-poster]="featured.category"
                [textContent]="featured.title"
              ></h1>
            </div>
            <div class="public-info">
              <time [attr.datetime]="featured.startsAt">{{ featured.date }}</time>
              <p>{{ featured.venue }}</p>
              @if (detail) {
                <p>{{ featured.description }}</p>
              } @else {
                <a [href]="featured.path">Ver evento</a>
              }
            </div>
          </div>
        </div>
      }
      @if (!featured) {
        @if (!catalog) {
          <h1 class="page-title">Eventos en Venezuela</h1>
        }
        <p>Por ahora no hay eventos publicados.</p>
      }
      @if (!detail) {
        <nav aria-label="Cartelera" [class.event-grid]="catalog">
          @for (event of others; track event.path) {
            <a [href]="event.path">
              <picture>
                <source media="(scripting: none)" [attr.srcset]="event.thumbnail" />
                <img alt="" loading="lazy" />
              </picture>
              <div>
                <time [attr.datetime]="event.startsAt">{{ event.date }}</time>
                <strong>{{ event.title }}</strong>
                <p>{{ event.venue }}</p>
              </div>
            </a>
          }
        </nav>
      }
      <p class="public-note">Eventos de demostración. Activa JavaScript para probar la compra.</p>
    </main>
    <div class="work-start" hidden aria-hidden="true"><span></span><span></span><span></span></div>
  `,
  styles: [
    `
      app-public-page.startup {
        display: block;
        pointer-events: auto;
        overflow-wrap: anywhere;
      }
      app-public-page .poster-art picture {
        position: absolute;
        inset: 0;
        z-index: -2;
      }
      app-public-page picture img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      app-public-page .billboard {
        row-gap: 0;
      }
      app-public-page .home-start {
        display: contents;
      }
      app-public-page .home-start .rail,
      app-public-page .public-note {
        grid-column: 1 / -1;
      }
      app-public-page .public-info {
        padding: 1rem;
        line-height: 1.5;
      }
      app-public-page .public-info p {
        margin: 0.25rem 0;
      }
      app-public-page time {
        color: #7eeecb;
      }
      app-public-page nav a {
        display: flex;
        align-items: start;
        gap: 0.875rem;
        padding: var(--list-padding, 1rem) 0;
        border-top: 1px solid #284147;
      }
      app-public-page nav a > div {
        display: grid;
        gap: 0.25rem;
      }
      app-public-page nav picture {
        position: relative;
        flex: none;
        display: block;
        width: var(--list-width, 5rem);
        aspect-ratio: var(--list-ratio, 4/5);
        background: var(--preview-surface);
        border-radius: 0.75rem;
        overflow: hidden;
      }
      app-public-page nav time {
        font-size: 0.8125rem;
        font-weight: 600;
      }
      app-public-page nav strong {
        font-size: 1.125rem;
        line-height: 1.25;
      }
      app-public-page nav p {
        font-size: 0.875rem;
        color: #cddfde;
      }
      app-public-page .public-info a,
      app-public-page nav a:hover {
        text-decoration: underline;
      }
      app-public-page .public-note {
        color: #a7bdbe;
        padding-block: 1rem;
      }
      app-public-page[data-preview] {
        overflow: hidden;
        pointer-events: none;
      }
      app-public-page[data-preview] .public-note {
        display: none;
      }
      app-public-page[data-preview] .home-start ~ nav img,
      app-public-page[data-preview] nav a:not(:first-child) img {
        display: none;
      }
      app-public-page[data-view='grid'] nav a {
        display: block;
        border: 0;
        padding: 0;
      }
      app-public-page[data-view='grid'] nav picture {
        width: 100%;
        aspect-ratio: 16/9;
        border: 1px solid transparent;
        margin-bottom: 0.6rem;
      }
      app-public-page.startup[data-view='list'] nav.event-grid {
        padding: 0;
      }
      app-public-page.startup[data-preview] .work-start:not([hidden]) {
        display: grid;
      }
      app-public-page.startup:not([data-preview]) {
        height: fit-content;
        bottom: auto;
        container: viewport / inline-size;
      }
      app-public-page:not([data-preview]) :is(.search, .filters, .rail) {
        display: none;
      }
      app-public-page.startup:not([data-preview]) .catalog-start {
        display: block;
      }
      app-public-page:not([data-preview]) .detail-start {
        margin: auto;
        max-width: 46rem;
      }
      app-public-page:not([data-preview]) .public-note {
        max-width: 46rem;
        margin: auto;
      }
      app-public-page:not([data-preview]) .home-cover .poster-title {
        margin-bottom: 0;
      }
      @media (min-width: 53rem) {
        app-public-page nav:not(.event-grid) picture {
          aspect-ratio: 1.3;
        }
      }
    `,
  ],
})
class PublicPage {
  protected readonly page = inject(PAGE);
  protected readonly detail = this.page.path.startsWith('/events/');
  protected readonly catalog = this.page.path === '/events';
  protected readonly featured = this.page.events[0];
  protected readonly others = this.catalog ? this.page.events : this.page.events.slice(1);
  constructor() {
    const doc = inject(DOCUMENT);
    setPublicMetadata(doc, this.page.path, this.detail ? this.featured : undefined);
  }
}

// Use the very same app shell, fonts, preload hints and JS entry as the SPA.
// The browser replaces this read-only preview after its first interactive route is ready.
export async function renderPublicPage(shell: string, path: string, catalog = publicCatalog()) {
  const listing = path === '/' || path === '/events';
  const events = listing ? catalog : catalog.filter((e) => e.path === path);
  if (!listing && !events.length) return null;
  const start = shell.indexOf('<div class="startup"');
  const end = shell.indexOf('<template id="load-failure">');
  if (start < 0 || end <= start) throw new Error('Missing startup template');
  const document =
    shell.slice(0, start).replace(/<noscript id="private-help">[\s\S]*?<\/noscript>/, '') +
    '<app-public-page class="startup"></app-public-page>' +
    shell.slice(end);
  return renderApplication(
    (context) =>
      bootstrapApplication(
        PublicPage,
        {
          providers: [provideServerRendering(), { provide: PAGE, useValue: { path, events } }],
        },
        context,
      ),
    { document, url: publicOrigin + path, allowedHosts: [new URL(publicOrigin).hostname] },
  );
}
