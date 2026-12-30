const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  ownerName: { type: String, required: true, trim: true },
  shopName: { type: String, required: true, trim: true },
  shopId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['Owner', 'Manager', 'Staff'], default: 'Owner' },
  active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
