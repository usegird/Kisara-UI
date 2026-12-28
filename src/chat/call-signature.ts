import type { PromptPart } from '@/chat/assemble-rounds';
import type { CallSignature } from '@/chat/round-types';
import type { ToolCallRequest } from '@/port/llm-port';

interface Signed<S> {
  readonly signature?: S | undefined;
}

export function dropCalls<T extends Signed<CallSignature>>(
  calls: readonly T[],
  isDropped: (call: T) => boolean,
): T[] {
  const kept = calls.filter((call) => !isDropped(call));
  return withLeadingSignature(kept, signatureOf(calls));
}

export function withLeadingSignature<S, T extends Signed<S>>(
  calls: readonly T[],
  fallback: S | undefined,
): T[] {
  const signed = calls.filter((call) => call.signature !== undefined);
  if (signed.length > 0) {
    return [...signed, ...calls.filter((call) => call.signature === undefined)];
  }
  const [first, ...rest] = calls;
  if (first === undefined || fallback === undefined) return [...calls];
  return [{ ...first, signature: fallback }, ...rest];
}

export function signatureOf<S>(calls: readonly Signed<S>[]): S | undefined {
  return calls.find((call) => call.signature !== undefined)?.signature;
}

export function signatureFor(
  signature: CallSignature | undefined,
  profileId: string | null | undefined,
): string | undefined {
  return signature?.profileId === profileId ? signature?.value : undefined;
}

export function withSignatures(parts: readonly PromptPart[]): PromptPart[] {
  const lastUser = parts.findLastIndex((part) => part.role === 'user');
  return parts.map((part, index) => {
    if (index < lastUser || part.toolCalls === undefined) return part;
    const toolCalls = part.toolCalls.map((call, position) =>
      signedCall(call, part.signatures?.[position]),
    );
    return { ...part, toolCalls };
  });
}

function signedCall(call: ToolCallRequest, signature: string | undefined): ToolCallRequest {
  if (signature === undefined) return call;
  return { ...call, extra_content: { google: { thought_signature: signature } } };
}
