import "dotenv/config";
import { Queue } from "bullmq";
import { setting } from "../utils/concurrency.js";
export const enabled = () => process.env.DOCUMENT_WORKER === "1";
export const capacity = () => setting("JOB_CAPACITY", 50, 500);
export const queueName = "nexcript-documents";
export function connection(worker = false) {
  let url;
  try {
    url = new URL(process.env.REDIS_URL);
  } catch {
    throw Error("Invalid Redis configuration");
  }
  if (
    !["redis:", "rediss:"].includes(url.protocol) ||
    (!["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.protocol !== "rediss:")
  )
    throw Error("Redis requires TLS outside localhost");
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    db: Number(url.pathname.slice(1) || 0),
    username: decodeURIComponent(url.username) || undefined,
    password: decodeURIComponent(url.password) || undefined,
    ...(url.protocol === "rediss:"
      ? { tls: { servername: url.hostname } }
      : {}),
    maxRetriesPerRequest: worker ? null : 1,
    connectTimeout: 3000,
    ...(!worker ? { commandTimeout: 5000 } : {}),
  };
}
let queue;
export function producer() {
  if (!queue) {
    queue = new Queue(queueName, {
      connection: connection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: setting("KEEP_DONE", 50),
        removeOnFail: setting("KEEP_FAILED", 50),
      },
    });
    queue.on("error", () => {});
  }
  return queue;
}
export async function closeQueue() {
  await queue?.close();
  queue = undefined;
}
