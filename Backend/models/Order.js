const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  product: {
    name: String,
    price: Number,
    image: String,
    backImage: String,
    description: String
  },
  isCustomized: { type: Boolean, default: false },
  designId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Design',
    default: null
  },
  customDesign: { type: mongoose.Schema.Types.Mixed, default: null },
  quantity: Number,
  size: String,
  totalPrice: Number,
  deliveryMethod: String,
  deliveryPrice: Number,
  paymentMethod: String,
  paymentStatus: { type: String, default: 'pending' },
  orderStatus: {
    type: String,
    enum: ['Pending', 'Assigned', 'Picked Up', 'Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
    default: 'Pending'
  },
  assignedDeliveryPartner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DeliveryPartner',
    default: null
  },
  trackingId: { type: String, default: '' },
  deliveryNotes: { type: String, default: '' },
  deliveryOtp: { type: String, default: null, select: false },
  deliveryOtpExpiresAt: { type: Date, default: null, select: false },
  assignedAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  shippingDetails: {
    firstName: String,
    lastName: String,
    email: String,
    phoneNumber: String,
    address: String,
    city: String,
    state: String,
    pinCode: String
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Order', orderSchema);
