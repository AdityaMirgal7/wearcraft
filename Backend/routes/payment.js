const express = require('express');
const router = express.Router();
const { createPaymentOrder } = require('../controllers/paymentController');

router.post('/orders', createPaymentOrder);

module.exports = router;
