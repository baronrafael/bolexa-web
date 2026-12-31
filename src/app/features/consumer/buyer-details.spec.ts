import { contactErrors } from './buyer-details';

describe('Buyer contact shared by profile and checkout', () => {
  const error = (email: string) => contactErrors({ email, name: 'Luisa', phone: '' }).email;
  it.each([
    'luisa@dominio..com',
    'luisa@.dominio.com',
    'luisa@dominio.com.',
    'a@-test.com',
    'a@test-.com',
    'a..b@example.com',
    '<luisa>@example.com',
  ])('rejects %s', (email) => {
    expect(error(email)).toBeTruthy();
  });
  it('preserves aliases and subdomains', () => {
    expect(error('  luisa.rojas+boletos@correo.ejemplo.com.ve ')).toBeNull();
  });
});
