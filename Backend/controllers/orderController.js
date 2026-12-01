const Order = require('../models/Order');
const DeliveryPartner = require('../models/DeliveryPartner');
const { sendDeliveryOtpEmail } = require('../utils/emailService');

const ALLOWED_DELIVERY_STATUSES = [
  'Assigned',
  'Picked Up',
  'Out for Delivery',
  'Delivered',
  'Failed',
  'Cancelled'
];

const FORWARD_STATUS_TRANSITIONS = {
  Pending: ['Assigned', 'Picked Up', 'Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
  Assigned: ['Picked Up', 'Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
  'Picked Up': ['Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
  'Out for Delivery': ['Delivered', 'Failed', 'Cancelled'],
  Delivered: [],
  Failed: [],
  Cancelled: []
};

const DELIVERY_OTP_TTL_MS = 15 * 60 * 1000;

const generateOtpCode = () => Math.floor(100000 + Math.random() * 900000).toString();

// Save a new order
const saveOrder = async (req, res) => {
  try {
    const {
      product,
      isCustomized,
      designId,
      customDesign,
      quantity,
      size,
      totalPrice,
      deliveryMethod,
      deliveryPrice,
      paymentMethod,
      paymentStatus,
      shippingDetails
    } = req.body;

    const newOrder = new Order({
      product,
      isCustomized: Boolean(isCustomized || customDesign || designId),
      designId: designId || null,
      customDesign: customDesign || null,
      quantity,
      size,
      totalPrice,
      deliveryMethod,
      deliveryPrice,
      paymentMethod,
      paymentStatus,
      shippingDetails
    });

    await newOrder.save();
    res.status(201).json({ message: 'Order saved successfully' });
  } catch (error) {
    console.error('Error saving order:', error);
    res.status(500).json({ error: 'Failed to save order' });
  }
};

// GET all orders (admin only)
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('assignedDeliveryPartner', 'fullName email phone vehicleDetails isActive')
      .sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
};

// GET users orders
const getUserOrders = async (req, res) => {
  try {
    const orders = await Order.find({ 'shippingDetails.email': req.user.email })
      .populate('assignedDeliveryPartner', 'fullName phone vehicleDetails')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('Error fetching user orders:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// Assign or reassign a delivery partner to an order (admin only)
const assignDeliveryPartner = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { deliveryPartnerId, trackingId, deliveryNotes } = req.body;

    if (!deliveryPartnerId) {
      return res.status(400).json({ message: 'Delivery partner is required' });
    }

    const [order, partner] = await Promise.all([
      Order.findById(orderId),
      DeliveryPartner.findById(deliveryPartnerId)
    ]);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (!partner) {
      return res.status(404).json({ message: 'Delivery partner not found' });
    }

    if (!partner.isActive) {
      return res.status(400).json({ message: 'Selected delivery partner is currently inactive' });
    }

    order.assignedDeliveryPartner = partner._id;
    order.trackingId = typeof trackingId === 'string' ? trackingId.trim() : order.trackingId;
    order.deliveryNotes = typeof deliveryNotes === 'string' ? deliveryNotes.trim() : order.deliveryNotes;
    order.assignedAt = new Date();
    if (order.orderStatus !== 'Delivered') {
      order.orderStatus = 'Assigned';
    }

    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate('assignedDeliveryPartner', 'fullName email phone vehicleDetails isActive');

    res.status(200).json({
      message: 'Delivery partner assigned successfully',
      order: populatedOrder
    });
  } catch (error) {
    console.error('Error assigning delivery partner:', error);
    res.status(500).json({ message: 'Failed to assign delivery partner' });
  }
};

// GET orders assigned to logged-in delivery partner
const getAssignedOrders = async (req, res) => {
  try {
    const orders = await Order.find({ assignedDeliveryPartner: req.deliveryPartnerId })
      .populate('assignedDeliveryPartner', 'fullName email phone vehicleDetails')
      .sort({ assignedAt: -1, createdAt: -1 });
    res.status(200).json(orders);
  } catch (error) {
    console.error('Error fetching assigned orders:', error);
    res.status(500).json({ message: 'Failed to fetch assigned orders' });
  }
};

// Generate & log delivery OTP for customer verification at delivery time
const sendDeliveryOtp = async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findOne({
      _id: orderId,
      assignedDeliveryPartner: req.deliveryPartnerId
    }).select('+deliveryOtp +deliveryOtpExpiresAt');

    if (!order) {
      return res.status(404).json({ message: 'Order not found or not assigned to you' });
    }

    const currentStatus = order.orderStatus || 'Assigned';
    const allowedNext = FORWARD_STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowedNext.includes('Delivered')) {
      return res.status(400).json({
        message: `Cannot generate delivery OTP when order status is "${currentStatus}"`
      });
    }

    const otp = generateOtpCode();
    order.deliveryOtp = otp;
    order.deliveryOtpExpiresAt = new Date(Date.now() + DELIVERY_OTP_TTL_MS);
    await order.save();

    const customerName = `${order.shippingDetails?.firstName || ''} ${order.shippingDetails?.lastName || ''}`.trim();
    const customerEmail = order.shippingDetails?.email || 'N/A';

    console.log('\n================ DELIVERY OTP ================');
    console.log(`Order ID       : ${order._id}`);
    console.log(`Customer       : ${customerName || 'Customer'} (${customerEmail})`);
    console.log(`Product        : ${order.product?.name || 'N/A'}`);
    console.log(`Delivery OTP   : ${otp}`);
    console.log(`Expires At     : ${order.deliveryOtpExpiresAt.toISOString()}`);
    console.log('==============================================\n');

    await sendDeliveryOtpEmail({
      to: customerEmail,
      customerName,
      orderId: order._id,
      productName: order.product?.name || 'your order',
      otp
    });

    res.status(200).json({
      message: 'Delivery OTP generated (check backend server terminal).'
    });
  } catch (error) {
    console.error('Error generating delivery OTP:', error);
    res.status(500).json({ message: 'Failed to generate delivery OTP' });
  }
};

