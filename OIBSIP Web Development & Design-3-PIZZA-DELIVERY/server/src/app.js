import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env, isMockPayments } from './config/env.js';
import authRoutes from './routes/auth.js';
import adminAuthRoutes from './routes/adminAuth.js';
import adminRoutes from './routes/admin.js';
import menuRoutes from './routes/menu.js';
import orderRoutes from './routes/orders.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.clientUrl, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts, try again in a few minutes' },
  });

  app.get('/api/health', (_req, res) => res.json({ ok: true, mockPayments: isMockPayments }));
  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/admin/auth', authLimiter, adminAuthRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/orders', orderRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
