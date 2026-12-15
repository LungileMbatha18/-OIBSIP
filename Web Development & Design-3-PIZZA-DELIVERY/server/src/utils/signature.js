import crypto from 'node:crypto';

/**
 * Razorpay signs `${razorpay_order_id}|${razorpay_payment_id}` with the key secret (HMAC SHA-256).
 * Uses a constant-time comparison.
 */
export function verifyRazorpaySignature({ orderId, paymentId, signature, secret }) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
