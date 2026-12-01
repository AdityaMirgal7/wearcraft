const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/userauth');
const {
  saveDesign,
  getAllDesigns,
  getUserDesigns
} = require('../controllers/designController');

// Save a new design
router.post('/designs', authenticate, saveDesign);

// Get all designs – only for admin
router.get('/designs', getAllDesigns);

// Get designs for logged-in user
router.get('/designs/my', authenticate, getUserDesigns);

module.exports = router;
