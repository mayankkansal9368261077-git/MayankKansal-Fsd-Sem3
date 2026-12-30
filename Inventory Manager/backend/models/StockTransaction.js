const mongoose = require('mongoose');

const stockSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  transactionType: {
    type: String,
    required: true,
    enum: ['PURCHASE', 'SALE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT'],
  },
  quantity: { type: Number, required: true, min: 0 },
  previousStock: { type: Number, required: true, min: 0 },
  newStock: { type: Number, required: true, min: 0 },
  supplierId: { type: mongoose.Schema.Types.ObjectId, default: null },
  customerId: { type: mongoose.Schema.Types.ObjectId, default: null },
  purchaseBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
  salesBillId: { type: mongoose.Schema.Types.ObjectId, default: null },
  notes: { type: String, default: '', trim: true },
  createdAt: { type: Date, default: Date.now },
});

stockSchema.index({ shopId: 1, productId: 1, createdAt: -1 });
module.exports = mongoose.model('StockTransaction', stockSchema);
