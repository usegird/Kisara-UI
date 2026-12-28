import type { ChatChoicePlace, ChatImagePlace } from '@/store/settings-fields/chat-image';

export interface ChatColumns {
  readonly left: boolean;
  readonly right: boolean;
}

export interface ChatColumnsSource {
  readonly imagePlace: ChatImagePlace;
  readonly hasImage: boolean;
  readonly choicePlace: ChatChoicePlace;
  readonly choicesShown: boolean;
  readonly dialogPlaces: readonly ChatChoicePlace[];
}

export function columnsOf(source: ChatColumnsSource): ChatColumns {
  const placed = (side: 'left' | 'right'): boolean =>
    (source.hasImage && source.imagePlace === side) ||
    (source.choicesShown && source.choicePlace === side) ||
    source.dialogPlaces.includes(side);
  return { left: placed('left'), right: placed('right') };
}

export function columnCount(columns: ChatColumns): number {
  return Number(columns.left) + Number(columns.right);
}

export function dialogPlaceOf(place: ChatChoicePlace, narrow: boolean): ChatChoicePlace {
  return narrow && (place === 'left' || place === 'right') ? 'aboveInput' : place;
}
