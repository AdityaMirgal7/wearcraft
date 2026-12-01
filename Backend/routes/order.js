const express = require('express');
const router = express.Router();
const { authenticateAdmin } = require('../middleware/adminauth');
const authenticate = require('../middleware/userauth');
const { authenticateDeliveryPartner } = require('../middleware/deliveryAuth');
const {
  saveOrder,
  getAllOrders,
  getUserOrders,
  assignDeliveryPartner,
  getAssignedOrders,
  sendDeliveryOtp,
  updateOrderStatusByDelivery
} = require('../controllers/orderController');

// Save a new order
router.post('/save', saveOrder);

// GET all orders (admin only)
router.get('/all', authenticateAdmin, getAllOrders);

// Assign delivery partner to order (admin only)
router.patch('/:orderId/assign-delivery', authenticateAdmin, assignDeliveryPartner);

// GET users orders
router.get('/my-orders', authenticate, getUserOrders);

// Delivery partner routes
router.get('/delivery/my-orders', authenticateDeliveryPartner, getAssignedOrders);
router.post('/delivery/:orderId/send-delivery-otp', authenticateDeliveryPartner, sendDeliveryOtp);
router.patch('/delivery/:orderId/status', authenticateDeliveryPartner, updateOrderStatusByDelivery);

module.exports = router;
