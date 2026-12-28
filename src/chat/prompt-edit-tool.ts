import type { Dictionary } from '@/chat/dictionary';
import type { LoreEntry, OwnLorebook } from '@/chat/lore';
import { entryTitle } from '@/chat/outline';
import { SENT_FIELD } from '@/chat/prompt-edit-fields';
import {
  READ_DICTIONARY_TOOL,
  START_CHAT_TOOL,
  UPDATE_PROMPT_TOOL,
  WRITE_DICTIONARY_TOOL,
} from '@/chat/prompt-edit-parse';
import { MEMORY_BOOK } from '@/chat/reserved-book';
import type { ToolDefinition } from '@/port/llm-port';

export const MEMORY_INDEX_LIMIT = 50;

export type ItemNumbering = 'messages' | 'items';

export type EditCallStatus = 'applied' | 'reverted' | 'pending' | 'invalid';

const NUMBERING_TEXT: Readonly<Record<ItemNumbering, string>> = {
  messages:
    'Point an existing item by "index" (the position of its message in this request, the first ' +
    'message being 1; history messages count too) and "head" (the first words of that message).',
  items:
    'Point an existing item by "index" (its "index" in the current composition) and "head" ' +
    '(the first words of its content).',
};

export function updatePromptToolOf(options: {
  readonly card: boolean;
  readonly numbering: ItemNumbering;
  readonly squashed?: boolean | undefined;
}): ToolDefinition {
  const { card, numbering, squashed = false } = options;
  const targets = ['message', 'newMessage', 'removeMessage', 'prefill', ...(card ? ['card'] : [])];
  const pointing = squashed
    ? 'Point an existing item by "find" (a unique part of its text, copied exactly).'
    : NUMBERING_TEXT[numbering];
  const string = { type: 'string' };
  const fields =
    'Fields by target: message: index, head, and find+replace (a part) or content (the whole ' +
    'text); newMessage: name, place, content; removeMessage: index, head; prefill: content' +
    (card ? '; card: field, content.' : '.');
  return {
    type: 'function',
    function: {
      name: UPDATE_PROMPT_TOOL,
      description:
        'Change the prompt composition. The changes take effect as soon as you call this; the ' +
        `user can undo them. One call per set of changes. ${pointing} ${fields}`,
      parameters: {
        type: 'object',
        properties: {
          title: string,
          changes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                target: { type: 'string', enum: targets },
                index: { type: 'integer' },
                head: string,
                find: string,
                replace: string,
                content: {
                  type: 'string',
                  description: 'The full text. "" for removeMessage and for find+replace.',
                },
                name: string,
                place: { type: 'string', enum: ['before', 'after'] },
                ...(card
                  ? {
                      field: {
                        type: 'string',
                        enum: Object.values(SENT_FIELD),
                        description: 'card only.',
                      },
                    }
                  : {}),
              },
              required: ['target', 'content'],
            },
          },
        },
        required: ['title', 'changes'],
      },
    },
  };
}

const MEMORY_RULES =
  `"${MEMORY_BOOK}" holds what the user asked to remember. The app itself saves it after your ` +
  'reply, so do not add to it and do not call this tool for that. Update or remove its entries ' +
  'only when the user asks to change or forget them.';

export function writeDictionaryToolOf(options: {
  readonly global: boolean;
  readonly memory: boolean;
  readonly index?: string | undefined;
}): ToolDefinition {
  const { global, memory, index = '' } = options;
  const text = (description: string): Record<string, string> => ({ type: 'string', description });
  const description = [
    'Add, update or remove dictionary entries (sent when their keywords appear in recent ' +
      'messages, or always if constant). It takes effect as soon as you call this; the user ' +
      'can undo it.',
    'Point an existing entry by "entry" (its number, the first entry being 1) and "current" ' +
      '(its current title as listed: the comment, or the first line of the content).',
    ...(memory ? [MEMORY_RULES] : []),
    ...(index.length > 0 ? [index] : []),
  ].join('\n');
  return {
    type: 'function',
    function: {
      name: WRITE_DICTIONARY_TOOL,
      description,
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          ...(global ? { scope: { type: 'string', enum: ['chat', 'global'] } } : {}),
          dictionary: text('Name; a new chat dictionary is made if missing. Any name you like.'),
          dialog: {
            type: 'boolean',
            description:
              'true shows this chat dictionary in a dialog where the user turns entries on and ' +
              'off (for plot progression); false hides it. Omit to keep it as is.',
          },
          operations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                action: { type: 'string', enum: ['add', 'update', 'remove'] },
                entry: { type: 'integer' },
                current: { type: 'string' },
                comment: { type: 'string' },
                keywords: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Required for add unless constant.',
                },
                content: text(
                  'The full entry text sent on match. "" for remove, or to keep it on update.',
                ),
                constant: { type: 'boolean', description: 'Always sent.' },
                enabled: {
                  type: 'boolean',
                  description: 'Whether the entry is sent. Default true for add.',
                },
              },
              required: ['action', 'content'],
            },
          },
        },
        required: ['title', 'dictionary', 'operations'],
      },
    },
  };
}

