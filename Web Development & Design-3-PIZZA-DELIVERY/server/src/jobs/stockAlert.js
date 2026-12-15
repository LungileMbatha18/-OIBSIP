import cron from 'node-cron';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { InventoryItem } from '../models/InventoryItem.js';
import { Order, ORDER_STATUS } from '../models/Order.js';
import { findUnreportedLowStock, rearmRecoveredItems } from '../services/inventory.js';
import { sendLowStockEmail } from '../services/mailer.js';

let running = false;

/**
 * Finds items below their (per-item, admin-configurable) threshold and emails the admin(s) ONE digest.
 * Each item is only reported once per shortage: `alertSentAt` is set after a successful send and
 * cleared again when stock is back at/above the threshold.
 */
export async function runStockAlertCheck() {
  if (running) return { skipped: true };
  running = true;
  try {
    await rearmRecoveredItems();
    const low = await findUnreportedLowStock();
    if (!low.length) return { alerted: 0 };

    let recipients = env.adminAlertEmails;
    if (!recipients.length) {
      recipients = (await User.find({ role: 'admin' }).select('email').lean()).map((u) => u.email);
    }
    if (!recipients.length) {
      console.warn('[stock-alert] Items are low but no admin email is configured');
      return { alerted: 0, reason: 'no-recipients' };
    }

    await sendLowStockEmail(recipients, low);
    await InventoryItem.updateMany({ _id: { $in: low.map((i) => i._id) } }, { $set: { alertSentAt: new Date() } });
    console.log(`[stock-alert] Notified ${recipients.length} admin(s) about ${low.length} low item(s)`);
    return { alerted: low.length, items: low.map((i) => i.name) };
  } catch (err) {
    console.error('[stock-alert] failed:', err.message); // alertSentAt untouched => retried next tick
    return { alerted: 0, error: err.message };
  } finally {
    running = false;
  }
}

// Orders that never completed payment (customer closed Razorpay) are cancelled after an hour.
async function expireAbandonedOrders() {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000);
  const res = await Order.updateMany(
    { status: ORDER_STATUS.PENDING_PAYMENT, paymentStatus: 'pending', createdAt: { $lt: cutoff } },
    { $set: { status: ORDER_STATUS.CANCELLED } }
  );
  if (res.modifiedCount) console.log(`[cleanup] Cancelled ${res.modifiedCount} abandoned order(s)`);
}

export function startJobs() {
  if (!cron.validate(env.stockCheckCron)) {
    throw new Error(`Invalid STOCK_CHECK_CRON expression: "${env.stockCheckCron}"`);
  }
  cron.schedule(env.stockCheckCron, runStockAlertCheck);
  cron.schedule('*/30 * * * *', () => expireAbandonedOrders().catch((e) => console.error('[cleanup]', e.message)));
  console.log(`Scheduled jobs started (stock check: "${env.stockCheckCron}")`);
  runStockAlertCheck(); // also check once at boot
}
