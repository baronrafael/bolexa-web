import { computed, DestroyRef, inject, Injectable, isDevMode, signal } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../../data-access/mock/mock-database';

type WalletState = 'preparing' | 'ready' | 'session' | 'retry' | 'temporary';

function checkFiles(registration: ServiceWorkerRegistration): Promise<boolean> {
  return new Promise((resolve) => {
    const worker = registration.installing ?? registration.waiting ?? registration.active;
    if (!worker) {
      resolve(false);
      return;
    }
    const channel = new MessageChannel();
    const finish = (ok: boolean) => {
      clearTimeout(timeout);
      worker.removeEventListener('statechange', check);
      channel.port1.close();
      resolve(ok);
    };
    const check = () => {
      if (worker.state === 'redundant') finish(false);
      else if (worker.state === 'activated') {
        worker.removeEventListener('statechange', check);
        channel.port1.onmessage = (event) => finish(event.data === true);
        worker.postMessage('check-wallet', [channel.port2]);
      }
    };
    const timeout = setTimeout(() => finish(false), 15000);
    worker.addEventListener('statechange', check);
    check();
  });
}

@Injectable({ providedIn: 'root' })
export class WalletAccess {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  private readonly files = signal<WalletState>('preparing');
  private readonly selected = signal(true);
  readonly online = signal(navigator.onLine);
  readonly state = computed<WalletState>(() =>
    this.selected() && this.db.lastSavePersisted() ? this.files() : 'temporary',
  );
  private preparing = false;

  constructor() {
    const connection = () => {
      this.online.set(navigator.onLine);
      if (this.online() && this.files() === 'retry') void this.prepare();
    };
    const refresh = () => {
      this.selected.set(this.auth.canRestoreAccount());
    };
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    window.addEventListener('storage', refresh);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
      window.removeEventListener('storage', refresh);
    });
  }

  async prepare() {
    await this.db.prepareStorage();
    this.selected.set(this.auth.canRestoreAccount());
    if (this.preparing || !this.selected()) return;
    if (isDevMode() || !('serviceWorker' in navigator) || !window.isSecureContext) {
      this.files.set('session');
      return;
    }
    this.preparing = true;
    if (this.files() !== 'ready') this.files.set('preparing');
    try {
      const registration = this.online()
        ? await navigator.serviceWorker.register('/wallet-sw.js', {
            scope: '/my-tickets',
            updateViaCache: 'none',
          })
        : await navigator.serviceWorker.getRegistration('/my-tickets');
      const ok = registration && (await checkFiles(registration));
      this.files.set(ok ? 'ready' : 'retry');
    } catch {
      this.files.set('retry');
    } finally {
      this.preparing = false;
    }
  }
}
