import { beforeEach } from 'vitest';

// Each test starts in a new tab, even when it reuses a jsdom instance.
beforeEach(() => sessionStorage.clear());
