import { TestBed } from '@angular/core/testing';
import { MockDatabase } from './mock-database';

describe('Demo persistence', () => {
  beforeEach(() => localStorage.clear());
  it('protects an in-flight save and releases navigation even without durable storage', async () => {
    const db = TestBed.inject(MockDatabase);
    const canUnload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(canUnload()).toBe(true);
    db.update((state) => {
      state.users[0].name = 'Prueba de sesión';
    });
    expect(canUnload()).toBe(false);
    await db.whenSaved();
    expect(canUnload()).toBe(true);
    expect(JSON.stringify(localStorage)).not.toContain('Prueba de sesión');
  });
});
