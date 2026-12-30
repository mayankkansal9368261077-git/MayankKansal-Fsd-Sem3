const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  shopId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true, trim: true },
  sku: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  purchasePrice: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  minStock: { type: Number, required: true, min: 0, default: 0 },
  unit: { type: String, required: true, trim: true, default: 'pcs' },
  imageUrl: { type: String, default: '' },
  description: { type: String, default: '', trim: true },
}, { timestamps: true });

productSchema.index({ shopId: 1, sku: 1 }, { unique: true });
module.exports = mongoose.model('Product', productSchema);
