import { InventoryItem } from '../models/InventoryItem.js';

/**
 * Atomically decrement stock for every requirement.
 * Each decrement is a conditional update ({quantity >= qty}) so concurrent orders can never
 * push stock negative. If any item is short, everything already taken is put back.
 * (Works on a standalone MongoDB; no replica-set transaction needed.)
 *
 * @returns {{ok: true} | {ok: false, shortItemId: string}}
 */
export async function reserveStock(requirements) {
  const taken = [];
  for (const { item, qty } of requirements) {
    const res = await InventoryItem.updateOne({ _id: item, quantity: { $gte: qty } }, { $inc: { quantity: -qty } });
    if (res.modifiedCount !== 1) {
      await releaseStock(taken);
      return { ok: false, shortItemId: String(item) };
    }
    taken.push({ item, qty });
  }
  return { ok: true };
}

export async function releaseStock(requirements) {
  if (!requirements.length) return;
  await InventoryItem.bulkWrite(
    requirements.map(({ item, qty }) => ({ updateOne: { filter: { _id: item }, update: { $inc: { quantity: qty } } } }))
  );
}

/** Items that are below their threshold and haven't been reported yet. */
export const findUnreportedLowStock = () =>
  InventoryItem.find({ isActive: true, alertSentAt: null, $expr: { $lt: ['$quantity', '$threshold'] } })
    .sort({ category: 1, name: 1 })
    .lean();

/**
 * Re-arm alerts for items that are healthy again, so the next time they dip below the
 * threshold the admin gets a fresh email. Called by the cron job on every run, which also
 * covers stock changed by anything other than the admin endpoint.
 */
export const rearmRecoveredItems = () =>
  InventoryItem.updateMany(
    { alertSentAt: { $ne: null }, $expr: { $gte: ['$quantity', '$threshold'] } },
    { $set: { alertSentAt: null } }
  );
