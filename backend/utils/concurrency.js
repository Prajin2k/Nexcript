/**
 * Simple in-process semaphore to bound concurrent AI or OCR operations.
 */
export const createSemaphore = (maxConcurrent) => {
  let active = 0;
  const queue = [];

  const acquire = () => {
    if (active < maxConcurrent) {
      active += 1;
      return Promise.resolve();
    }
    return new Promise((resolve) => queue.push(resolve));
  };

  const release = () => {
    active = Math.max(0, active - 1);
    if (queue.length > 0 && active < maxConcurrent) {
      active += 1;
      const next = queue.shift();
      next();
    }
  };

  return {
    async run(fn) {
      await acquire();
      try {
        return await fn();
      } finally {
        release();
      }
    },
    get activeCount() {
      return active;
    },
  };
};

export const aiSemaphore = createSemaphore(4);
export const ocrSemaphore = createSemaphore(2);
