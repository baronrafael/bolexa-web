import { TestBed } from '@angular/core/testing';
import { MockDatabase } from './mock-database';

describe('Demo persistence', () => {
  beforeEach(() => localStorage.clear());
  it('discards a rejected draft and still runs the next queued action', async () => {
    const db = TestBed.inject(MockDatabase);
    const original = db.state().users[0].name;
    const rejected = db.transaction((update) => {
      update((state) => {
        state.users[0].name = 'Sin confirmar';
      });
      expect(db.state().users[0].name).toBe(original);
      throw new Error('Cancelado');
    });
    const next = db.modify((state) => {
      expect(state.users[0].name).toBe(original);
      state.users[0].name = 'Segundo cambio';
    });
    await expect(rejected).rejects.toThrow('Cancelado');
    await next;
    expect(db.state().users[0].name).toBe('Segundo cambio');
  });

  it('drops queued changes on reset and accepts a fresh edit in the same tab', async () => {
    const db = TestBed.inject(MockDatabase);
    const stale = vi.fn();
    const pending = db.modify(stale);
    db.reset();
    await expect(pending).rejects.toThrow(/reinició/);
    expect(stale).not.toHaveBeenCalled();
    expect(db.stale()).toBe(false);
    await db.modify((state) => {
      state.users[0].name = 'Nuevo perfil';
    });
    expect(db.state().users[0].name).toBe('Nuevo perfil');
  });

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
