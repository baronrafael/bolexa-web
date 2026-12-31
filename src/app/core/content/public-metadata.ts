import type { Event } from '../../data-access/models';
import { bundledCover } from '../../shared/ui/event-cover';
import { appLabels } from './app-labels';

export const publicOrigin = 'https://' + appLabels.brand.demoDomain;
const homeTitle = 'Bolexa | Entradas para Venezuela';
const catalogTitle = 'Eventos en Venezuela | Bolexa';

export function clearPublicMetadata(doc: Document) {
  doc.head.querySelectorAll('[data-public]').forEach((tag) => tag.remove());
}

export function setPublicMetadata(
  doc: Document,
  path: string,
  event?: Pick<Event, 'title' | 'description' | 'coverImageUrl'>,
) {
  clearPublicMetadata(doc);
  if (!event && path !== '/' && path !== '/events') return;
  const title = event ? event.title + ' | Bolexa' : path === '/' ? homeTitle : catalogTitle;
  const description = event
    ? 'Evento de demostración. ' + event.description
    : path === '/'
      ? 'Descubre Bolexa y prueba cómo elegir tus entradas para conciertos, deportes y teatro en Venezuela.'
      : 'Explora la cartelera de demostración de Bolexa. Consulta fechas, ciudades y recintos de eventos en Venezuela.';
  const url = publicOrigin + path;
  doc.title = title;
  const canonical = doc.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = url;
  canonical.setAttribute('data-public', '');
  doc.head.appendChild(canonical);
  const tag = (name: string, content: string) => {
    const meta = doc.createElement('meta');
    meta.setAttribute('data-public', '');
    meta.setAttribute(name.startsWith('og:') ? 'property' : 'name', name);
    meta.content = content;
    doc.head.appendChild(meta);
  };
  tag('description', description);
  tag('og:title', title);
  tag('og:description', description);
  tag('og:url', url);
  tag('og:type', 'website');
  tag('og:locale', 'es_VE');
  tag('og:site_name', 'Bolexa');
  const photo = bundledCover(event?.coverImageUrl, 1280);
  if (photo) tag('og:image', publicOrigin + photo);
  tag('twitter:card', photo ? 'summary_large_image' : 'summary');

  // Describe the public site without advertising fictional ticket offers.
  const schema = doc.createElement('script');
  schema.type = 'application/ld+json';
  schema.setAttribute('data-public', '');
  schema.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': event ? 'WebPage' : path === '/' ? 'WebSite' : 'CollectionPage',
    name: event?.title ?? (path === '/' ? 'Bolexa' : 'Eventos en Venezuela'),
    inLanguage: 'es-VE',
    url,
    description,
  }).replaceAll('<', '\\u003c');
  doc.head.appendChild(schema);
}
