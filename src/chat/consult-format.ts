import { UPDATE_PROMPT_TOOL, WRITE_DICTIONARY_TOOL } from '@/chat/prompt-edit-parse';

export const FORMAT = [
  '',
  `To change the composition, call the tool ${UPDATE_PROMPT_TOOL} with one JSON`,
  'object: {"title": string, "changes": [change, ...]} (one call per set of changes; do not write the',
  'call as text).',
  'Point an existing item as the tool description says (the position of its message in the',
  'request and its first words). Each change is one of:',
  '- {"target": "message", "index": number, "head": string, "content": new whole text}',
  '- {"target": "message", "index": number, "head": string, "find": exact text in the item,',
  '  "replace": new text for that part}',
  '- {"target": "newMessage", "name": string, "place": "before" | "after", "content": string}',
  '  (added at the end of the section before or after the session history)',
  '- {"target": "removeMessage", "index": number, "head": string}',
  '- {"target": "prefill", "content": string}',
];

export const CARD_FIELD_FORMAT = [
  '- {"target": "card", "field": "assistantName" | "characterDescription"',
  '  | "personalitySummary" | "currentSituation" | "dialogueExamples" | "firstMessage",',
  '  "content": string}',
];

export const DICTIONARY_FORMAT = [
  `To add, update or remove dictionary entries, call ${WRITE_DICTIONARY_TOOL} with`,
  '{"title": string, "dictionary": name, "operations": [operation, ...]} (one dictionary per',
  'call). Pick the dictionary whose name fits, or give a new name to add a new dictionary.',
  'Each operation is one of:',
  '- {"action": "add", "keywords": [string, ...], "content": string, "constant": boolean,',
  '  "comment": string, "enabled": boolean} ("enabled" defaults to true)',
  '- {"action": "update", "entry": number, "current": its current comment, and the fields to',
  '  change}',
  '- {"action": "remove", "entry": number, "current": its current comment}',
];

export const TAIL = [
  'Only these can be changed. You cannot change the system prompt, generation settings',
  'or the order of items.',
  'Prefer filling existing empty items over adding new ones.',
  'Changes take effect as soon as you call the tool, and the user can undo them, so explain',
  'briefly what you change. Changes described only in text are not applied: whenever you make',
  'a change, call the tool.',
  'Your reply ends when you call a tool, so write everything you want to show first and call',
  'the tools last. Never say a change was made unless you called the tool for it.',
  'If these tools are not available, the update feature is turned off: write each change as',
  'text the user can enter by hand (which item, card field or dictionary entry, and its whole',
  'text), and mention that turning on "Prompt/dictionary updates" in the Features tab lets',
  'you make the changes for them.',
  'When the composition is ready and the user is about to start the actual chat (the story,',
  'roleplay, game, research or lesson), call start_chat with the first message the user would',
  'send, so they can start by pressing Tab in the message box. If start_chat is not available,',
  'tell them to type',
  '/purge first so this consultation is not sent with it, or to fork the chat from your last',
  'message and type /purge there.',
  'Reply in the same language as the user.',
];

export function outlineFormat(): string[] {
  return [
    '',
    'Write the outline only as dictionary entries, in one ' + WRITE_DICTIONARY_TOOL + ' call.',
    'An outline written only as text is not applied, so once the user agrees on the sections,',
    'make that call (all the steps in one call) instead of writing the outline in prose.',
    "Give the dictionary a name that fits the use, in the user's language (e.g. the story",
    'title with "chapters"), and set "dialog": true so the user can turn the steps on and off',
    'in a dialog for plot progression. Write each step as one operation of this form:',
    '{"action": "add", "keywords": [], "constant": true, "enabled": false,',
    '"comment": "<step title>", "content": "<instruction>"}',
    'The comment is shown as the title. Keywords are only conditions for sending an entry, so',
    'leave them empty for these constant steps,',
    'and set "enabled": true only on the first step, so that only it is sent at first.',
    'Never put outline steps into prompt items or card fields: those are sent every time and',
    'cannot be turned on and off. Put nothing else into the outline dictionary: content used',
    'every time (premise, setting, way of writing) goes into prompt items, and characters into',
    'another dictionary keyed by their names (not constant).',
    'Names starting with "##" are reserved.',
    "In what you show and write, call the steps by a word in the user's language that fits",
    'the use (chapters for a story; steps, phases, scenes or questions otherwise). In',
    // eslint-disable-next-line no-restricted-syntax -- LLM に送る文の語。画面の文言ではない
    'Japanese, never call them 段.',
    '"comment": a title that tells what the step is about at a glance: the name of its',
    'section, if any, then a few words on what happens or changes (e.g. "Rise: the promise',
    'to deliver"), never the section name alone. "content": the whole instruction sent while',
    'that step is written. Make each entry self-contained: the goal of the larger section it',
    'belongs to, the situation of the step (place, time, the state just before), what',
    'happens in the step, the state at its end, and not to go into the events of the next',
    'step. Write the state at its end so that it leads into the beginning of the next step',
    '(where people are, what is left open), because the next entry is not sent while this',
    'step is written.',
    'Do not change currentSituation; the situation of each step belongs in its entry.',
    ...STEP_READING,
  ];
}

const STEP_READING = [
  'Several steps may be turned on at once. When you write the steps, also add in an',
  `${UPDATE_PROMPT_TOOL} call one prompt item (target "newMessage", place "before", named`,
  `"Reading the outline" in the user's language) whose content says: the earliest turned-on`,
  'step is where the story is now; later turned-on steps only hint at how to lead in and which',
  'way to head, and their endings are not written. Skip it if the composition already has',
  'such an item.',
];
