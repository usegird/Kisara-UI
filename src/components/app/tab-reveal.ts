const EDGE_GAP_PX = 8;

export function revealTab(
  scroller: HTMLElement | null,
  tabs: HTMLElement | null,
  index: number,
): void {
  const tab = tabs?.children.item(index);
  if (scroller === null || tab === null || tab === undefined) return;
  const view = scroller.getBoundingClientRect();
  const rect = tab.getBoundingClientRect();
  if (rect.left < view.left) {
    scroller.scrollLeft -= view.left - rect.left + EDGE_GAP_PX;
  } else if (rect.right > view.right) {
    scroller.scrollLeft += rect.right - view.right + EDGE_GAP_PX;
  }
}
