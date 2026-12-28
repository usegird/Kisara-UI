import { withSourceMarkers } from '@/chat/prompt';
import type { EditCharacterField } from '@/chat/prompt-edit-fields';
import type { CharacterFields, PromptComposition, PromptMarker } from '@/chat/types';

export const FIELD_MARKER: Readonly<Partial<Record<EditCharacterField, PromptMarker>>> = {
  description: 'charDescription',
  personality: 'charPersonality',
  scenario: 'scenario',
  mesExample: 'dialogueExamples',
};

export const ADDITIONAL_INFO_ROW = ':additional-info';

export function changedRowsOf(
  prompt: PromptComposition,
  rows: ReadonlySet<string>,
  fields: readonly EditCharacterField[],
): string[] {
  const markerRow = (marker: PromptMarker): string[] =>
    prompt.items.filter((item) => item.marker === marker).map((item) => item.id);
  const fieldRows = fields.flatMap((field) => {
    const marker = FIELD_MARKER[field];
    return marker === undefined ? [] : markerRow(marker);
  });
  const named = [...rows].flatMap((row) =>
    row === ADDITIONAL_INFO_ROW ? markerRow('additionalInfo') : [row],
  );
  return [...new Set([...named, ...fieldRows])];
}

export function withFieldMarkers(
  prompt: PromptComposition,
  character: CharacterFields,
  fields: readonly EditCharacterField[],
): PromptComposition {
  const markers = fields.flatMap((field) => {
    const marker = FIELD_MARKER[field];
    return marker !== undefined && character[field].trim().length > 0 ? [marker] : [];
  });
  if (markers.length === 0) return prompt;
  const added = withSourceMarkers(prompt);
  return {
    ...added,
    items: added.items.map((item) =>
      item.marker !== null && markers.includes(item.marker) ? { ...item, enabled: true } : item,
    ),
  };
}
