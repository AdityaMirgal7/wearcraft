const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/userauth');
const {
  signup,
  login,
  getAllUsers,
  getCurrentUser
} = require('../controllers/userController');

// POST /api/signup
//API for Signup 
router.post('/signup', signup);

// POST /api/login
//API for Login
router.post('/login', login);

// GET all users
router.get('/users', getAllUsers);

// GET particular user for displying on the accoutpage
router.get('/me', authenticate, getCurrentUser);

module.exports = router;
