export function tourBubble(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-tour-bubble]');
}
