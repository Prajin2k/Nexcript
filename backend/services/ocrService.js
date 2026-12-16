import { createWorker } from "tesseract.js";
import { env } from "../config/env.js";
import { createSemaphore } from "../utils/concurrency.js";
import { withTimeout } from "../utils/aiHelpers.js";
import {
  getImageDimensions,
  MAX_IMAGE_DIMENSION,
} from "../utils/fileValidation.js";

const OCR_TIMEOUT_MS = 45000;
const MAX_OCR_QUEUE = 5;

const ocrSemaphore = createSemaphore(env.OCR_CONCURRENCY);
const activeWorkers = new Set();
let waitingCount = 0;

/**
 * Terminates all active OCR workers during graceful server shutdown.
 */
export const terminateActiveOCRWorkers = async () => {
  const workers = Array.from(activeWorkers);
  activeWorkers.clear();
  await Promise.allSettled(workers.map((w) => w.terminate()));
};

export const extractImageText = async (filePath) => {
  // Reject excessively large images or decompression bombs before spawning OCR worker
  const dims = getImageDimensions(filePath);
  if (dims) {
    const totalPixels = dims.width * dims.height;
    if (
      dims.width > MAX_IMAGE_DIMENSION ||
      dims.height > MAX_IMAGE_DIMENSION ||
      totalPixels > env.MAX_IMAGE_PIXELS
    ) {
      const err = new Error(
        `Image dimensions exceed maximum allowed (${MAX_IMAGE_DIMENSION}px side / ${Math.round(env.MAX_IMAGE_PIXELS / 1_000_000)}MP).`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  if (waitingCount >= MAX_OCR_QUEUE) {
    const err = new Error(
      "OCR processing queue is currently busy. Please try again shortly."
    );
    err.statusCode = 503;
    throw err;
  }

  waitingCount += 1;
  try {
    return await ocrSemaphore.run(async () => {
      waitingCount = Math.max(0, waitingCount - 1);
      let worker;
      let rejectWorkerError;

      const workerErrorPromise = new Promise((_, reject) => {
        rejectWorkerError = reject;
      });

      try {
        const ocrTask = (async () => {
          worker = await createWorker("eng", 1, {
            errorHandler: (workerErr) => {
              const err = new Error(
                "Could not read image file. It may be corrupted or unsupported."
              );
              err.statusCode = 400;
              err.cause = workerErr;
              rejectWorkerError?.(err);
            },
          });
          activeWorkers.add(worker);
          const { data } = await worker.recognize(filePath);
          return data?.text || "";
        })();

        const result = await withTimeout(
          Promise.race([ocrTask, workerErrorPromise]),
          OCR_TIMEOUT_MS
        );

        return result.trim();
      } catch (error) {
        if (error.statusCode === 504) {
          const err = new Error(
            "Image text extraction timed out. Please try a clearer or smaller image."
          );
          err.statusCode = 504;
          throw err;
        }
        if (error.statusCode === 400) {
          throw error;
        }
        const err = new Error("Failed to extract text from image.");
        err.statusCode = 400;
        throw err;
      } finally {
        if (worker) {
          activeWorkers.delete(worker);
          await worker.terminate().catch(() => {});
        }
      }
    });
  } catch (error) {
    waitingCount = Math.max(0, waitingCount - 1);
    throw error;
  }
};
