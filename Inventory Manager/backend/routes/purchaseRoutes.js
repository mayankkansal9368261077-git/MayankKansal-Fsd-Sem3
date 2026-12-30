const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/purchaseController');
const router = express.Router();
router.use(protect);
router.get('/', c.getPurchases);
router.post('/', c.createPurchase);
router.get('/:id', c.getPurchase);
module.exports = router;
