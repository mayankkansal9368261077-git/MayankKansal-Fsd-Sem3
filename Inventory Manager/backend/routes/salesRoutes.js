const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const c = require('../controllers/salesController');
const router = express.Router();
router.use(protect);
router.get('/', c.getSales);
router.post('/', c.createSale);
router.get('/:id', c.getSale);
module.exports = router;