// Update order/product delivery status by assigned delivery partner
const updateOrderStatusByDelivery = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { orderStatus, deliveryNotes, paymentStatus, otp } = req.body;

    if (!ALLOWED_DELIVERY_STATUSES.includes(orderStatus)) {
      return res.status(400).json({
        message: `Invalid status. Allowed values: ${ALLOWED_DELIVERY_STATUSES.join(', ')}`
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      assignedDeliveryPartner: req.deliveryPartnerId
    }).select('+deliveryOtp +deliveryOtpExpiresAt');

    if (!order) {
      return res.status(404).json({ message: 'Order not found or not assigned to you' });
    }

    const currentStatus = order.orderStatus || 'Assigned';
    const allowedNext = FORWARD_STATUS_TRANSITIONS[currentStatus] || [];

    if (!allowedNext.includes(orderStatus)) {
      return res.status(400).json({
        message: `Cannot change status from "${currentStatus}" to "${orderStatus}". Status can only move forward.`
      });
    }

    if (orderStatus === 'Delivered') {
      const providedOtp = otp ? String(otp).trim() : '';
      if (!providedOtp) {
        return res.status(400).json({
          message: 'Delivery OTP is required to mark an order as Delivered'
        });
      }

      if (!order.deliveryOtp || !order.deliveryOtpExpiresAt) {
        return res.status(400).json({
          message: 'Please generate a delivery OTP first before verifying delivery'
        });
      }

      if (new Date() > order.deliveryOtpExpiresAt) {
        return res.status(400).json({
          message: 'Delivery OTP has expired. Please generate a new OTP.'
        });
      }

      if (order.deliveryOtp !== providedOtp) {
        return res.status(400).json({
          message: 'Invalid delivery OTP. Please check and try again.'
        });
      }
    }

    order.orderStatus = orderStatus;
    if (typeof deliveryNotes === 'string') {
      order.deliveryNotes = deliveryNotes.trim();
    }

    if (orderStatus === 'Delivered') {
      order.deliveredAt = new Date();
      order.deliveryOtp = null;
      order.deliveryOtpExpiresAt = null;
      if (order.paymentMethod?.toLowerCase() === 'cod' && paymentStatus === 'paid') {
        order.paymentStatus = 'paid';
      }
    }

    await order.save();

    const updatedOrder = await Order.findById(order._id)
      .populate('assignedDeliveryPartner', 'fullName email phone vehicleDetails');

    res.status(200).json({
      message: 'Order status updated successfully',
      order: updatedOrder
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ message: 'Failed to update order status' });
  }
};

module.exports = {
  saveOrder,
  getAllOrders,
  getUserOrders,
  assignDeliveryPartner,
  getAssignedOrders,
  sendDeliveryOtp,
  updateOrderStatusByDelivery
};
