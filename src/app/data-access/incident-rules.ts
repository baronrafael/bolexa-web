import type { Incident, IncidentSubject, IncidentStep } from './models';

export const caseLabels = {
  site: 'Página sospechosa',
  ticket: 'Entrada o código QR',
  payment: 'Compra o pago',
  resale: 'Reventa o transferencia',
  account: 'Acceso a mi cuenta',
} satisfies Record<IncidentSubject['kind'], string>;
export const caseStates = {
  open: 'Abierta',
  review: 'En revisión',
  resolved: 'Resuelta',
} satisfies Record<Incident['status'], string>;
export const sources = {
  message: 'Mensaje o correo',
  social: 'Red social o anuncio',
  search: 'Buscador',
  other: 'Otro medio',
} satisfies Record<Extract<IncidentSubject, { kind: 'site' }>['source'], string>;
export const exposureLabels = {
  visited: 'Solo vi la página o el enlace',
  credentials: 'Ingresé datos de mi cuenta',
  money: 'Pagué o compartí datos de pago',
  qr: 'Compartí el QR de una entrada',
} satisfies Record<Extract<IncidentSubject, { kind: 'site' }>['exposure'], string>;
export const outcomes = {
  secured: 'Protegí mi cuenta o mi entrada',
  recovered: 'Recuperé el acceso o el dinero',
  clarified: 'Aclaré lo ocurrido',
  reported: 'Lo reporté por otro canal',
} satisfies Record<Extract<IncidentStep, { kind: 'resolved' }>['outcome'], string>;

// Read only the hostname. Never visit the supplied address, keep tokens or render links.
export function reportedDomain(address: string): string {
  const value = address.trim();
  if (!value || value.length > 2048 || /[\s\\]/.test(value) || /^(?:https?:)?\/\/\//i.test(value))
    return '';
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    if (url.username || url.password || !/^https?:$/.test(url.protocol)) return '';
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (
      host.length > 253 ||
      !host.includes('.') ||
      host.split('.').some((part) => !/^([a-z0-9][a-z0-9-]{0,61})?[a-z0-9]$/.test(part))
    )
      return '';
    return host;
  } catch {
    return '';
  }
}

export function noteError(text: string) {
  if (text.trim().length < 5 || text.length > 500) return 'Escribe entre 5 y 500 caracteres.';
  if (
    /https?:|www\.|@|BLX-|(?:\d[\s.-]*){6}|\b(?:clave|contraseña|pin)\s*[:=]|\b[\w-]+\.[a-z]{2,}\b/i.test(
      text,
    )
  )
    return 'Quita enlaces, correos, códigos y datos de pago antes de guardar.';
  return '';
}
