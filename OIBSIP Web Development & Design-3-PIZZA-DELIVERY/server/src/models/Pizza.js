import mongoose from 'mongoose';

// A ready-made pizza variety shown on the user dashboard.
const pizzaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    emoji: { type: String, default: '🍕' },
    price: { type: Number, required: true, min: 0 },
    recipe: {
      base: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
      sauce: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
      cheese: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
      veggies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem' }],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Pizza = mongoose.model('Pizza', pizzaSchema);
