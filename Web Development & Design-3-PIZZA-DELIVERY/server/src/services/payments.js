import Razorpay from 'razorpay';
import { env, isMockPayments } from '../config/env.js';
import { toPaise } from '../utils/pricing.js';

let client;
const getClient = () => (client ||= new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret }));

/** Creates a Razorpay order (or a fake one in mock mode) and returns what the checkout widget needs. */
export async function createPaymentOrder({ receipt, total }) {
  if (isMockPayments) {
    return { id: `order_mock_${Date.now()}`, amount: toPaise(total), currency: 'INR', mock: true, keyId: '' };
  }
  const order = await getClient().orders.create({ amount: toPaise(total), currency: 'INR', receipt });
  return { id: order.id, amount: order.amount, currency: order.currency, mock: false, keyId: env.razorpayKeyId };
}

/** Best effort refund used when a payment succeeded but the stock vanished in the meantime. */
export async function refundPayment(paymentId) {
  if (isMockPayments || !paymentId) return true;
  try {
    await getClient().payments.refund(paymentId, {});
    return true;
  } catch (err) {
    console.error('Refund failed for', paymentId, err?.error?.description || err.message);
    return false;
  }
}
