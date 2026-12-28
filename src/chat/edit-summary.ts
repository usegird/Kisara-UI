import type { EditChange, EditProposal } from '@/chat/prompt-edit';
import { SENT_FIELD } from '@/chat/prompt-edit-fields';

const SHORTENED =
  'In this history its arguments are shortened to the title. It contained these changes ' +
  '(if applied, their contents are in the current composition and dictionaries):';

export function proposalSummaryText(proposal: EditProposal): string {
  if (proposal.changes.length === 0) return '';
  return [SHORTENED, ...proposal.changes.map((change) => `- ${changeSummary(change)}`)].join('\n');
}

function changeSummary(change: EditChange): string {
  switch (change.target) {
    case 'message':
      return `message ${itemOf(change.index)}: ${change.find === null ? 'content' : 'replace'}`;
    case 'removeMessage':
      return `removeMessage ${itemOf(change.index)}`;
    case 'newItem':
      return `newMessage "${change.name}"`;
    case 'character':
      return `card ${SENT_FIELD[change.field]}`;
    case 'prefill':
      return 'prefill';
    case 'dictionary':
      return dictionarySummary(change);
  }
}

function itemOf(index: number | null): string {
  return index === null ? '(found by text)' : String(index);
}

function dictionarySummary(change: Extract<EditChange, { target: 'dictionary' }>): string {
  const book = change.dictionary.length > 0 ? ` in "${change.dictionary}"` : '';
  if (change.action === 'add') {
    const title = change.comment ?? change.keys?.join(', ') ?? '';
    return `add "${title}"${book}`;
  }
  return `${change.action} entry ${String(change.entry ?? 0)} "${change.current}"${book}`;
}
