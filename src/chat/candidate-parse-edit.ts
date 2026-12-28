import type { CallSignature } from '@/chat/round-types';
import type { EditCallRecord, EditCallState, SentItem } from '@/chat/types';
import { finiteNumber, isRecord, isUnknownArray, stringOr } from '@/lib/guards';

const EDIT_CALL_STATES: readonly EditCallState[] = [
  'pending',
  'applied',
  'reverted',
  'unreadable',
  'reading',
  'approved',
  'rejected',
];

export function parseEditCalls(
  raw: unknown,
): { editCalls: EditCallRecord[] } | Record<string, never> {
  if (!isUnknownArray(raw)) return {};
  const calls = raw.flatMap((item): EditCallRecord[] => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') return [];
    const state = EDIT_CALL_STATES.find((value) => value === item.state) ?? 'pending';
    return [
      {
        id: item.id,
        name: item.name,
        arguments: stringOr(item.arguments),
        state: state === 'reading' ? 'approved' : state,
        ...facesOf(item.faces),
        ...atOf(item.at),
        ...parseSignature(item.signature),
      },
    ];
  });
  return calls.length === 0 ? {} : { editCalls: calls };
}

export function parseSentItems(raw: unknown): { sentItems: SentItem[] } | Record<string, never> {
  if (!isUnknownArray(raw)) return {};
  const items = raw.flatMap((item): SentItem[] => {
    if (!isRecord(item) || typeof item.itemId !== 'string') return [];
    const index = finiteNumber(item.index);
    return index === null || index < 1 ? [] : [{ index: Math.trunc(index), itemId: item.itemId }];
  });
  return items.length === 0 ? {} : { sentItems: items };
}

export function parseSignature(raw: unknown): { signature: CallSignature } | Record<string, never> {
  if (!isRecord(raw)) return {};
  const value = stringOr(raw.value);
  const profileId = stringOr(raw.profileId);
  return value.length > 0 && profileId.length > 0 ? { signature: { value, profileId } } : {};
}

function facesOf(raw: unknown): { faces: number[] } | Record<string, never> {
  if (!isUnknownArray(raw)) return {};
  const faces = raw.filter((face): face is number => typeof face === 'number');
  return faces.length === raw.length && faces.length > 0 ? { faces } : {};
}

function atOf(raw: unknown): { at: number } | Record<string, never> {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? { at: raw } : {};
}
