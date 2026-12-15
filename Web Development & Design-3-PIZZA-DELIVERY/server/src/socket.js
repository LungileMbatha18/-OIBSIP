import { Server } from 'socket.io';
import { env } from './config/env.js';
import { verifyToken } from './middleware/auth.js';
import { User } from './models/User.js';

let io;

/**
 * Real-time channel for order updates.
 *  - each customer joins room `user:<id>` and only hears about their own orders
 *  - admins join the `admins` room and hear about every order
 */
export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.clientUrl, credentials: true } });

  io.use(async (socket, next) => {
    try {
      const payload = verifyToken(socket.handshake.auth?.token);
      const user = await User.findById(payload.sub).lean();
      if (!user) return next(new Error('unauthorized'));
      socket.data.user = { id: String(user._id), role: user.role };
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    if (role === 'admin') socket.join('admins');
  });

  return io;
}

/** Push an order change to its owner and to all admins. */
export function emitOrderUpdate(order, event = 'order:updated') {
  if (!io) return;
  const payload = order.toClient();
  io.to(`user:${order.populated('user') ? order.user._id : order.user}`).emit(event, payload);
  io.to('admins').emit(event, payload);
}
