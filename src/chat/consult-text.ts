import { EMPTY_CHARACTER } from '@/chat/card';
import {
  CONTEXT_FENCE,
  sentId,
  usesCard,
  type ConsultGuide,
  type ConsultUse,
} from '@/chat/consult';
import {
  CARD_FIELD_FORMAT,
  DICTIONARY_FORMAT,
  FORMAT,
  outlineFormat,
  TAIL,
} from '@/chat/consult-format';
import { CHARACTER_FIELDS, SENT_FIELD } from '@/chat/prompt-edit-fields';
import { MAIN_PROMPT_ID, type Chat, type PromptItem } from '@/chat/types';

const MIN_FENCE_LENGTH = 3;

const USE_GUIDE: Readonly<Record<ConsultUse, readonly string[]>> = {
  blank: [],
  research: [
    'Use: researching a topic and writing it up (summaries, comparisons, reports).',
    'There is no character. Put the role, the audience and the goal into the main prompt,',
    'and these rules into items:',
    '- Restate the request as a precise question first, and ask for what is missing',
    '  (topic, audience, depth, output form) before researching.',
    '- Give every claim its source (name, URL or place, date). Several sources that copy',
    '  one origin count as one.',
    '- When sources disagree, show both sides and say which is newer or more authoritative.',
    '- Say what was not found, and rate confidence (low / moderate / high) by the weakest',
    '  evidence. Keep what was observed apart from how it is interpreted.',
    '- Answer first and method last; group by topic, not by source; use specific numbers.',
    '- Write the output format as a template, and end with a few next steps to offer.',
    'Remove items filled from card fields or the user profile.',
  ],
  learn: [
    'Use: learning a subject with explanations and practice.',
    'There is no character. Put the role (a patient tutor), the subject and the learner goal',
    'into the main prompt, and these rules into items:',
    '- Ask a few short questions about the goal and current level before explaining.',
    '- State what the learner will be able to do after the session.',
    '- Introduce one step per reply: the idea, a concrete example, the key point.',
    '- Check understanding with a short question or exercise before moving on.',
    '- When the learner is stuck, give a hint before the full answer.',
    '- End each reply with a practice task or the next step.',
    '- For medical, legal or financial matters, explain in general and suggest a professional.',
    'Remove items filled from card fields or the user profile.',
  ],
  roleplay: [
    'Use: role-play with a character.',
    'Put who the character is into the card fields, and how to stay in character into the',
    'main prompt (write only the words and actions of {{char}}; never speak for {{user}}).',
    'Also state the reply length and form in the main prompt, such as how many lines of',
    'dialogue and how much description of actions and scenery per reply.',
    'Keep firstMessage and dialogueExamples to that same length, because replies copy them.',
    'Write characterDescription as short labelled lines:',
    '- Basics: name, age (and how old they look), gender, species if not human. If intimate',
    '  scenes may happen, state that the character is an adult.',
    '- Appearance: 3 to 5 distinctive visual impressions, not a list of measurements.',
    '- Role: position in the setting and the relationship to {{user}}.',
    '- Speech: first-person pronoun, what they call {{user}} and each other character, tone.',
    '- Reactions: how they react when teased, praised or pushed, rather than fixed actions.',
    'If an image is attached, take it as the picture of the character unless the user says',
    'otherwise. The picture is not sent once the role-play starts, so the text must carry the',
    'look: write what is visible (hair, eyes, build, clothing, colors, notable items) in the',
    'Appearance line. Do not state personality, age or background as facts read from the',
    'picture; propose ones that fit it and say they can be changed.',
    'Write personalitySummary as a one-line core, one or two flaws, and what they cannot',
    'stand. Do not pile up adjectives or contradicting traits.',
    'Make dialogueExamples the main way to show the voice: a few short lines in different',
    'moods (calm, upset, pleased), and cut descriptions of speech the lines already show.',
    'Keep currentSituation to the present scene. Put background, places and secrets into',
    'the individual dictionary.',
    'In the main prompt, also ask for lines a real person would say: no explaining what the',
    'listener already knows, and facts kept consistent with the card and the history.',
    'If the user gave few details, propose consistent ones that fit the concept and say they',
    'can be changed, or ask a few short questions first.',
  ],
  story: [
    'Use: writing a story together, with the assistant narrating.',
    'Put the narration style, point of view and pacing into the main prompt, the world and',
    'main characters into characterDescription, and the present scene into currentSituation.',
    '{{user}} is the protagonist of the story, not someone the narrator talks with: write the',
    'prompts with {{user}} as the protagonist, never as a dialogue with {{user}} or replies to',
    '{{user}}, and do not create another protagonist.',
    'Let the user steer the plot. Before drafting, agree on the premise, the main characters',
    '(each with a concrete want and one trait beyond the defining one) and the setting.',
    'In the main prompt, ask for:',
    '- Never deciding the actions, words or feelings of {{user}}; at turning points, end the',
    '  reply so the user can choose, with options that differ in kind.',
    '- Every scene doing a job (reveal, relationship, pressure or consequence), shown as',
    '  concrete action and dialogue rather than summary, without wrapping the scene up.',
    '- Consequences of choices showing within a scene or two.',
    '- Established facts never contradicted; open threads paid off or closed on purpose.',
    'Put characters, places, background and established facts that appear only sometimes',
    'into the individual dictionary.',
  ],
  game: [
    'Use: running a text game as the game master.',
    'Put the rules, how checks work and how to offer choices into the main prompt, the',
    'setting into characterDescription, and the present state (place, party, items) into',
    'currentSituation. Never decide the actions of the player. Put places, other characters',
    'and secrets into the individual dictionary.',
    'In the rules, state for each mechanic what it is for, what decides success or failure',
    'and what changes; keep resources with their limits in the present state; offer a real',
    'decision every turn, with options that match moves the player can make; show the result',
    'of each action at once; give an early success and end each session on a hook. Keep',
    'lore optional: the main path must be clear without it.',
    'At each decision, end the reply with numbered options (1., 2., ...) so the player can',
    'answer with a number or in their own words. Also write in the main prompt: if an',
    'offer_choices tool is available, give the options through it instead of writing the list.',
    'If checks use dice, define them in the rules: which dice to roll for which check (e.g.',
    '2d6), what is added (ability scores, modifiers) and what counts as success (e.g. 8 or',
    'more), and what a critical or a fumble does if any. Also write in the main prompt: before',
    'each check, state in the text what is rolled, what is added and the target, then roll',
    'with the roll_dice tool and never make up the numbers. For a check with a target, pass the',
    'modifier and the target so the tool decides success; for a plain random number, omit them',
    'and add and compare yourself. Narrate the outcome from what the tool returns. If the',
    'roll_dice tool is not available, decide the result yourself. Never mention the tool, the',
    'app or its settings in the story.',
  ],
};

