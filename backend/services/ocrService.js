import { createWorker } from "tesseract.js";
import { env } from "../config/env.js";
import { setting, createSemaphore } from "../utils/concurrency.js";
import { withTimeout } from "../utils/aiHelpers.js";
import {
  getImageDimensions,
  MAX_IMAGE_DIMENSION,
} from "../utils/fileValidation.js";

const OCR_TIMEOUT_MS = setting("OCR_MS", 45000);
const MAX_OCR_QUEUE = 5;

const ocrSemaphore = createSemaphore(
  env.OCR_CONCURRENCY,
  MAX_OCR_QUEUE,
  8000,
  OCR_TIMEOUT_MS + 1000,
);
const activeWorkers = new Set();

/**
 * Terminates all active OCR workers during graceful server shutdown.
 */
export const terminateActiveOCRWorkers = async () => {
  const workers = Array.from(activeWorkers);
  activeWorkers.clear();
  await Promise.allSettled(workers.map((w) => w.terminate()));
};

export const extractImageText = async (filePath, parent, info) => {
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
        `Image dimensions exceed maximum allowed (${MAX_IMAGE_DIMENSION}px side / ${Math.round(env.MAX_IMAGE_PIXELS / 1_000_000)}MP).`,
      );
      err.statusCode = 400;
      throw err;
    }
  }

  return ocrSemaphore.run(async (signal) => {
    let closed = false;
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
              "Could not read image file. It may be corrupted or unsupported.",
            );
            err.statusCode = 400;
            err.cause = workerErr;
            rejectWorkerError?.(err);
          },
        });
        if (closed || signal.aborted) {
          await worker.terminate();
          throw new Error("Cancelled");
        }
        activeWorkers.add(worker);
        signal.addEventListener(
          "abort",
          () => worker.terminate().catch(() => {}),
          { once: true },
        );
        const { data } = await worker.recognize(filePath);
        if (info && Number.isFinite(data?.confidence))
          info.confidence = data.confidence;
        return data?.text || "";
      })();

      const result = await withTimeout(
        Promise.race([ocrTask, workerErrorPromise]),
        OCR_TIMEOUT_MS,
      );

      return result.trim();
    } catch (error) {
      if (error.statusCode === 504) {
        const err = new Error(
          "Image text extraction timed out. Please try a clearer or smaller image.",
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
      closed = true;
      if (worker) {
        activeWorkers.delete(worker);
        if (!signal.aborted) await worker.terminate().catch(() => {});
      }
    }
  }, parent);
};
