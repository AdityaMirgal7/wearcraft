const express = require('express');
const router = express.Router();
const { authenticateAdmin } = require('../middleware/adminauth');
const {
  registerAdmin,
  loginAdmin,
  getAllAdmins
} = require('../controllers/adminController');

// Register admin (protected)
router.post('/register', authenticateAdmin, registerAdmin);

// Login admin
router.post('/login', loginAdmin);

// Get all admins (protected)
router.get('/all', authenticateAdmin, getAllAdmins);

module.exports = router;
