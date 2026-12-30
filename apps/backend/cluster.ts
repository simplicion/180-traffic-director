import cluster from 'cluster';
import os from 'os';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

function resolveWorkerCount(): number {
  const raw = (process.env.TD_CLUSTER_WORKERS || 'auto').trim().toLowerCase();
  const cpuCount = Math.max(1, os.cpus()?.length || 1);
  if (!raw || raw === 'auto') {
    return Math.min(cpuCount, 16);
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return Math.min(cpuCount, 16);
  }
  return Math.min(Math.floor(parsed), 16);
}

if (cluster.isPrimary) {
  if (process.platform !== 'win32') {
    cluster.schedulingPolicy = cluster.SCHED_RR;
  }
  const totalWorkers = resolveWorkerCount();
  let shuttingDown = false;

  console.log(
    `\n[Cluster] Primary (PID ${process.pid}) starting ${totalWorkers} worker process(es)...`
  );

  const forkWorker = (index: number) => {
    const worker = cluster.fork({
      ...process.env,
      TD_CLUSTER_WORKER_INDEX: String(index),
    });
    worker.on('exit', (code, signal) => {
      if (!shuttingDown) {
        console.warn(
          `[Cluster] Worker #${index} (PID ${worker.process.pid}) exited (code=${code}, signal=${signal}); respawning...`
        );
        setTimeout(() => forkWorker(index), 250).unref?.();
      }
    });
    return worker;
  };

  for (let i = 0; i < totalWorkers; i++) {
    forkWorker(i);
  }

  const handleClusterShutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[Cluster] Received ${signal} — gracefully draining workers...`);
    for (const id of Object.keys(cluster.workers || {})) {
      cluster.workers?.[id]?.process.kill(signal);
    }
    setTimeout(() => process.exit(0), 6000).unref?.();
  };

  process.on('SIGTERM', () => handleClusterShutdown('SIGTERM'));
  process.on('SIGINT', () => handleClusterShutdown('SIGINT'));
} else {
  // Worker process executes dedicated Express backend server
  require('./server');
}