export function readDictionaryToolOf(global: boolean): ToolDefinition {
  return {
    type: 'function',
    function: {
      name: READ_DICTIONARY_TOOL,
      description:
        'Read the entries of a dictionary (numbers, comments, keywords and contents). The user ' +
        'approves the read first; call it only when the entries are needed to update or answer.',
      parameters: {
        type: 'object',
        properties: {
          ...(global ? { scope: { type: 'string', enum: ['chat', 'global'] } } : {}),
          dictionary: { type: 'string', description: 'The dictionary name.' },
          entries: {
            type: 'array',
            items: { type: 'integer' },
            description: 'Entry numbers to read. Omit to read all.',
          },
        },
        required: ['dictionary'],
      },
    },
  };
}

export function startChatToolOf(): ToolDefinition {
  return {
    type: 'function',
    function: {
      name: START_CHAT_TOOL,
      description:
        'When the composition is ready, propose starting the actual chat. "message" is shown ' +
        "in the user's message box after /purge (which stops sending this consultation); the " +
        'user fills it in with Tab, may edit it, and sends it as the first message.',
      parameters: {
        type: 'object',
        properties: {
          message: {
            type: 'string',
            description: "The user's first message, in the user's language.",
          },
        },
        required: ['message'],
      },
    },
  };
}

export function editCallResult(status: EditCallStatus, problems: readonly string[] = []): string {
  const listed = problems.map((problem) => `- ${problem}`).join('\n');
  switch (status) {
    case 'applied':
      return problems.length === 0
        ? 'Applied. Any part whose target could not be found was skipped.'
        : `Applied without these unreadable parts:\n${listed}`;
    case 'reverted':
      return 'Applied, then undone by the user. Do not make the same change again unless asked.';
    case 'pending':
      return `Not applied: the targets of the changes could not be found.\n${listed}`.trim();
    case 'invalid':
      return (
        'The arguments could not be read as a proposal, so nothing was shown. ' +
        `Fix these and call the tool again:\n${listed}`
      );
  }
}

export function memoryIndexText(
  lorebooks: readonly OwnLorebook[],
  globals: readonly Pick<Dictionary, 'name' | 'entries'>[],
): string {
  const memory = globals.find((book) => book.name === MEMORY_BOOK)?.entries ?? [];
  const kept = new Set(
    memory
      .map((entry, at) => ({ entry, at }))
      .sort((a, b) => b.entry.priority - a.entry.priority || a.at - b.at)
      .slice(0, MEMORY_INDEX_LIMIT)
      .map(({ at }) => at),
  );
  const lines = memory.flatMap((entry, at) =>
    kept.has(at) ? [`${String(at + 1)}. ${entry.enabled ? '' : '[off] '}${entryTitle(entry)}`] : [],
  );
  const omitted = memory.length - kept.size;
  const books = [
    ...lorebooks.map((book) => `- ${book.name} (chat, ${String(book.entries.length)} entries)`),
    ...globals.map((book) => `- ${book.name} (global, ${String(book.entries.length)} entries)`),
  ];
  return [
    `Entries of "${MEMORY_BOOK}":`,
    ...(lines.length > 0 ? lines : ['(none)']),
    ...(omitted > 0 ? [`(${String(omitted)} more entries not listed)`] : []),
    'Dictionaries:',
    ...(books.length > 0 ? books : ['(none)']),
  ].join('\n');
}

const TITLES_ONLY =
  'Entries without content did not fit. Read them by giving their numbers in "entries".';

export function dictionaryReadText(
  name: string,
  entries: readonly LoreEntry[] | null,
  fits: (text: string) => boolean,
  numbers: readonly number[] = [],
): string {
  if (entries === null) return `The dictionary "${name}" was not found.`;
  let whole = true;
  const lines = entries.flatMap((entry, at) => {
    if (numbers.length > 0 && !numbers.includes(at + 1)) return [];
    const short = `${String(at + 1)}. ${entryTitle(entry)}`;
    const long = [
      short,
      `   keywords: ${entry.keys.join(', ')}${entry.constant ? ' (constant)' : ''}`,
      ...(entry.enabled ? [] : ['   disabled']),
      `   content: ${entry.content}`,
    ].join('\n');
    whole = whole && fits(long);
    return [whole ? long : short];
  });
  const missing = [...new Set(numbers)].filter((number) => number > entries.length);
  return [
    `Dictionary "${name}":`,
    ...(lines.length > 0 ? lines : ['(no entries)']),
    ...(whole ? [] : [TITLES_ONLY]),
    ...(missing.length > 0 ? [`No such entries: ${missing.join(', ')}`] : []),
  ].join('\n');
}

export function chatEditToolsOf(input: {
  readonly on: boolean;
  readonly remembering?: boolean | undefined;
  readonly squashed: boolean;
  readonly lorebooks: readonly OwnLorebook[];
  readonly globals: readonly Pick<Dictionary, 'name' | 'entries'>[];
}): ToolDefinition[] {
  if (!input.on) return [];
  const global = input.globals.length > 0;
  const readable = [...input.lorebooks, ...input.globals].some((book) => book.entries.length > 0);
  return [
    updatePromptToolOf({ card: true, numbering: 'messages', squashed: input.squashed }),
    ...(input.remembering === true
      ? []
      : [
          writeDictionaryToolOf({
            global,
            memory: true,
            index: memoryIndexText(input.lorebooks, input.globals),
          }),
        ]),
    ...(readable ? [readDictionaryToolOf(global)] : []),
  ];
}
