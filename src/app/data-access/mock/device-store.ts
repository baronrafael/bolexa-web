import type { MockDatabaseState } from '../models';

// A device key protects a copied storage entry, not scripts or other users
// with access to the same browser profile. This is only for simulated data.
export function createDeviceStore() {
  let key: Promise<CryptoKey> | undefined;
  function access<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
    return new Promise<T>((resolve, reject) => {
      const request = indexedDB.open('bolexa-demo-device', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('keys');
      request.onerror = request.onblocked = () => reject(new Error('Device storage unavailable'));
      request.onsuccess = () => {
        const db = request.result;
        try {
          const tx = db.transaction('keys', mode);
          const operation = action(tx.objectStore('keys'));
          tx.onabort = () => reject(tx.error);
          tx.oncomplete = () => resolve(operation.result);
        } catch (error) {
          reject(error);
        } finally {
          db.close();
        }
      };
    });
  }
  async function openKey(): Promise<CryptoKey> {
    const candidate = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    // Keep the read and optional creation in the same transaction across tabs.
    const saved = await access('readwrite', (keys) => {
      const stored = keys.get('demo');
      stored.onsuccess = () => {
        if (!stored.result) keys.add(candidate, 'demo');
      };
      return stored;
    });
    return saved ?? candidate;
  }

  // Web Locks serialize callbacks, but another browser process may still
  // have a stale localStorage mirror. Keep just the last envelope identifier
  // alongside the device key so the next writer can verify its starting point.
  async function publish(storageKey: string, raw: string) {
    const revision = JSON.parse(raw).iv;
    localStorage.setItem(storageKey, raw);
    await access('readwrite', (store) => store.put(revision, 'revision'));
  }

  async function waitForLatest(storageKey: string) {
    const revision = await access<string | undefined>('readonly', (store) =>
      store.get('revision'),
    ).catch(() => undefined);
    if (!revision) return;
    for (let attempt = 0; attempt < 10; attempt++) {
      const raw = localStorage.getItem(storageKey);
      if (raw && JSON.parse(raw).iv === revision) return;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
    throw new Error('Los datos de otra pestaña aún no se han sincronizado. Recarga la página.');
  }

  function ready() {
    return (key ??= openKey());
  }

  function encode(bytes: Uint8Array) {
    let data = '';
    for (let i = 0; i < bytes.length; i += 8192)
      data += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(data);
  }
  const decode = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  async function seal(state: MockDatabaseState) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify({ saved: Date.now(), state }));
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await ready(), plain);
    return JSON.stringify({ v: 2, iv: encode(iv), data: encode(new Uint8Array(encrypted)) });
  }
  async function restore(raw: string): Promise<MockDatabaseState | null> {
    const envelope = JSON.parse(raw);
    if (envelope.v !== 2) throw new Error('Unsupported format');
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(envelope.iv) },
      await ready(),
      decode(envelope.data),
    );
    const { saved, state } = JSON.parse(new TextDecoder().decode(plain));
    return Number.isFinite(saved) && Date.now() - saved < 30 * 86400000 ? state : null;
  }
  async function forget() {
    // Never keep using an earlier key after a reset in this browser.
    key = undefined;
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('bolexa-demo-device');
      request.onsuccess = () => resolve();
      request.onblocked = request.onerror = () => reject(new Error('Device store not cleared'));
    });
  }
  return { ready, seal, restore, forget, publish, waitForLatest };
}
