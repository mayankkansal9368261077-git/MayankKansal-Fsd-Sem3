const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');

const safeUser = (user) => ({
  id: user._id,
  ownerName: user.ownerName,
  email: user.email,
  shopName: user.shopName,
  shopId: user.shopId,
  role: user.role,
});

exports.register = async (req, res, next) => {
  try {
    const { ownerName, shopName, email, password, confirmPassword } = req.body;
    if (!ownerName || !shopName || !email || !password) {
      return res.status(400).json({ success: false, message: 'All registration fields are required' });
    }
    if (confirmPassword !== undefined && confirmPassword !== password) {
      return res.status(400).json({ success: false, message: 'Passwords do not match' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const shopId = new mongoose.Types.ObjectId();
    const user = await User.create({
      ownerName: String(ownerName).trim(),
      shopName: String(shopName).trim(),
      email: normalizedEmail,
      passwordHash,
      shopId,
      role: 'Owner',
    });

    const token = generateToken(user);
    return res.status(201).json({
      success: true,
      message: 'Shop registered successfully',
      data: { token, user: safeUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (!user.active) {
      return res.status(403).json({ success: false, message: 'This account is disabled' });
    }

    return res.json({
      success: true,
      message: 'Login successful',
      data: { token: generateToken(user), user: safeUser(user) },
    });
  } catch (error) {
    next(error);
  }
};
