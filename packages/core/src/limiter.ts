/**
 * Bounded concurrency limiter modeled as an explicit state machine.
 *
 * Invariants:
 * - `0 <= active <= max`
 * - `active < max => waiting.length === 0`
 */
export interface LimiterState {
  readonly max: number;
  active: number;
  readonly waiting: Array<() => void>;
}

/** Create initial limiter state for a positive concurrency bound. */
export function createLimiterState(max: number): LimiterState {
  const bound = Number.isFinite(max) && max >= 1 ? Math.floor(max) : 1;

  return {
    max: bound,
    active: 0,
    waiting: [],
  };
}

/** Transition: acquire one slot, awaiting a wake-up when at capacity. */
export async function acquireSlot(state: LimiterState): Promise<void> {
  if (state.active < state.max) {
    state.active += 1;
    return;
  }

  const { promise, resolve } = Promise.withResolvers<void>();
  state.waiting.push(resolve);
  await promise;
}

/**
 * Transition: release one slot, transferring it directly to the next waiter
 * when present so `active` never exceeds `max` and waiters never starve.
 */
export function releaseSlot(state: LimiterState): void {
  const next = state.waiting.shift();

  if (next) {
    // Hand off the active slot directly to the awakened waiter.
    next();
    return;
  }

  if (state.active > 0) {
    state.active -= 1;
  }
}

/** Create a bounded-concurrency task runner backed by `LimiterState`. */
export function createLimiter(max: number): <T>(task: () => Promise<T>) => Promise<T> {
  const state = createLimiterState(max);

  return async <T>(task: () => Promise<T>): Promise<T> => {
    await acquireSlot(state);

    try {
      return await task();
    } finally {
      releaseSlot(state);
    }
  };
}
