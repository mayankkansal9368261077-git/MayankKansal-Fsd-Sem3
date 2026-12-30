const jwt = require('jsonwebtoken');

module.exports = (user) =>
  jwt.sign(
    {
      userId: user._id,
      shopId: user.shopId,
      shopName: user.shopName,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
