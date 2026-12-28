const BOTTOM_SLACK = 24;

export function bottomGapOf(element: Element): number {
  return element.scrollHeight - element.scrollTop - element.clientHeight;
}

export function isNearBottom(element: Element): boolean {
  return bottomGapOf(element) <= BOTTOM_SLACK;
}

const FLASH_MS = 2000;

export function messageIn(log: Element, messageId: string): HTMLElement | null {
  return log.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(messageId)}"]`);
}

export function flashMessage(element: HTMLElement): void {
  const color = 'color-mix(in oklab, var(--primary) 25%, transparent)';
  element.animate([{ backgroundColor: color }, { backgroundColor: 'transparent' }], {
    duration: FLASH_MS,
    easing: 'ease-in',
  });
}
