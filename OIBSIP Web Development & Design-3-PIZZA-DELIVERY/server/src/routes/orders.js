import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Order, ORDER_STATUS } from '../models/Order.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { buildOrderDraft, cartSchema } from '../services/orderBuilder.js';
import { reserveStock } from '../services/inventory.js';
import { createPaymentOrder, refundPayment } from '../services/payments.js';
import { verifyRazorpaySignature } from '../utils/signature.js';
import { env, isMockPayments } from '../config/env.js';
import { emitOrderUpdate } from '../socket.js';

const router = Router();
router.use(authenticate, requireRole('user'));

const newOrderNumber = () => `PZ-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

// Server-side price & availability preview for the "order summary" page.
router.post(
  '/quote',
  asyncHandler(async (req, res) => {
    const { items } = cartSchema.parse(req.body);
    const d = await buildOrderDraft(items);
    res.json({
      lines: d.lines,
      subtotal: d.subtotal,
      tax: d.tax,
      deliveryFee: d.deliveryFee,
      total: d.total,
      shortages: d.shortages,
    });
  })
);

// Creates a pending order + Razorpay order. Stock is NOT touched until payment is verified.
router.post(
  '/checkout',
  asyncHandler(async (req, res) => {
    const body = cartSchema
      .extend({
        address: z.string().trim().min(10, 'Enter a full delivery address').max(300),
        phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/, 'Enter a valid phone number'),
      })
      .parse(req.body);

    const d = await buildOrderDraft(body.items);
    if (d.shortages.length) {
      throw new ApiError(409, `Sorry, not enough stock for: ${[...new Set(d.shortages)].join(', ')}`, 'OUT_OF_STOCK');
    }

    const orderNumber = newOrderNumber();
    const payment = await createPaymentOrder({ receipt: orderNumber, total: d.total });
    const order = await Order.create({
      orderNumber,
      user: req.user._id,
      items: d.lines,
      requirements: d.requirements,
      subtotal: d.subtotal,
      tax: d.tax,
      deliveryFee: d.deliveryFee,
      total: d.total,
      address: body.address,
      phone: body.phone,
      status: ORDER_STATUS.PENDING_PAYMENT,
      statusHistory: [{ status: ORDER_STATUS.PENDING_PAYMENT }],
      razorpayOrderId: payment.id,
    });

    res.status(201).json({
      orderId: order._id,
      orderNumber,
      razorpay: { keyId: payment.keyId, orderId: payment.id, amount: payment.amount, currency: payment.currency, mock: payment.mock },
      customer: { name: req.user.name, email: req.user.email, contact: body.phone },
    });
  })
);

// Called by the client after Razorpay's "success" handler fires.
router.post(
  '/:id/verify',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        razorpay_order_id: z.string(),
        razorpay_payment_id: z.string(),
        razorpay_signature: z.string().optional(),
      })
      .parse(req.body);

    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) throw new ApiError(404, 'Order not found');
    if (order.paymentStatus === 'paid') return res.json({ order: order.toClient() }); // idempotent retry
    if (body.razorpay_order_id !== order.razorpayOrderId) throw new ApiError(400, 'Payment does not match this order');

    // Real mode: signature must be valid. Mock mode exists only when no keys are configured.
    const valid = isMockPayments
      ? body.razorpay_payment_id.startsWith('pay_mock_')
      : verifyRazorpaySignature({
          orderId: order.razorpayOrderId,
          paymentId: body.razorpay_payment_id,
          signature: body.razorpay_signature,
          secret: env.razorpayKeySecret,
        });
    if (!valid) throw new ApiError(400, 'Payment verification failed');

    // Claim the order so two simultaneous verify calls can't both decrement stock.
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: 'pending' },
      { $set: { paymentStatus: 'processing', razorpayPaymentId: body.razorpay_payment_id } },
      { new: true }
    );
    if (!claimed) {
      const fresh = await Order.findById(order._id);
      return res.json({ order: fresh.toClient() });
    }

    const stock = await reserveStock(claimed.requirements);
    if (!stock.ok) {
      // Paid, but someone else took the last ingredient: cancel and refund.
      const refunded = await refundPayment(body.razorpay_payment_id);
      claimed.status = ORDER_STATUS.CANCELLED;
      claimed.paymentStatus = refunded ? 'refunded' : 'refund_pending';
      claimed.statusHistory.push({ status: ORDER_STATUS.CANCELLED });
      await claimed.save();
      emitOrderUpdate(claimed);
      throw new ApiError(409, 'An ingredient just ran out of stock. Your payment is being refunded.', 'OUT_OF_STOCK');
    }

    claimed.paymentStatus = 'paid';
    claimed.stockDecremented = true;
    claimed.status = ORDER_STATUS.RECEIVED;
    claimed.statusHistory.push({ status: ORDER_STATUS.RECEIVED });
    await claimed.save();
    emitOrderUpdate(claimed, 'order:created');

    res.json({ order: claimed.toClient() });
  })
);

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id, status: { $ne: ORDER_STATUS.PENDING_PAYMENT } })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ orders: orders.map((o) => o.toClient()) });
  })
);

export default router;
