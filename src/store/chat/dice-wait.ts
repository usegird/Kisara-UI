import { pendingRollIds, rollPendingDice, withDecidedFaces } from '@/chat/dice-roll';
import type { Chat } from '@/chat/types';
import { useDiceRollingStore } from '@/store/use-dice-rolling-store';
import { useSettingsStore } from '@/store/use-settings-store';

const MS_PER_SECOND = 1000;

const REVEAL_MS = 1000;
const REVEAL_FROM_MS = 2000;

export interface DiceWaitAccess {
  readonly read: () => Chat | undefined;
  readonly write: (chat: Chat) => boolean;
  readonly resume: () => void;
}

export function rollAfterWait(access: DiceWaitAccess): void {
  const waiting = pendingRollIds(access.read());
  if (waiting.length === 0) return;
  const { setRolling, setRevealing } = useDiceRollingStore.getState();
  const { chatDiceAnimation, chatDiceWaitSeconds } = useSettingsStore.getState();
  const wait = chatDiceAnimation ? chatDiceWaitSeconds * MS_PER_SECOND : 0;
  const reveal = wait >= REVEAL_FROM_MS ? REVEAL_MS : 0;
  if (wait > 0) setRolling(waiting, true);
  const finish = (): void => {
    setRevealing(waiting, false);
    const current = access.read();
    const rolled = current === undefined ? null : rollPendingDice(current, Math.random);
    if (rolled === null || !access.write(rolled.chat) || !rolled.resume) return;
    access.resume();
  };
  setTimeout(() => {
    setRolling(waiting, false);
    if (reveal === 0) {
      finish();
      return;
    }
    const current = access.read();
    const decided = current === undefined ? null : withDecidedFaces(current, Math.random);
    if (decided === null || !access.write(decided)) return;
    setRevealing(waiting, true);
    setTimeout(finish, reveal);
  }, wait - reveal);
}
