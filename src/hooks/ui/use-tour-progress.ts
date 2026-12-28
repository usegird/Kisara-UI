import { useEffect, useEffectEvent, useRef, useState } from 'react';

import {
  tourContext,
  type TourAdvanceEvent,
  type TourContext,
  type TourDone,
} from '@/store/use-tour-store';

const MISSING_GRACE_MS = 800;

const OWN_LAYERS = '[data-tour-bubble], [data-tour-outline]';

export type TargetView = 'shown' | 'covered' | 'missing' | 'pending';

export interface StepTriggers {
  readonly element: HTMLElement | null;
  readonly advanceOn: TourAdvanceEvent | undefined;
  readonly advanceOnClickOf: ((context: TourContext) => string | undefined) | undefined;
  readonly doneWhen: TourDone | undefined;
}

export function useStepTriggers(triggers: StepTriggers, onTrigger: () => void): void {
  const { element, advanceOn, advanceOnClickOf, doneWhen } = triggers;
  const trigger = useEffectEvent(onTrigger);

  useEffect(() => {
    if (element === null || advanceOn === undefined || advanceOn === 'removed') return;
    const onTargetEvent = (): void => trigger();
    element.addEventListener(advanceOn, onTargetEvent);
    return () => element.removeEventListener(advanceOn, onTargetEvent);
  }, [element, advanceOn]);

  const seen = useRef(false);
  useEffect(() => {
    if (advanceOn !== 'removed') return;
    if (element !== null) seen.current = true;
    else if (seen.current) trigger();
  }, [advanceOn, element]);

  useEffect(() => {
    const name = advanceOnClickOf?.(tourContext());
    if (name === undefined) return;
    const onClick = (event: MouseEvent): void => {
      const hit = event.target instanceof Element ? event.target.closest('[data-tour]') : null;
      if (hit instanceof HTMLElement && hit.dataset.tour?.split(' ').includes(name) === true) {
        trigger();
      }
    };
    globalThis.document.addEventListener('click', onClick, true);
    return () => globalThis.document.removeEventListener('click', onClick, true);
  }, [advanceOnClickOf]);

  useDoneWhen(doneWhen, onTrigger);
}

export function useDoneWhen(done: TourDone | undefined, onDone: () => void): void {
  const notify = useEffectEvent(onDone);

  useEffect(() => {
    if (done === undefined) return;
    const check = done.start(tourContext());
    let previous = check();
    let frame = 0;
    const recheck = (): void => {
      frame = 0;
      const now = check();
      if (now && !previous) notify();
      previous = now;
    };
    const schedule = (): void => {
      if (frame === 0) frame = globalThis.requestAnimationFrame(recheck);
    };
    const stops = (done.watch ?? []).map((store) => store.subscribe(schedule));
    const observer = new MutationObserver(schedule);
    observer.observe(globalThis.document.body, { childList: true, subtree: true });
    return () => {
      for (const stop of stops) stop();
      observer.disconnect();
      if (frame !== 0) globalThis.cancelAnimationFrame(frame);
    };
  }, [done]);
}

export interface PrepareState {
  readonly failed: boolean;
  readonly attempt: (run: () => void | Promise<void>) => void;
}

export function usePrepare(
  prepare: (() => void) | undefined,
  element: HTMLElement | null,
): PrepareState {
  const [failed, setFailed] = useState(false);
  if (failed && element !== null) setFailed(false);

  useEffect(() => {
    if (prepare !== undefined) void succeeds(prepare).then((ok) => setFailed(!ok));
  }, [prepare]);

  return { failed, attempt: (run) => void succeeds(run).then((ok) => setFailed(!ok)) };
}

async function succeeds(run: () => void | Promise<void>): Promise<boolean> {
  try {
    await run();
    return true;
  } catch {
    return false;
  }
}

export function useTargetView(element: HTMLElement | null): TargetView {
  const [expired, setExpired] = useState(false);
  const [covered, setCovered] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (element !== null) return;
    const timer = globalThis.setTimeout(() => setExpired(true), MISSING_GRACE_MS);
    return () => {
      globalThis.clearTimeout(timer);
      setExpired(false);
    };
  }, [element]);

  useEffect(() => {
    if (element === null) return;
    let frame = 0;
    const recheck = (): void => {
      frame = 0;
      const now = isCovered(element) ? element : null;
      setCovered((current) => (current === now ? current : now));
    };
    const schedule = (): void => {
      if (frame === 0) frame = globalThis.requestAnimationFrame(recheck);
    };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(globalThis.document.body, { childList: true, subtree: true });
    globalThis.addEventListener('resize', schedule);
    globalThis.addEventListener('scroll', schedule, true);
    return () => {
      observer.disconnect();
      globalThis.removeEventListener('resize', schedule);
      globalThis.removeEventListener('scroll', schedule, true);
      if (frame !== 0) globalThis.cancelAnimationFrame(frame);
    };
  }, [element]);

  if (element === null) return expired ? 'missing' : 'pending';
  return covered === element ? 'covered' : 'shown';
}

function isCovered(element: HTMLElement): boolean {
  if (typeof globalThis.document.elementsFromPoint !== 'function') return false;
  const rect = element.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  if (x < 0 || y < 0 || x > globalThis.innerWidth || y > globalThis.innerHeight) return false;
  const top = globalThis.document
    .elementsFromPoint(x, y)
    .find((hit) => hit.closest(OWN_LAYERS) === null);
  if (top === undefined) return false;
  return !element.contains(top) && !top.contains(element);
}
