import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import DesignPreviewCanvas from './DesignPreviewCanvas';
import './Admin.css';
import './DeliveryDashboard.css';

const FORWARD_STATUS_TRANSITIONS = {
  Pending: ['Assigned', 'Picked Up', 'Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
  Assigned: ['Picked Up', 'Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
  'Picked Up': ['Out for Delivery', 'Delivered', 'Failed', 'Cancelled'],
  'Out for Delivery': ['Delivered', 'Failed', 'Cancelled'],
  Delivered: [],
  Failed: [],
  Cancelled: []
};

const formatStatusClass = (status) => {
  if (!status) return 'assigned';
  return status.toLowerCase().replace(/\s+/g, '-');
};

const formatPaymentMethod = (method) => {
  if (!method) return '';
  const lower = method.toLowerCase();
  if (lower === 'cod') return 'COD';
  if (lower === 'razorpay') return 'Razorpay';
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};

const DeliveryDashboard = () => {
  const navigate = useNavigate();
  const [partner, setPartner] = useState(() => {
    try {
      const saved = localStorage.getItem('deliveryPartner');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewOrder, setPreviewOrder] = useState(null);
  const [orderToUpdate, setOrderToUpdate] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [markCodPaid, setMarkCodPaid] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');

  const handleLogout = useCallback(() => {
    localStorage.removeItem('deliveryToken');
    localStorage.removeItem('deliveryPartner');
    navigate('/delivery-login');
  }, [navigate]);

  const fetchDashboardData = useCallback(async () => {
    const token = localStorage.getItem('deliveryToken');
    if (!token) {
      handleLogout();
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [profileRes, ordersRes] = await Promise.all([
        fetch('http://localhost:5000/api/delivery-partner/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('http://localhost:5000/api/order/delivery/my-orders', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      if (
        profileRes.status === 401 ||
        profileRes.status === 403 ||
        ordersRes.status === 401 ||
        ordersRes.status === 403
      ) {
        handleLogout();
        return;
      }

      if (!profileRes.ok || !ordersRes.ok) {
        throw new Error('Failed to load delivery dashboard data');
      }

      const profileData = await profileRes.json();
      const ordersData = await ordersRes.json();

      setPartner(profileData);
      localStorage.setItem('deliveryPartner', JSON.stringify(profileData));
      setOrders(ordersData);
    } catch (err) {
      console.error('Error fetching delivery dashboard:', err);
      setError('Failed to load assigned orders. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const getAllowedNextStatuses = (order) => {
    const currentStatus = order?.orderStatus || 'Assigned';
    return FORWARD_STATUS_TRANSITIONS[currentStatus] || [];
  };

  const handleOpenUpdateModal = (order) => {
    const allowedNext = getAllowedNextStatuses(order);
    if (allowedNext.length === 0) return;

    setOrderToUpdate(order);
    setNewStatus(allowedNext[0]);
    setDeliveryNotes(order.deliveryNotes || '');
    setMarkCodPaid(
      order.paymentMethod?.toLowerCase() === 'cod' && order.paymentStatus === 'paid'
    );
    setOtpInput('');
    setOtpMessage('');
    setUpdateError('');
  };

  const handleCloseUpdateModal = () => {
    setOrderToUpdate(null);
    setNewStatus('');
    setDeliveryNotes('');
    setMarkCodPaid(false);
    setOtpInput('');
    setOtpMessage('');
    setUpdateError('');
  };

  const handleSendDeliveryOtp = async () => {
    if (!orderToUpdate) return;
    const token = localStorage.getItem('deliveryToken');
    if (!token) {
      handleLogout();
      return;
    }

    setOtpSending(true);
    setOtpMessage('');
    setUpdateError('');

    try {
      const response = await fetch(
        `http://localhost:5000/api/order/delivery/${orderToUpdate._id}/send-delivery-otp`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (response.status === 401 || response.status === 403) {
        handleLogout();
        return;
      }

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to generate delivery OTP');
      }

      setOtpMessage(result.message || 'OTP generated. Check backend terminal and enter OTP below.');
    } catch (err) {
      console.error('Error generating delivery OTP:', err);
      setUpdateError(err.message || 'Failed to generate delivery OTP');
    } finally {
      setOtpSending(false);
    }
  };

  const handleUpdateStatusSubmit = async (e) => {
    e.preventDefault();
    if (!orderToUpdate || !newStatus) return;

    if (newStatus === 'Delivered' && !otpInput.trim()) {
      setUpdateError('Please generate and enter the delivery OTP to confirm delivery.');
      return;
    }

    const token = localStorage.getItem('deliveryToken');
    if (!token) {
      handleLogout();
      return;
    }

    setUpdating(true);
    setUpdateError('');

    try {
      const payload = {
        orderStatus: newStatus,
        deliveryNotes
      };

      if (newStatus === 'Delivered') {
        payload.otp = otpInput.trim();
        if (orderToUpdate.paymentMethod?.toLowerCase() === 'cod' && markCodPaid) {
          payload.paymentStatus = 'paid';
        }
      }

      const response = await fetch(
        `http://localhost:5000/api/order/delivery/${orderToUpdate._id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        }
      );

      if (response.status === 401 || response.status === 403) {
        handleLogout();
        return;
      }

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to update status');
      }

      setOrders((prev) =>
        prev.map((order) => (order._id === result.order._id ? result.order : order))
      );
      if (previewOrder && previewOrder._id === result.order._id) {
        setPreviewOrder(result.order);
      }
      handleCloseUpdateModal();
    } catch (err) {
      console.error('Error updating order status:', err);
      setUpdateError(err.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const allowedNextForModal = orderToUpdate ? getAllowedNextStatuses(orderToUpdate) : [];

  return (
    <div className="admin-page">
      <div className="admin-container">
        <div className="admin-sidebar">
          <div className="partner-profile-card">
            <div className="partner-avatar">
              {partner?.fullName?.charAt(0).toUpperCase() || 'D'}
            </div>
            <h3>{partner?.fullName || 'Delivery Partner'}</h3>
            <p className="partner-meta">{partner?.email}</p>
            <p className="partner-meta">{partner?.phone}</p>
            {partner?.vehicleDetails && (
              <p className="partner-vehicle">{partner.vehicleDetails}</p>
            )}
          </div>

          <nav className="admin-nav">
            <button
              className="logout-button"
              onClick={handleLogout}
            >
              <i className="fas fa-sign-out-alt"></i> Logout
            </button>
          </nav>
        </div>

        <div className="admin-content">
          <div className="panel-section">
            <div className="panel-header">
              <h2>Assigned Orders</h2>
              <button className="add-btn" onClick={fetchDashboardData} disabled={loading}>
                {loading ? 'Refreshing...' : 'Refresh Orders'}
              </button>
            </div>

            {error && <div className="error-message">{error}</div>}

            {loading ? (
              <div className="loading">Loading assigned orders...</div>
            ) : orders.length === 0 ? (
              <div className="delivery-empty">No orders assigned to you yet.</div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Customer Name</th>
                      <th>Phone</th>
                      <th>Address</th>
                      <th>Product Name</th>
                      <th>Image</th>
                      <th>Quantity</th>
                      <th>Size</th>
                      <th>Total Price</th>
                      <th>Payment Method</th>
                      <th>Payment Status</th>
                      <th>Tracking ID</th>
                      <th>Order Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order, index) => {
                      const currentStatus = order.orderStatus || 'Assigned';
                      const canAdvance = getAllowedNextStatuses(order).length > 0;
                      return (
                        <tr key={order._id}>
                          <td>{index + 1}</td>
                          <td>
                            {order.shippingDetails?.firstName} {order.shippingDetails?.lastName}
                          </td>
                          <td>{order.shippingDetails?.phoneNumber}</td>
                          <td>
                            {order.shippingDetails?.address}, {order.shippingDetails?.city},{' '}
                            {order.shippingDetails?.state} - {order.shippingDetails?.pinCode}
                          </td>
                          <td>
                            {order.product?.name}
                            {order.isCustomized && (
                              <span className="order-type-badge customized">Customized</span>
                            )}
                          </td>
                          <td>
                            {order.isCustomized && order.customDesign ? (
                              <DesignPreviewCanvas
                                product={order.product}
                                customDesign={order.customDesign}
                                size={50}
                                showBackIfPresent={false}
                              />
                            ) : order.product?.image ? (
                              <img
                                src={order.product.image}
                                alt={order.product.name}
                                style={{
                                  width: '50px',
                                  height: '50px',
                                  objectFit: 'cover',
                                  borderRadius: '4px'
                                }}
                              />
                            ) : null}
                          </td>
                          <td>{order.quantity}</td>
                          <td>{order.size}</td>
                          <td>₹{order.totalPrice}</td>
                          <td>{formatPaymentMethod(order.paymentMethod)}</td>
                          <td>{order.paymentStatus}</td>
                          <td>{order.trackingId || '—'}</td>
                          <td>
                            <span className={`order-status-badge status-${formatStatusClass(currentStatus)}`}>
                              {currentStatus}
                            </span>
                          </td>
                          <td>
                            <div className="action-buttons">
                              <button
                                className="preview-btn"
                                onClick={() => setPreviewOrder(order)}
                              >
                                Preview
                              </button>
                              <button
                                className={`assign-delivery-btn ${!canAdvance ? 'locked-status-btn' : ''}`}
                                onClick={() => handleOpenUpdateModal(order)}
                                disabled={!canAdvance}
                                title={
                                  canAdvance
                                    ? 'Update delivery status'
                                    : `Status "${currentStatus}" is final and cannot be changed`
                                }
                              >
                                {canAdvance ? 'Update Status' : currentStatus}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {previewOrder && (
        <div className="preview-modal">
          <div className="preview-content">
            <div className="preview-header">
              <h3>Order Preview</h3>
              <button className="close-btn" onClick={() => setPreviewOrder(null)}>
                ×
              </button>
            </div>
            <div className="preview-body">
              <p>
                <strong>Customer:</strong> {previewOrder.shippingDetails?.firstName}{' '}
                {previewOrder.shippingDetails?.lastName}
              </p>
              <p>
                <strong>Email:</strong> {previewOrder.shippingDetails?.email}
              </p>
              <p>
                <strong>Phone:</strong> {previewOrder.shippingDetails?.phoneNumber}
              </p>
              <p>
                <strong>Address:</strong> {previewOrder.shippingDetails?.address},{' '}
                {previewOrder.shippingDetails?.city}, {previewOrder.shippingDetails?.state} -{' '}
                {previewOrder.shippingDetails?.pinCode}
              </p>
              <p>
                <strong>Product:</strong> {previewOrder.product?.name}
                {previewOrder.isCustomized && (
                  <span className="order-type-badge customized">Customized</span>
                )}
              </p>
              <p>
                <strong>Description:</strong> {previewOrder.product?.description}
              </p>
              <p>
                <strong>Quantity:</strong> {previewOrder.quantity}
              </p>
              <p>
                <strong>Size:</strong> {previewOrder.size}
              </p>
              <p>
                <strong>Total Price:</strong> ₹{previewOrder.totalPrice}
              </p>
              <p>
                <strong>Payment Method:</strong> {formatPaymentMethod(previewOrder.paymentMethod)}
              </p>
              <p>
                <strong>Payment Status:</strong> {previewOrder.paymentStatus}
              </p>
              <p>
                <strong>Order Status:</strong> {previewOrder.orderStatus || 'Assigned'}
              </p>
              {previewOrder.trackingId && (
                <p>
                  <strong>Tracking ID:</strong> {previewOrder.trackingId}
                </p>
              )}
              {previewOrder.deliveryNotes && (
                <p>
                  <strong>Delivery Notes:</strong> {previewOrder.deliveryNotes}
                </p>
              )}
              {previewOrder.assignedAt && (
                <p>
                  <strong>Assigned At:</strong> {new Date(previewOrder.assignedAt).toLocaleString()}
                </p>
              )}
              {previewOrder.deliveredAt && (
                <p>
                  <strong>Delivered At:</strong> {new Date(previewOrder.deliveredAt).toLocaleString()}
                </p>
              )}
              {previewOrder.isCustomized && previewOrder.customDesign ? (
                <div style={{ marginTop: '12px' }}>
                  <p><strong>Customized Design Preview:</strong></p>
                  <DesignPreviewCanvas
                    product={previewOrder.product}
                    customDesign={previewOrder.customDesign}
                    size={140}
                    showBackIfPresent={true}
                  />
                </div>
              ) : previewOrder.product?.image ? (
                <img
                  src={previewOrder.product.image}
                  alt={previewOrder.product.name}
                  style={{
                    marginTop: '10px',
                    width: '100px',
                    height: '100px',
                    objectFit: 'cover',
                    borderRadius: '4px'
                  }}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {orderToUpdate && (
        <div className="preview-modal">
          <div className="preview-content assign-delivery-modal">
            <div className="preview-header">
              <h3>Update Delivery Status</h3>
              <button className="close-btn" onClick={handleCloseUpdateModal}>
                ×
              </button>
            </div>
            <div className="preview-body">
              <div className="assign-order-summary">
                <p>
                  <strong>Customer:</strong> {orderToUpdate.shippingDetails?.firstName}{' '}
                  {orderToUpdate.shippingDetails?.lastName}
                </p>
                <p>
                  <strong>Product:</strong> {orderToUpdate.product?.name} (Qty:{' '}
                  {orderToUpdate.quantity})
                </p>
                <p>
                  <strong>Current Status:</strong> {orderToUpdate.orderStatus || 'Assigned'}
                </p>
              </div>

              {updateError && <div className="error-message">{updateError}</div>}
              {otpMessage && <div className="otp-info-message">{otpMessage}</div>}

              <form onSubmit={handleUpdateStatusSubmit} className="assign-delivery-form">
                <div className="form-group">
                  <label htmlFor="orderStatusSelect">Next Status (Forward Only) *</label>
                  <select
                    id="orderStatusSelect"
                    value={newStatus}
                    onChange={(e) => {
                      setNewStatus(e.target.value);
                      setUpdateError('');
                    }}
                    required
                  >
                    {allowedNextForModal.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                {newStatus === 'Delivered' && (
                  <div className="otp-verification-box">
                    <div className="otp-verification-header">
                      <span>Customer Delivery OTP Verification</span>
                      <button
                        type="button"
                        className="edit-btn"
                        onClick={handleSendDeliveryOtp}
                        disabled={otpSending}
                      >
                        {otpSending ? 'Generating OTP...' : 'Generate OTP'}
                      </button>
                    </div>
                    <div className="form-group">
                      <label htmlFor="deliveryOtpInput">Enter 6-Digit Delivery OTP *</label>
                      <input
                        id="deliveryOtpInput"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="Enter OTP from backend terminal / customer"
                        required
                      />
                    </div>

                    {orderToUpdate.paymentMethod?.toLowerCase() === 'cod' && (
                      <label className="cod-checkbox-label">
                        <input
                          type="checkbox"
                          checked={markCodPaid}
                          onChange={(e) => setMarkCodPaid(e.target.checked)}
                        />
                        <span>Mark Cash on Delivery payment as collected (Paid)</span>
                      </label>
                    )}
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="deliveryNotesInput">Delivery Notes</label>
                  <textarea
                    id="deliveryNotesInput"
                    rows="3"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Add handover note, recipient name, or reason if failed/cancelled"
                  />
                </div>

                <div className="assign-delivery-actions">
                  <button
                    type="button"
                    className="cancel-btn"
                    onClick={handleCloseUpdateModal}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="assign-delivery-btn" disabled={updating}>
                    {updating
                      ? 'Updating...'
                      : newStatus === 'Delivered'
                        ? 'Verify OTP & Deliver'
                        : 'Save Status'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryDashboard;
