export function setting(name, fallback, max = 75000) {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 && n <= max ? n : fallback;
}
const failure = (statusCode, message) =>
  Object.assign(new Error(message), { statusCode });
export const timeout = () =>
  failure(504, "Operation timed out. Please try again.");

export async function bounded(fn, ms, parent) {
  parent?.throwIfAborted();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(timeout()), ms);
  const signal = parent ? AbortSignal.any([parent, ctrl.signal]) : ctrl.signal;
  let cancel;
  const stopped = new Promise((_, reject) => {
    cancel = () => reject(signal.reason);
    signal.addEventListener("abort", cancel);
  });
  try {
    return await Promise.race([stopped, fn(signal)]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

export function createSemaphore(
  max,
  capacity = 20,
  waitMs = 8000,
  duration = 45000,
) {
  let active = 0;
  const queue = new Set();
  const busy = () =>
    failure(503, "Processing is busy. Please try again shortly.");
  return {
    async run(fn, signal) {
      signal?.throwIfAborted();
      if (active < max) active++;
      else {
        if (queue.size >= capacity) throw busy();
        await new Promise((resolve, reject) => {
          const cleanup = () => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", cancel);
            queue.delete(admit);
          };
          const admit = () => {
            cleanup();
            resolve();
          };
          const cancel = () => {
            cleanup();
            reject(signal?.reason ?? busy());
          };
          const timer = setTimeout(cancel, waitMs);
          queue.add(admit);
          signal?.addEventListener("abort", cancel);
        });
      }
      try {
        return await bounded(fn, duration, signal);
      } finally {
        if (queue.size) queue.values().next().value();
        else active--;
      }
    },
    get activeCount() {
      return active;
    },
    get pendingCount() {
      return queue.size;
    },
  };
}
export const aiSemaphore = createSemaphore(
  setting("AI_CONCURRENCY", 4, 16),
  setting("AI_QUEUE_SIZE", 20, 100),
  setting("AI_WAIT_MS", 8000, 10000),
  setting("AI_EXEC_MS", 45000),
);
