export function sentFormOf(call: unknown[] | undefined): FormData | null {
  const init = call?.[1];
  if (typeof init !== 'object' || init === null || !('body' in init)) return null;
  return init.body instanceof FormData ? init.body : null;
}
