const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/productController');

const router = express.Router();
router.use(protect);
router.get('/', c.getProducts);
router.post('/', c.createProduct);
router.get('/:id/history', c.getProductHistory);
router.get('/:id', c.getProduct);
router.put('/:id', c.updateProduct);
router.delete('/:id', c.deleteProduct);

module.exports = router;
