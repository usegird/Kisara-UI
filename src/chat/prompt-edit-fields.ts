export const CHARACTER_FIELDS = [
  'name',
  'description',
  'personality',
  'scenario',
  'mesExample',
  'firstMes',
] as const;

export type EditCharacterField = (typeof CHARACTER_FIELDS)[number];

export const SENT_FIELD: Readonly<Record<EditCharacterField, string>> = {
  name: 'assistantName',
  description: 'characterDescription',
  personality: 'personalitySummary',
  scenario: 'currentSituation',
  mesExample: 'dialogueExamples',
  firstMes: 'firstMessage',
};
