const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const DeliveryPartner = require('../models/DeliveryPartner');
const Order = require('../models/Order');

// Create a new delivery partner (admin only)
const createDeliveryPartner = async (req, res) => {
  try {
    const { fullName, email, phone, password, vehicleDetails } = req.body;

    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ message: 'Full name, email, phone, and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await DeliveryPartner.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ message: 'A delivery partner with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newPartner = new DeliveryPartner({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: hashedPassword,
      vehicleDetails: vehicleDetails ? vehicleDetails.trim() : ''
    });

    await newPartner.save();

    const partnerResponse = newPartner.toObject();
    delete partnerResponse.password;

    res.status(201).json({
      message: 'Delivery partner added successfully',
      partner: partnerResponse
    });
  } catch (error) {
    console.error('Error creating delivery partner:', error);
    res.status(500).json({ message: 'Failed to create delivery partner' });
  }
};

// Get all delivery partners (admin only)
const getAllDeliveryPartners = async (req, res) => {
  try {
    const partners = await DeliveryPartner.find()
      .select('-password')
      .sort({ createdAt: -1 });
    res.status(200).json(partners);
  } catch (error) {
    console.error('Error fetching delivery partners:', error);
    res.status(500).json({ message: 'Failed to fetch delivery partners' });
  }
};

// Toggle delivery partner active status (admin only)
const toggleDeliveryPartnerStatus = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(req.params.id);
    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }

    partner.isActive = typeof req.body.isActive === 'boolean'
      ? req.body.isActive
      : !partner.isActive;

    await partner.save();

    const partnerResponse = partner.toObject();
    delete partnerResponse.password;

    res.status(200).json({
      message: `Delivery partner ${partner.isActive ? 'activated' : 'deactivated'}`,
      partner: partnerResponse
    });
  } catch (error) {
    console.error('Error updating delivery partner status:', error);
    res.status(500).json({ message: 'Failed to update delivery partner status' });
  }
};

// Delete delivery partner (admin only)
const deleteDeliveryPartner = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findByIdAndDelete(req.params.id);
    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }

    await Order.updateMany(
      { assignedDeliveryPartner: partner._id, orderStatus: 'Assigned' },
      { $set: { assignedDeliveryPartner: null, orderStatus: 'Pending', assignedAt: null } }
    );

    res.status(200).json({ message: 'Delivery partner deleted successfully' });
  } catch (error) {
    console.error('Error deleting delivery partner:', error);
    res.status(500).json({ message: 'Failed to delete delivery partner' });
  }
};

// Login delivery partner
const loginDeliveryPartner = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const partner = await DeliveryPartner.findOne({ email: email.trim().toLowerCase() });
    if (!partner) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!partner.isActive) {
      return res.status(403).json({ message: 'Your delivery partner account is currently inactive. Please contact admin.' });
    }

    const isMatch = await bcrypt.compare(password, partner.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: partner._id, role: 'delivery_partner' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      token,
      partner: {
        _id: partner._id,
        fullName: partner.fullName,
        email: partner.email,
        phone: partner.phone,
        vehicleDetails: partner.vehicleDetails
      }
    });
  } catch (error) {
    console.error('Error logging in delivery partner:', error);
    res.status(500).json({ message: 'Failed to login' });
  }
};

// Get logged-in delivery partner profile
const getDeliveryPartnerProfile = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(req.deliveryPartnerId).select('-password');
    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }
    res.status(200).json(partner);
  } catch (error) {
    console.error('Error fetching delivery partner profile:', error);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
};

module.exports = {
  createDeliveryPartner,
  getAllDeliveryPartners,
  toggleDeliveryPartnerStatus,
  deleteDeliveryPartner,
  loginDeliveryPartner,
  getDeliveryPartnerProfile
};