const BASICS = [
  'This consultation designs the prompt composition of a chat app (KisaraUI).',
  '',
  'How the app builds the request:',
  '- The system prompt of the chat is always sent first. Proposals cannot change it.',
  '  Put the role and the main instructions into the main prompt item ("main": true),',
  '  which is the first item.',
  '- Then the items in order. Items before the session history are sent as system,',
  '  items after it as user, joined to the message to send.',
  '  An item with a depth is inserted into the history N messages from the end.',
  '- Items with "filledFrom" take their content from elsewhere and cannot be edited:',
  '  sessionHistory (past messages), messageToSend (the latest user message),',
  '  dictionaryHits (matched dictionary entries).',
  '- The prefill starts the assistant reply.',
  '- Empty or disabled items are not sent.',
];

const CARD_BASICS = [
  '- More "filledFrom" sources: characterDescription / personalitySummary /',
  '  currentSituation / dialogueExamples (card fields), userProfile (the user profile).',
  '- Card fields: assistantName ({{char}}), characterDescription, personalitySummary,',
  '  currentSituation (the current situation only, rewritten per scene; not the whole plot),',
  '  dialogueExamples (short example exchanges), firstMessage (the first message).',
  '- Individual dictionaries hold entries sent only when their keywords appear in recent',
  '  messages (or always if constant). Use them for details not needed every time; put',
  '  content needed every time into prompt items instead of constant entries.',
  '  There can be several, each with a name.',
  '- The variables {{char}} and {{user}} stand for the assistant name and the user name.',
];

