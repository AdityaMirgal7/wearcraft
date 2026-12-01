const express = require('express');
const router = express.Router();
const { authenticateAdmin } = require('../middleware/adminauth');
const { authenticateDeliveryPartner } = require('../middleware/deliveryAuth');
const {
  createDeliveryPartner,
  getAllDeliveryPartners,
  toggleDeliveryPartnerStatus,
  deleteDeliveryPartner,
  loginDeliveryPartner,
  getDeliveryPartnerProfile
} = require('../controllers/deliveryPartnerController');

// Delivery partner authentication
router.post('/login', loginDeliveryPartner);
router.get('/me', authenticateDeliveryPartner, getDeliveryPartnerProfile);

// Admin delivery partner management
router.post('/', authenticateAdmin, createDeliveryPartner);
router.get('/all', authenticateAdmin, getAllDeliveryPartners);
router.patch('/:id/status', authenticateAdmin, toggleDeliveryPartnerStatus);
router.delete('/:id', authenticateAdmin, deleteDeliveryPartner);

module.exports = router;
