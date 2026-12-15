import http from 'node:http';
import { env, isMockPayments } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocket } from './socket.js';
import { startJobs } from './jobs/stockAlert.js';

await connectDB();

const server = http.createServer(createApp());
initSocket(server);
startJobs();

server.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
  if (isMockPayments) console.warn('⚠️  Razorpay keys not set: running with MOCK payments (local demo only)');
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
