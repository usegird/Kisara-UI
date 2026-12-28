export interface RestoreResult {
  readonly added: number;
  readonly updated: number;
  readonly failed: boolean;
  readonly tooLarge?: number;
}

export function withTooLarge(count: number): Pick<RestoreResult, 'tooLarge'> {
  return count > 0 ? { tooLarge: count } : {};
}
