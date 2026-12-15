import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { computeTotals, mergeRequirements, toPaise, DELIVERY_FEE } from '../utils/pricing.js';
import { verifyRazorpaySignature } from '../utils/signature.js';
import { createOneTimeToken, sha256 } from '../utils/tokens.js';

test('computeTotals adds 5% tax and flat delivery fee', () => {
  assert.deepEqual(computeTotals(200), { subtotal: 200, tax: 10, deliveryFee: DELIVERY_FEE, total: 250 });
});

test('computeTotals rounds to 2 decimals and is zero for an empty cart', () => {
  assert.equal(computeTotals(333).tax, 16.65);
  assert.deepEqual(computeTotals(0), { subtotal: 0, tax: 0, deliveryFee: 0, total: 0 });
});

test('toPaise avoids floating point drift', () => {
  assert.equal(toPaise(349.05), 34905);
  assert.equal(toPaise(0.1 + 0.2), 30);
});

test('mergeRequirements sums quantities per inventory item', () => {
  const merged = mergeRequirements(
    [{ item: 'a', qty: 1 }, { item: 'b', qty: 2 }],
    [{ item: 'a', qty: 3 }]
  );
  assert.deepEqual(
    merged.sort((x, y) => x.item.localeCompare(y.item)),
    [{ item: 'a', qty: 4 }, { item: 'b', qty: 2 }]
  );
});

test('verifyRazorpaySignature accepts a correct HMAC and rejects tampering', () => {
  const secret = 'test_secret';
  const sig = crypto.createHmac('sha256', secret).update('order_1|pay_1').digest('hex');
  assert.equal(verifyRazorpaySignature({ orderId: 'order_1', paymentId: 'pay_1', signature: sig, secret }), true);
  assert.equal(verifyRazorpaySignature({ orderId: 'order_1', paymentId: 'pay_2', signature: sig, secret }), false);
  assert.equal(verifyRazorpaySignature({ orderId: 'order_1', paymentId: 'pay_1', signature: 'abc', secret }), false);
  assert.equal(verifyRazorpaySignature({ orderId: 'order_1', paymentId: 'pay_1', signature: undefined, secret }), false);
});

test('one-time tokens store only a hash of the raw token', () => {
  const { raw, hash } = createOneTimeToken();
  assert.notEqual(raw, hash);
  assert.equal(hash, sha256(raw));
  assert.equal(raw.length, 64);
});
