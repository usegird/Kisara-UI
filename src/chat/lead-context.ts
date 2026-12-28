import type { PromptPart } from '@/chat/assemble-rounds';
import { CONTEXT_FENCE } from '@/chat/consult';

const CONTEXT_PART = new RegExp(`^(\`{3,})${CONTEXT_FENCE}\\n([\\s\\S]*?)\\n\\1$`, 'mu');

export function withLeadContext(part: PromptPart): PromptPart[] {
  const found = CONTEXT_PART.exec(part.content);
  if (found === null) return [part];
  const visible = part.content.replace(found[0], '').trim();
  return [
    { itemId: null, role: 'system', content: found[2] ?? '' },
    ...(visible.length === 0 ? [] : [{ ...part, content: visible }]),
  ];
}
