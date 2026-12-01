const express = require('express');
const router = express.Router();
const {
  addProduct,
  getAllProducts
} = require('../controllers/inventoryController');

// Add new inventory item
router.post('/inventory', addProduct);

// Get all products (for display if needed)
router.get('/inventory', getAllProducts);

module.exports = router;
