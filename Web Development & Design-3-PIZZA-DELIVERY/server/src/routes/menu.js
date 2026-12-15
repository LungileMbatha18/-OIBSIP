import { Router } from 'express';
import { InventoryItem, CATEGORIES } from '../models/InventoryItem.js';
import { Pizza } from '../models/Pizza.js';
import { asyncHandler } from '../utils/ApiError.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();
router.use(authenticate);

// Ready-made pizzas. A pizza is "available" only if every ingredient is in stock.
router.get(
  '/pizzas',
  asyncHandler(async (_req, res) => {
    const pizzas = await Pizza.find({ isActive: true }).sort({ price: 1 }).lean();
    const inv = await InventoryItem.find({ isActive: true }).lean();
    const stock = new Map(inv.map((i) => [String(i._id), i.quantity]));
    const names = new Map(inv.map((i) => [String(i._id), i.name]));

    res.json({
      pizzas: pizzas.map((p) => {
        const ids = [p.recipe.base, p.recipe.sauce, p.recipe.cheese, ...p.recipe.veggies].map(String);
        return {
          id: String(p._id),
          name: p.name,
          description: p.description,
          emoji: p.emoji,
          price: p.price,
          ingredients: ids.map((id) => names.get(id)).filter(Boolean),
          available: ids.every((id) => (stock.get(id) ?? 0) > 0),
        };
      }),
    });
  })
);

// Options for the custom builder. Exact quantities are never exposed to customers.
router.get(
  '/ingredients',
  asyncHandler(async (_req, res) => {
    const items = await InventoryItem.find({ isActive: true }).sort({ price: 1, name: 1 }).lean();
    const grouped = Object.fromEntries(CATEGORIES.map((c) => [c, []]));
    for (const i of items) {
      grouped[i.category].push({
        id: String(i._id),
        name: i.name,
        description: i.description,
        price: i.price,
        available: i.quantity > 0,
      });
    }
    res.json(grouped);
  })
);

export default router;
