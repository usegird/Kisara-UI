import type { Attachment, Candidate, ChatMessage } from '@/chat/types';
import { approxBytes } from '@/lib/approx-bytes';
import { isRecord, isUnknownArray } from '@/lib/guards';

const IMAGE_DATA_PREFIX = 'data:image/';

const KIND_WORDS = { image: 'image', text: 'file' } as const;

export type AttachmentData = ReadonlyMap<string, string>;

export function attachedImageUrls(attachments: readonly Attachment[] | undefined): string[] {
  return (attachments ?? []).flatMap((item) =>
    item.kind === 'image' && item.data !== undefined ? [item.data] : [],
  );
}

export function documentText(item: Attachment): string {
  if (item.kind !== 'text' || item.data === undefined) return '';
  const name = item.name.replace(/["<>]/g, "'");
  const summary = item.summarized === true ? ' summary="true"' : '';
  return `<document name="${name}"${summary}>\n${item.data}\n</document>`;
}

export function withDocuments(
  content: string,
  attachments: readonly Attachment[] | undefined,
): string {
  const documents = (attachments ?? []).map(documentText);
  return [...documents, content].filter((part) => part.length > 0).join('\n\n');
}

export function withRemovedMarks(
  content: string,
  attachments: readonly Attachment[] | undefined,
): string {
  const removed = (attachments ?? []).filter((item) => item.data === undefined);
  const marks = removed.map(
    (item) => `[Attached ${KIND_WORDS[item.kind]}: ${item.name} (no longer available)]`,
  );
  return joinLines(content, marks);
}

export function withAttachmentNames(
  content: string,
  attachments: readonly Attachment[] | undefined,
): string {
  return joinLines(
    content,
    (attachments ?? []).map((item) => `[Attached ${KIND_WORDS[item.kind]}: ${item.name}]`),
  );
}

export function withoutData({ kind, name, summarized }: Attachment): Attachment {
  return { kind, name, ...(summarized === true ? { summarized } : {}) };
}

export function withoutAttachmentData(
  messages: readonly ChatMessage[],
  upTo?: string,
): readonly ChatMessage[] {
  const end =
    upTo === undefined ? messages.length : messages.findIndex((message) => message.id === upTo);
  if (!messages.some(hasData)) return messages;
  return messages.map((message, index) =>
    index > end || !hasData(message) ? message : withDataOf(message, () => undefined),
  );
}

export function attachmentDataOf(messages: readonly ChatMessage[]): AttachmentData {
  const found = new Map<string, string>();
  for (const message of messages) {
    message.candidates.forEach((candidate, candidateIndex) => {
      candidate.attachments?.forEach(({ data }, index) => {
        if (data !== undefined) found.set(dataKey(message.id, candidateIndex, index), data);
      });
    });
  }
  return found;
}

export function withAttachmentData(
  messages: readonly ChatMessage[],
  stored: AttachmentData,
): readonly ChatMessage[] {
  if (stored.size === 0) return messages;
  const dataOf = (key: string, item: Attachment): string | undefined => {
    const data = item.data ?? stored.get(key);
    return item.kind === 'image' && data?.startsWith(IMAGE_DATA_PREFIX) !== true ? undefined : data;
  };
  return messages.map((message) =>
    message.candidates.some((candidate) => candidate.attachments !== undefined)
      ? withDataOf(message, dataOf)
      : message,
  );
}

export function attachmentBytes(message: ChatMessage): number {
  return message.candidates
    .flatMap((candidate) => candidate.attachments ?? [])
    .reduce((sum, { data }) => sum + (data === undefined ? 0 : approxBytes(data)), 0);
}

export function parseAttachments(
  raw: unknown,
): { attachments: Attachment[] } | Record<string, never> {
  if (!isUnknownArray(raw)) return {};
  const attachments = raw.flatMap((item): Attachment[] =>
    isRecord(item) &&
    (item.kind === 'image' || item.kind === 'text') &&
    typeof item.name === 'string'
      ? [
          withoutData({
            kind: item.kind,
            name: item.name,
            ...(item.summarized === true ? { summarized: true } : {}),
          }),
        ]
      : [],
  );
  return attachments.length === 0 ? {} : { attachments };
}

export function withAttachmentReplaced(
  messages: readonly ChatMessage[],
  from: Attachment,
  to: Attachment,
): readonly ChatMessage[] {
  const replaced = (candidate: Candidate): Candidate =>
    candidate.attachments?.includes(from) === true
      ? { ...candidate, attachments: candidate.attachments.map((it) => (it === from ? to : it)) }
      : candidate;
  return messages.map((message) => ({
    ...message,
    candidates: message.candidates.map(replaced),
  }));
}

function dataKey(messageId: string, candidateIndex: number, index: number): string {
  return `${messageId}.${String(candidateIndex)}.${String(index)}`;
}

function joinLines(content: string, marks: readonly string[]): string {
  return [content, ...marks].filter((line) => line.length > 0).join('\n');
}

function hasData(message: ChatMessage): boolean {
  return message.candidates.some(
    (candidate) => candidate.attachments?.some((item) => item.data !== undefined) === true,
  );
}

function withDataOf(
  message: ChatMessage,
  dataOf: (key: string, item: Attachment) => string | undefined,
): ChatMessage {
  const candidates = message.candidates.map((candidate, candidateIndex): Candidate => {
    if (candidate.attachments === undefined) return candidate;
    const attachments = candidate.attachments.map((item, index): Attachment => {
      const data = dataOf(dataKey(message.id, candidateIndex, index), item);
      return { ...withoutData(item), ...(data === undefined ? {} : { data }) };
    });
    return { ...candidate, attachments };
  });
  return { ...message, candidates };
}