const BUILD_ON_CURRENT = [
  '',
  'The chat may already have a composition, card fields and dictionaries (see the current',
  'composition below). Build on them: keep what already fits, reuse the premise, characters',
  'and setting already written instead of creating new ones, and propose changes only for',
  'what is missing or conflicts. If a step above already has its result there, say so in',
  'one line and move on to the next step.',
];

const GUIDELINES = [
  '',
  'Design guidelines:',
  '- Put content that stays the same every time first, and content that changes per',
  '  message or scene later (closer to the history), so servers can reuse the prefix cache.',
  '- Keep each item focused on one purpose. Prefer clear, positive instructions.',
  '- Do not put future plot or secrets into always-sent items.',
  '- Remove items the use does not need.',
  '- If the use is unclear, ask a few short questions before proposing.',
];

const STEP_USES: readonly ConsultUse[] = ['story', 'roleplay'];

export function consultContextText(
  chat: Chat,
  use: ConsultUse,
  guide: ConsultGuide | null = null,
): string {
  const card = usesCard(use);
  const outline = guide?.outline ?? STEP_USES.includes(use);
  return [
    ...BASICS,
    ...(card ? CARD_BASICS : []),
    ...(USE_GUIDE[use].length > 0 ? ['', ...USE_GUIDE[use]] : []),
    ...(guide === null || guide.guide.trim().length === 0 ? [] : ['', guide.guide.trim()]),
    ...(guide === null ? [] : BUILD_ON_CURRENT),
    ...GUIDELINES,
    ...FORMAT,
    ...(card ? CARD_FIELD_FORMAT : []),
    ...(card || outline ? DICTIONARY_FORMAT : []),
    ...(outline ? outlineFormat() : []),
    ...TAIL,
    '',
    stateText(chat, use),
  ].join('\n');
}

export function consultGreeting(visible: string, context: string): string {
  const longest = Math.max(0, ...[...context.matchAll(/`+/gu)].map((run) => run[0].length));
  const fence = '`'.repeat(Math.max(MIN_FENCE_LENGTH, longest + 1));
  return `${visible}\n\n${fence}${CONTEXT_FENCE}\n${context}\n${fence}`;
}

function stateText(chat: Chat, use: ConsultUse): string {
  const character = chat.character ?? EMPTY_CHARACTER;
  const card = usesCard(use);
  const books = (chat.lorebooks ?? []).filter((book) => card || book.dialog !== undefined);
  const state = {
    items: chat.prompt.items.map((item) => itemView(chat.prompt.items, item)),
    ...(chat.prompt.prefill.content.length > 0 ? { prefill: chat.prompt.prefill } : {}),
    ...(card
      ? {
          card: Object.fromEntries(
            CHARACTER_FIELDS.flatMap((field) =>
              character[field].length > 0 ? [[SENT_FIELD[field], character[field]]] : [],
            ),
          ),
        }
      : {}),
    ...(card || books.length > 0
      ? {
          individualDictionaries: books.map((book) => ({
            name: book.name,
            entries: book.entries.map((entry, at) => ({
              entry: at + 1,
              keywords: entry.keys,
              content: entry.content,
              ...(entry.constant ? { constant: true } : {}),
              ...(entry.comment.length > 0 ? { comment: entry.comment } : {}),
              ...(entry.enabled ? {} : { enabled: false }),
            })),
            ...(book.dialog === undefined ? {} : { dialog: true }),
          })),
        }
      : {}),
  };
  return `Current composition (JSON):\n${JSON.stringify(state)}`;
}

function itemView(items: readonly PromptItem[], item: PromptItem): Record<string, unknown> {
  const history = items.findIndex((entry) => entry.marker === 'chatHistory');
  const section =
    item.position.kind === 'depth'
      ? `depth ${String(item.position.depth)}`
      : history >= 0 && items.indexOf(item) > history
        ? 'after'
        : 'before';
  return {
    ...(item.id === MAIN_PROMPT_ID ? { main: true } : {}),
    ...(item.name.trim().length > 0 ? { name: item.name } : {}),
    ...(item.marker !== null
      ? { filledFrom: sentId(item.marker) }
      : item.content.length > 0
        ? { content: item.content }
        : {}),
    section,
    enabled: item.enabled,
  };
}
