const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isDevelopment } = require('../utils/devLogger');

const protect = async (req, res, next) => {
  try {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-passwordHash');
    if (!user || !user.active) {
      return res.status(401).json({ success: false, message: 'User account is unavailable' });
    }

    req.user = {
      userId: user._id,
      shopId: user.shopId,
      shopName: user.shopName,
      role: user.role,
    };
    if (isDevelopment) {
      console.info('[auth] request authenticated', {
        method: req.method,
        path: req.originalUrl.split('?')[0],
        userId: String(user._id),
        shopId: String(user.shopId),
      });
    }
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.name === 'TokenExpiredError' ? 'Session expired' : 'Invalid authentication token',
    });
  }
};

module.exports = { protect };
