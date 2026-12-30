const mongoose = require('mongoose');

const salesItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  gstPercent: { type: Number, required: true, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
}, { _id: false });

const salesSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  billNumber: { type: String, required: true, trim: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, default: null },
  customerName: { type: String, trim: true, default: 'Walk-in Customer' },
  customerPhone: { type: String, trim: true, default: '' },
  billDate: { type: Date, required: true },
  items: { type: [salesItemSchema], required: true },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  gstAmount: { type: Number, required: true, min: 0, default: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, trim: true, default: 'Cash' },
  notes: { type: String, default: '', trim: true },
}, { timestamps: true });

salesSchema.index({ shopId: 1, billNumber: 1 }, { unique: true });
module.exports = mongoose.model('SalesBill', salesSchema);
