import { ProposalFaceContext } from '@/components/comfy/flow/proposal-context';
import type { ProposalFace } from '@/store/kit/proposal-face';

const GRABBABLE = '[aria-roledescription], li, section';
const PRESSABLE = '[data-proposal-action]';
const GRAB_KEYS: ReadonlySet<string> = new Set(['Enter', ' ']);

export interface ProposalLockProps {
  readonly face: ProposalFace | null;
  readonly children: React.ReactNode;
}

export function ProposalLock({ face, children }: ProposalLockProps): React.ReactElement {
  const locked = face !== null;
  const stopGrab = (event: React.SyntheticEvent): void => {
    if (locked && isGrabbable(event.target)) event.stopPropagation();
  };
  const onKeyDownCapture = (event: React.KeyboardEvent): void => {
    if (GRAB_KEYS.has(event.key)) stopGrab(event);
  };
  const onContextMenuCapture = (event: React.SyntheticEvent): void => {
    if (locked) event.stopPropagation();
  };
  return (
    <fieldset
      className="contents"
      disabled={locked}
      onMouseDownCapture={stopGrab}
      onTouchStartCapture={stopGrab}
      onKeyDownCapture={onKeyDownCapture}
      onContextMenuCapture={onContextMenuCapture}
    >
      <ProposalFaceContext value={face}>{children}</ProposalFaceContext>
    </fieldset>
  );
}

function isGrabbable(target: EventTarget): boolean {
  if (!(target instanceof Element) || target.closest(PRESSABLE) !== null) return false;
  return target.closest(GRABBABLE) !== null;
}
