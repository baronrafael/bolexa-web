import { afterNextRender, ElementRef, inject, Injector } from '@angular/core';

export function injectFocusAfterRender() {
  const host = inject<ElementRef<HTMLElement>>(ElementRef);
  const injector = inject(Injector);

  return (selector: string, block: ScrollLogicalPosition = 'center') => {
    afterNextRender(
      () => {
        const target = host.nativeElement.querySelector<HTMLElement>(selector);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block });
      },
      { injector },
    );
  };
}

export function revealOption(event: Event) {
  const strip = event.currentTarget as HTMLElement;
  const button = event.target as HTMLElement;
  if (button === strip) return;
  const bounds = strip.getBoundingClientRect();
  const { left, right } = button.getBoundingClientRect();
  // Allow space for the focus ring without moving the page vertically.
  const start = left - bounds.left - 6;
  const end = right - bounds.right + 6;
  if (start < 0 || end > 0) strip.scrollLeft += start < 0 ? start : end;
}
