const NARROW_HINT = 'Not everything fits. Narrow it with query, types, nodes or optionsQuery.';

export interface ResultPart {
  readonly head: Readonly<Record<string, unknown>>;
  readonly listKey: string;
  readonly items: readonly unknown[];
  readonly shorts?: readonly unknown[] | undefined;
  readonly limit?: number | undefined;
  readonly dropped?: number | undefined;
}

export interface PackedPart {
  readonly body: Readonly<Record<string, unknown>>;
  readonly omitted: number;
}

export interface ResultRoom {
  left: number;
}

export function packPart(
  part: ResultPart,
  room: ResultRoom,
  estimate: (text: string) => number,
): PackedPart {
  const sizeOf = (value: unknown): number => estimate(JSON.stringify(value) ?? '');
  const allowed = Math.min(room.left, part.limit ?? room.left);
  let left = allowed - sizeOf(part.head);
  const kept: unknown[] = [];
  for (const [index, item] of part.items.entries()) {
    const fitting = [item, part.shorts?.[index]].find(
      (form) => form !== undefined && sizeOf(form) <= left,
    );
    if (fitting === undefined) break;
    left -= sizeOf(fitting);
    kept.push(fitting);
  }
  room.left -= allowed - left;
  const omitted = part.items.length - kept.length + (part.dropped ?? 0);
  return {
    body: {
      ...part.head,
      ...(part.items.length > 0 ? { [part.listKey]: kept } : {}),
      ...(omitted > 0 ? { omitted, hint: NARROW_HINT } : {}),
    },
    omitted,
  };
}
