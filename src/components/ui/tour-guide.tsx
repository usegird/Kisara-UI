import { useRef } from 'react';

import { ReturnFocus } from '@/components/ui/return-focus';
import { tourTab } from '@/components/ui/tour-anchors';
import { TourBubble } from '@/components/ui/tour-bubble';
import { TourOutline } from '@/components/ui/tour-outline';
import { useTourSide, type TourPlacement } from '@/hooks/ui/use-tour-bubble';
import {
  usePrepare,
  useStepTriggers,
  useTargetView,
  type TargetView,
} from '@/hooks/ui/use-tour-progress';
import { useTourTarget } from '@/hooks/ui/use-tour-target';
import { t, type MessageKey } from '@/i18n';
import { useTabsStore } from '@/store/use-tabs-store';
import {
  tourContext,
  useTourStore,
  type TourDefinition,
  type TourEntry,
  type TourStep,
} from '@/store/use-tour-store';

const LAYER_CLASS = 'z-50';

const MISSING_TOP = 56;

const MISSING_PLACEMENT: TourPlacement = { side: 'bottom', fits: true };

const AWAY_BODY: MessageKey = 'tour.returnToTab';

type Perform = () => void | Promise<void>;

const TOP_CENTER = {
  getBoundingClientRect: (): DOMRect =>
    DOMRect.fromRect({ x: globalThis.innerWidth / 2, y: MISSING_TOP, width: 0, height: 0 }),
};

function anchorKeyOf(anchor: object | null): string {
  if (anchor === null) return 'none';
  return anchor === TOP_CENTER ? 'top' : 'element';
}

export function TourGuide(): React.ReactElement | null {
  const tour = useTourStore((state) => state.tour);
  const run = useTourStore((state) => state.run);
  const index = useTourStore((state) => state.index);
  if (tour === null) return null;
  const step = tour.steps[index] ?? tour.steps[0];
  return (
    <ReturnFocus key={run}>
      <TourStepView key={index} tour={tour} step={step} index={index} />
    </ReturnFocus>
  );
}

interface TourStepViewProps {
  readonly tour: TourDefinition;
  readonly step: TourStep;
  readonly index: number;
}

function TourStepView({ tour, step, index }: TourStepViewProps): React.ReactElement {
  const activeTab = useTabsStore((state) => state.activeId);
  const scope = step.scope;
  const boundTab = useTourStore((state) =>
    scope !== undefined && Object.hasOwn(state.tabs, scope) ? state.tabs[scope] : undefined,
  );
  const away = boundTab !== undefined && boundTab !== activeTab;
  const element = useTourTarget(away ? tourTab(boundTab) : step.target);
  const view = useTargetView(element);
  const entry = useTourStore((state) => state.entry);
  const next = useTourStore((state) => state.next);
  const back = useTourStore((state) => state.back);
  const end = useTourStore((state) => state.end);
  const performing = useRef(false);

  const advance = (how: TourEntry): void => {
    if (step.bind !== undefined) {
      useTourStore.getState().bindTab(step.bind, useTabsStore.getState().activeId);
    }
    next(how);
  };

  const prepare = step.prepare;
  const { failed: prepareFailed, attempt } = usePrepare(prepare, element);

  useStepTriggers(
    {
      element,
      advanceOn: away ? undefined : step.advanceOn,
      advanceOnClickOf: away ? undefined : step.advanceOnClickOf,
      doneWhen: away ? undefined : step.doneWhen,
    },
    () => {
      if (!performing.current) advance('target');
    },
  );

  const placement = useTourSide(element, away ? undefined : step.side);
  const missing = view === 'missing';
  const fix = fixOf({ away, boundTab, missing, prepare });
  const perform = fix ?? performOf(step, element);

  const onPrimaryClick = (): void => {
    if (perform === null) {
      advance('button');
      return;
    }
    if (fix !== null) {
      attempt(fix);
      return;
    }
    const { run, index: before } = useTourStore.getState();
    performing.current = true;
    Promise.resolve()
      .then(perform)
      .then(
        () => {
          performing.current = false;
          const state = useTourStore.getState();
          if (state.tour !== null && state.run === run && state.index === before) {
            advance('button');
          }
        },
        () => {
          performing.current = false;
        },
      );
  };

  const title = away ? undefined : step.title;
  const anchor = element ?? (missing ? TOP_CENTER : null);
  const anchorKey = anchorKeyOf(anchor);
  return (
    <>
      <TourOutline key={anchorKey} element={element} layerClass={LAYER_CLASS} />
      <TourBubble
        key={anchorKey}
        anchor={anchor}
        placement={element === null ? MISSING_PLACEMENT : placement}
        layerClass={LAYER_CLASS}
        entry={entry}
        titleId={`tour-${tour.id}-title`}
        title={title === undefined ? undefined : t(title)}
        body={t(away ? AWAY_BODY : step.body)}
        notice={noticeOf(view, waitingOf(step, away, prepareFailed))}
        index={index}
        total={tour.steps.length}
        primaryLabel={primaryLabelOf({
          fix: fixLabelOf(away, fix),
          canPerform: perform !== null,
          isLast: index === tour.steps.length - 1,
        })}
        onPrimary={onPrimaryClick}
        onBack={back}
        onNext={() => advance('button')}
        onEnd={end}
      />
    </>
  );
}

function fixOf({
  away,
  boundTab,
  missing,
  prepare,
}: {
  readonly away: boolean;
  readonly boundTab: string | undefined;
  readonly missing: boolean;
  readonly prepare: (() => void) | undefined;
}): Perform | null {
  if (away && boundTab !== undefined) return () => useTabsStore.getState().selectTab(boundTab);
  if (missing && prepare !== undefined) return prepare;
  return null;
}

function fixLabelOf(away: boolean, fix: Perform | null): MessageKey | null {
  if (fix === null) return null;
  return away ? 'tour.perform' : 'tour.show';
}

function waitingOf(step: TourStep, away: boolean, prepareFailed: boolean): MessageKey | undefined {
  return away || prepareFailed ? undefined : step.waiting;
}

function noticeOf(view: TargetView, waiting: MessageKey | undefined): string | undefined {
  if (view === 'missing') return t(waiting ?? 'tour.targetMissing');
  if (view === 'covered') return t('tour.targetCovered');
  return undefined;
}

function performOf(step: TourStep, element: HTMLElement | null): Perform | null {
  const action = step.action;
  if (action !== undefined) return () => action(tourContext());
  if (step.advanceOn !== 'click' || element === null) return null;
  return () => {
    if (element instanceof HTMLButtonElement && element.disabled) {
      return Promise.reject(new Error('the target button is disabled'));
    }
    element.click();
  };
}

function primaryLabelOf({
  fix,
  canPerform,
  isLast,
}: {
  readonly fix: MessageKey | null;
  readonly canPerform: boolean;
  readonly isLast: boolean;
}): string {
  if (fix !== null) return t(fix);
  if (canPerform) return t('tour.perform');
  return isLast ? t('tour.done') : t('tour.next');
}
