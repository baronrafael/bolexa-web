import { afterNextRender, ElementRef, inject, Injector } from '@angular/core';

export function injectFocusAfterRender() {
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const injector = inject(Injector);

  return (selector: string) => {
    afterNextRender(
      () => {
        const target = host.nativeElement.querySelector<HTMLElement>(selector);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block: 'center' });
      },
      { injector },
    );
  };
}
