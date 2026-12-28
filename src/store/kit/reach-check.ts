export const REACH_CHECK_GAP_MS = 10_000;
export const MAX_REQUEST_SUSPICIONS = 3;

export interface ReachCheckDeps {
  readonly check: () => Promise<boolean>;
  readonly suspect: () => void;
  readonly now?: (() => number) | undefined;
}

export interface ReachCheck {
  readonly onUnreachable: () => void;
  readonly reset: () => void;
}

export function createReachCheck(deps: ReachCheckDeps): ReachCheck {
  let checking = false;
  let checkedAt = Number.NEGATIVE_INFINITY;
  let suspicions = 0;
  const now = deps.now ?? (() => Date.now());

  return {
    onUnreachable: () => {
      const at = now();
      if (checking || suspicions >= MAX_REQUEST_SUSPICIONS) return;
      if (at - checkedAt < REACH_CHECK_GAP_MS) return;
      checking = true;
      checkedAt = at;
      void deps.check().then((alive) => {
        checking = false;
        if (alive) return;
        suspicions += 1;
        deps.suspect();
      });
    },
    reset: () => {
      suspicions = 0;
      checkedAt = Number.NEGATIVE_INFINITY;
    },
  };
}
