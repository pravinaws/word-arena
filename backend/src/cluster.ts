import cluster from 'cluster';
import * as os from 'os';

/**
 * Multi-Core Cluster Launcher for ZypWord Arena.
 * Distributes HTTP API & WebSocket game traffic across all CPU cores (or WEB_CONCURRENCY).
 * Usage: `npm run start:cluster` (production multi-core server) or `docker compose up --scale backend=4`.
 */
const numWorkers = Math.max(
  1,
  Number(process.env.WEB_CONCURRENCY || Math.min(os.cpus().length, 8)),
);

if (cluster.isPrimary) {
  console.log(`[ZypWord Cluster] Primary PID ${process.pid} spawning ${numWorkers} game workers...`);
  for (let i = 0; i < numWorkers; i++) {
    cluster.fork();
  }
  cluster.on('exit', (worker, code, signal) => {
    console.warn(
      `[ZypWord Cluster] Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Respawning...`,
    );
    cluster.fork();
  });
} else {
  // Boot NestJS worker instance
  require('./main');
}
