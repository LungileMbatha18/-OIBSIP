// Pure helpers (no DB access) so they can be unit tested.

export const TAX_RATE = 0.05; // 5% GST
export const DELIVERY_FEE = 40;

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function computeTotals(subtotal) {
  const tax = round2(subtotal * TAX_RATE);
  const deliveryFee = subtotal > 0 ? DELIVERY_FEE : 0;
  const total = round2(subtotal + tax + deliveryFee);
  return { subtotal: round2(subtotal), tax, deliveryFee, total };
}

/** Razorpay expects the smallest currency unit (paise). */
export const toPaise = (rupees) => Math.round(rupees * 100);

/**
 * Merge many [{item, qty}] lists into one list with a single entry per inventory item.
 * `item` values are compared by their string form so ObjectIds work too.
 */
export function mergeRequirements(...lists) {
  const map = new Map();
  for (const list of lists) {
    for (const { item, qty } of list) {
      const key = String(item);
      map.set(key, (map.get(key) || 0) + qty);
    }
  }
  return [...map.entries()].map(([item, qty]) => ({ item, qty }));
}
