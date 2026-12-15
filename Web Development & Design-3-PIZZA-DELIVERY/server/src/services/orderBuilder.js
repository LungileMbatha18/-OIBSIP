import mongoose from 'mongoose';
import { z } from 'zod';
import { InventoryItem } from '../models/InventoryItem.js';
import { Pizza } from '../models/Pizza.js';
import { ApiError } from '../utils/ApiError.js';
import { computeTotals, mergeRequirements } from '../utils/pricing.js';

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
const qty = z.number().int().min(1).max(10);

export const lineSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('variety'), pizzaId: objectId, qty }),
  z.object({
    type: z.literal('custom'),
    base: objectId,
    sauce: objectId,
    cheese: objectId,
    veggies: z.array(objectId).max(12).default([]),
    qty,
  }),
]);

export const cartSchema = z.object({ items: z.array(lineSchema).min(1, 'Your cart is empty').max(20) });

/**
 * Turns the client's cart into a priced, validated order draft.
 * NOTHING from the client (prices, names) is trusted - only ids and quantities.
 */
export async function buildOrderDraft(cartItems) {
  const pizzaIds = cartItems.filter((l) => l.type === 'variety').map((l) => l.pizzaId);
  const pizzas = await Pizza.find({ _id: { $in: pizzaIds }, isActive: true }).lean();
  const pizzaMap = new Map(pizzas.map((p) => [String(p._id), p]));

  // Collect every inventory id we need in one query.
  const invIds = new Set();
  for (const l of cartItems) {
    if (l.type === 'custom') [l.base, l.sauce, l.cheese, ...l.veggies].forEach((id) => invIds.add(id));
    else {
      const p = pizzaMap.get(l.pizzaId);
      if (!p) throw new ApiError(400, 'One of the pizzas is no longer available');
      [p.recipe.base, p.recipe.sauce, p.recipe.cheese, ...p.recipe.veggies].forEach((id) => invIds.add(String(id)));
    }
  }
  const inv = await InventoryItem.find({ _id: { $in: [...invIds] }, isActive: true }).lean();
  const invMap = new Map(inv.map((i) => [String(i._id), i]));
  const get = (id, category) => {
    const item = invMap.get(String(id));
    if (!item || item.category !== category) throw new ApiError(400, `Invalid ${category} selection`);
    return item;
  };

  const lines = [];
  const reqLists = [];
  for (const l of cartItems) {
    let name, ingredients, unitPrice, perUnit;
    if (l.type === 'custom') {
      const veggieIds = [...new Set(l.veggies)];
      const base = get(l.base, 'base');
      const sauce = get(l.sauce, 'sauce');
      const cheese = get(l.cheese, 'cheese');
      const veggies = veggieIds.map((id) => get(id, 'veggie'));
      name = 'Custom Pizza';
      ingredients = [base.name, sauce.name, cheese.name, ...veggies.map((v) => v.name)];
      unitPrice = base.price + sauce.price + cheese.price + veggies.reduce((s, v) => s + v.price, 0);
      perUnit = [base, sauce, cheese, ...veggies].map((i) => ({ item: String(i._id), qty: 1 }));
    } else {
      const p = pizzaMap.get(l.pizzaId);
      const parts = [
        get(p.recipe.base, 'base'),
        get(p.recipe.sauce, 'sauce'),
        get(p.recipe.cheese, 'cheese'),
        ...p.recipe.veggies.map((id) => get(id, 'veggie')),
      ];
      name = p.name;
      ingredients = parts.map((i) => i.name);
      unitPrice = p.price;
      perUnit = parts.map((i) => ({ item: String(i._id), qty: 1 }));
    }
    lines.push({ kind: l.type, name, ingredients, unitPrice, qty: l.qty });
    reqLists.push(perUnit.map((r) => ({ item: r.item, qty: r.qty * l.qty })));
  }

  const requirements = mergeRequirements(...reqLists);
  const shortages = requirements
    .filter(({ item, qty: need }) => invMap.get(item).quantity < need)
    .map(({ item }) => invMap.get(item).name);
  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);

  return { lines, requirements, shortages, ...computeTotals(subtotal) };
}
