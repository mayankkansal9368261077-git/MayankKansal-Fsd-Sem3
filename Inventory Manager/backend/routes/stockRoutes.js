const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/stockController');
const router = express.Router();
router.use(protect);
router.post('/adjust', c.adjustStock);
router.get('/history', c.getHistory);
module.exports = router;
