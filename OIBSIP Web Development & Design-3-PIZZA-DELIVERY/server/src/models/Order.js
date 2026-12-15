import mongoose from 'mongoose';

export const ORDER_STATUS = {
  PENDING_PAYMENT: 'Pending Payment',
  RECEIVED: 'Order Received',
  IN_KITCHEN: 'In Kitchen',
  SENT: 'Sent to Delivery',
  CANCELLED: 'Cancelled',
};

// The three statuses an admin can move a paid order between.
export const TRACKING_FLOW = [ORDER_STATUS.RECEIVED, ORDER_STATUS.IN_KITCHEN, ORDER_STATUS.SENT];

const itemSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['variety', 'custom'], required: true },
    name: { type: String, required: true },
    ingredients: [String], // human readable snapshot
    unitPrice: { type: Number, required: true },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    // Aggregated inventory needed to fulfil the order; decremented once payment is verified.
    requirements: [
      {
        _id: false,
        item: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem' },
        qty: Number,
      },
    ],
    subtotal: Number,
    tax: Number,
    deliveryFee: Number,
    total: Number,
    address: { type: String, required: true },
    phone: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING_PAYMENT,
      index: true,
    },
    statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now } }],
    paymentStatus: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'refund_pending', 'refunded'],
      default: 'pending',
    },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: String,
    stockDecremented: { type: Boolean, default: false },
  },
  { timestamps: true }
);

orderSchema.methods.toClient = function toClient() {
  return {
    id: this._id.toString(),
    orderNumber: this.orderNumber,
    items: this.items,
    subtotal: this.subtotal,
    tax: this.tax,
    deliveryFee: this.deliveryFee,
    total: this.total,
    address: this.address,
    phone: this.phone,
    status: this.status,
    statusHistory: this.statusHistory,
    paymentStatus: this.paymentStatus,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    customer: this.populated('user')
      ? { id: this.user._id.toString(), name: this.user.name, email: this.user.email }
      : undefined,
  };
};

export const Order = mongoose.model('Order', orderSchema);
