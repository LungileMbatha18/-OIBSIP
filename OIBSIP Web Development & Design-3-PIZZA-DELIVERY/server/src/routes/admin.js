import { Router } from 'express';
import { z } from 'zod';
import { InventoryItem, CATEGORIES } from '../models/InventoryItem.js';
import { Order, ORDER_STATUS, TRACKING_FLOW } from '../models/Order.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { emitOrderUpdate } from '../socket.js';
import { runStockAlertCheck } from '../jobs/stockAlert.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

/* ------------------------------ Inventory ------------------------------ */

router.get(
  '/inventory',
  asyncHandler(async (_req, res) => {
    const items = await InventoryItem.find().sort({ category: 1, name: 1 }).lean();
    res.json({
      items: items.map((i) => ({ ...i, id: String(i._id), low: i.quantity < i.threshold })),
    });
  })
);

const updateSchema = z
  .object({
    quantity: z.number().int().min(0).optional(), // set an absolute value
    adjust: z.number().int().optional(), // or add/remove a delta (e.g. +50 after a delivery)
    threshold: z.number().int().min(0).optional(),
    price: z.number().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => !(v.quantity !== undefined && v.adjust !== undefined), 'Send either quantity or adjust, not both')
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

router.patch(
  '/inventory/:id',
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const item = await InventoryItem.findById(req.params.id);
    if (!item) throw new ApiError(404, 'Inventory item not found');

    if (body.quantity !== undefined) item.quantity = body.quantity;
    if (body.adjust !== undefined) item.quantity = Math.max(0, item.quantity + body.adjust);
    if (body.price !== undefined) item.price = body.price;
    if (body.isActive !== undefined) item.isActive = body.isActive;
    if (body.threshold !== undefined && body.threshold !== item.threshold) {
      item.threshold = body.threshold;
      item.alertSentAt = null; // new threshold => evaluate afresh
    }
    if (item.quantity >= item.threshold) item.alertSentAt = null; // restocked => re-arm
    await item.save();

    res.json({ item: { ...item.toObject(), id: String(item._id), low: item.quantity < item.threshold } });
  })
);

router.post(
  '/inventory',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        category: z.enum(CATEGORIES),
        name: z.string().trim().min(2).max(60),
        description: z.string().max(200).optional(),
        price: z.number().min(0),
        quantity: z.number().int().min(0),
        threshold: z.number().int().min(0).default(20),
      })
      .parse(req.body);
    const item = await InventoryItem.create(body);
    res.status(201).json({ item: { ...item.toObject(), id: String(item._id), low: item.quantity < item.threshold } });
  })
);

// Handy for demos/testing: run the low-stock check right now instead of waiting for the cron tick.
router.post(
  '/inventory/check-alerts',
  asyncHandler(async (_req, res) => {
    const result = await runStockAlertCheck();
    res.json(result);
  })
);

/* -------------------------------- Orders ------------------------------- */

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(Object.values(ORDER_STATUS)).optional() }).parse(req.query);
    const filter = status ? { status } : { status: { $ne: ORDER_STATUS.PENDING_PAYMENT } };
    const orders = await Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).limit(200);
    res.json({ orders: orders.map((o) => o.toClient()) });
  })
);

router.patch(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(TRACKING_FLOW) }).parse(req.body);
    const order = await Order.findById(req.params.id).populate('user', 'name email');
    if (!order) throw new ApiError(404, 'Order not found');
    if (order.paymentStatus !== 'paid' || order.status === ORDER_STATUS.CANCELLED) {
      throw new ApiError(409, 'Only paid, active orders can change status');
    }
    if (order.status !== status) {
      order.status = status;
      order.statusHistory.push({ status });
      await order.save();
      emitOrderUpdate(order); // customer's dashboard updates instantly
    }
    res.json({ order: order.toClient() });
  })
);

export default router;
