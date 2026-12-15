import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { InventoryItem } from './models/InventoryItem.js';
import { Pizza } from './models/Pizza.js';
import { User } from './models/User.js';

const inventory = [
  // category, name, description, price(INR), qty, threshold
  ['base', 'Classic Hand-Tossed', 'Soft and chewy all-rounder', 80, 60, 20],
  ['base', 'Thin Crust', 'Crisp and light', 90, 60, 20],
  ['base', 'Cheese Burst', 'Molten cheese in the crust', 130, 40, 20],
  ['base', 'Whole Wheat', 'Nutty and wholesome', 100, 50, 20],
  ['base', 'Multigrain', 'Seeds and grains for crunch', 110, 50, 20],

  ['sauce', 'Classic Tomato', 'Slow-cooked tomato and basil', 20, 80, 20],
  ['sauce', 'Pesto', 'Basil, pine nuts, garlic', 35, 60, 15],
  ['sauce', 'Barbecue', 'Smoky and sweet', 30, 60, 15],
  ['sauce', 'Garlic Alfredo', 'Creamy white sauce', 35, 60, 15],
  ['sauce', 'Spicy Arrabbiata', 'Chilli-forward tomato', 25, 60, 15],

  ['cheese', 'Mozzarella', 'Stretchy classic', 50, 100, 25],
  ['cheese', 'Cheddar', 'Sharp and golden', 55, 80, 20],
  ['cheese', 'Parmesan', 'Salty and nutty', 60, 60, 15],
  ['cheese', 'Four Cheese Blend', 'Mozzarella, cheddar, parmesan, provolone', 75, 60, 15],
  ['cheese', 'Vegan Cashew Cheese', 'Dairy free', 80, 40, 10],

  ['veggie', 'Onion', '', 10, 120, 30],
  ['veggie', 'Capsicum', '', 15, 120, 30],
  ['veggie', 'Mushroom', '', 25, 100, 25],
  ['veggie', 'Black Olives', '', 25, 100, 25],
  ['veggie', 'Sweet Corn', '', 20, 100, 25],
  ['veggie', 'Tomato', '', 10, 120, 30],
  ['veggie', 'Jalapeño', '', 15, 80, 20],
  ['veggie', 'Baby Spinach', '', 20, 80, 20],
];

const pizzas = [
  { name: 'Margherita', emoji: '🍅', price: 249, description: 'Tomato, mozzarella and fresh basil. The classic.', base: 'Classic Hand-Tossed', sauce: 'Classic Tomato', cheese: 'Mozzarella', veggies: ['Tomato'] },
  { name: 'Farmhouse', emoji: '🌽', price: 329, description: 'Loaded with garden vegetables.', base: 'Classic Hand-Tossed', sauce: 'Classic Tomato', cheese: 'Mozzarella', veggies: ['Onion', 'Capsicum', 'Mushroom', 'Tomato'] },
  { name: 'Veggie Supreme', emoji: '🥬', price: 349, description: 'Olives, corn, mushroom and capsicum on thin crust.', base: 'Thin Crust', sauce: 'Classic Tomato', cheese: 'Cheddar', veggies: ['Black Olives', 'Sweet Corn', 'Mushroom', 'Capsicum'] },
  { name: 'Spicy Garden', emoji: '🌶️', price: 339, description: 'Jalapeño heat with arrabbiata sauce.', base: 'Thin Crust', sauce: 'Spicy Arrabbiata', cheese: 'Cheddar', veggies: ['Jalapeño', 'Onion', 'Capsicum'] },
  { name: 'Pesto Verde', emoji: '🌿', price: 379, description: 'Pesto, spinach and parmesan on multigrain.', base: 'Multigrain', sauce: 'Pesto', cheese: 'Parmesan', veggies: ['Baby Spinach', 'Tomato', 'Black Olives'] },
  { name: 'BBQ Corn Burst', emoji: '🔥', price: 429, description: 'Smoky BBQ, sweet corn, four-cheese cheese burst.', base: 'Cheese Burst', sauce: 'Barbecue', cheese: 'Four Cheese Blend', veggies: ['Sweet Corn', 'Onion', 'Capsicum'] },
];

async function upsertAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@pizzaapp.test').toLowerCase();
  const pw = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin ${email} already exists, leaving as is`);
    return;
  }
  await User.create({
    name: process.env.ADMIN_NAME || 'Pizza Admin',
    email,
    password: await bcrypt.hash(pw, 12),
    role: 'admin',
    isVerified: true,
  });
  console.log(`Created admin ${email}`);
}

async function main() {
  await connectDB();
  await upsertAdmin();

  const byName = {};
  for (const [category, name, description, price, quantity, threshold] of inventory) {
    // $setOnInsert keeps manual stock changes intact when the seed is re-run.
    const doc = await InventoryItem.findOneAndUpdate(
      { category, name },
      { $setOnInsert: { description, price, quantity, threshold } },
      { upsert: true, new: true }
    );
    byName[`${category}:${name}`] = doc._id;
  }
  console.log(`Inventory ready (${inventory.length} items)`);

  for (const p of pizzas) {
    await Pizza.findOneAndUpdate(
      { name: p.name },
      {
        $set: {
          emoji: p.emoji,
          price: p.price,
          description: p.description,
          recipe: {
            base: byName[`base:${p.base}`],
            sauce: byName[`sauce:${p.sauce}`],
            cheese: byName[`cheese:${p.cheese}`],
            veggies: p.veggies.map((v) => byName[`veggie:${v}`]),
          },
        },
      },
      { upsert: true }
    );
  }
  console.log(`Pizza varieties ready (${pizzas.length})`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
