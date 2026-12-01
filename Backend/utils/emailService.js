
const nodemailer = require('nodemailer');

const sendDeliveryOtpEmail = async ({
  to,
  customerName,
  orderId,
  productName,
  otp
}) => {
  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS
      }
    });

    const info = await transporter.sendMail({
      from: `"Wear-Craft Delivery" <${process.env.GMAIL_USER}>`,
      to,
      subject: `Delivery Verification OTP for Order ${orderId}`,

      text: `Hi ${customerName || 'Customer'}, your OTP to confirm delivery of ${productName} is ${otp}. It expires in 15 minutes.`,

      html: `
        <p>Hi ${customerName || 'Customer'},</p>
        <p>Your delivery verification OTP for
        <strong>${productName}</strong> (Order ID: ${orderId}) is:</p>

        <h2 style="letter-spacing: 4px;">${otp}</h2>

        <p>Share this OTP with the delivery partner only at the time of delivery.</p>
        <p>This OTP expires in 15 minutes.</p>
        <p>Thank you for shopping with Wear-Craft!</p>
      `
    });

    console.log('OTP email sent:', info.messageId);

    return {
      sent: true,
      recipient: to,
      orderId
    };

  } catch (error) {
    console.error('Error sending delivery OTP:', error);
    throw error;
  }
};

module.exports = {
  sendDeliveryOtpEmail
};
