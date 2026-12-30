const mongoose = require('mongoose');

const purchaseItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0 },
  purchasePrice: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  gstPercent: { type: Number, required: true, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
}, { _id: false });

const purchaseSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  billNumber: { type: String, required: true, trim: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, required: true },
  billDate: { type: Date, required: true },
  items: { type: [purchaseItemSchema], required: true },
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, required: true, min: 0, default: 0 },
  gstAmount: { type: Number, required: true, min: 0, default: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  notes: { type: String, default: '', trim: true },
}, { timestamps: true });

purchaseSchema.index({ shopId: 1, billNumber: 1 }, { unique: true });
module.exports = mongoose.model('PurchaseBill', purchaseSchema);
