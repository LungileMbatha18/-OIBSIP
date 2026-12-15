import mongoose from 'mongoose';

export const CATEGORIES = ['base', 'sauce', 'cheese', 'veggie'];

const inventorySchema = new mongoose.Schema(
  {
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 }, // INR, price added to a custom pizza
    quantity: { type: Number, required: true, min: 0, default: 0 },
    threshold: { type: Number, required: true, min: 0, default: 20 },
    isActive: { type: Boolean, default: true },
    // Set when a low-stock email has been sent; cleared once stock recovers.
    // Prevents the cron job from emailing the admin every run for the same shortage.
    alertSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inventorySchema.index({ category: 1, name: 1 }, { unique: true });

export const InventoryItem = mongoose.model('InventoryItem', inventorySchema);
