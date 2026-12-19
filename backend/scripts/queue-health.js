import { producer, closeQueue } from "../config/queue.js";
import { bounded } from "../utils/concurrency.js";
try {
  const status = await bounded(async () => {
    const q = producer();
    const workers = await q.getWorkersCount();
    return {
      workers,
      counts: await q.getJobCounts("waiting", "active", "failed", "delayed"),
    };
  }, 5000);
  console.log(JSON.stringify(status));
  if (!status.workers) process.exitCode = 1;
  await closeQueue();
} catch {
  console.error("Queue not reachable");
  process.exit(1);
}
