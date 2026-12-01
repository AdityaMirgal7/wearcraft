import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './DeliveryLogin.css';

function DeliveryLogin() {
  const [credentials, setCredentials] = useState({
    email: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setCredentials((prev) => ({
      ...prev,
      [name]: value
    }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:5000/api/delivery-partner/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(credentials)
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || 'Invalid credentials');
      } else {
        localStorage.setItem('deliveryToken', data.token);
        localStorage.setItem('deliveryPartner', JSON.stringify(data.partner));
        navigate('/delivery-dashboard');
      }
    } catch (err) {
      console.error('Delivery login error:', err);
      setError('Server error. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="delivery-login-container">
      <div className="delivery-login-box">
        <div className="delivery-login-header">
          <h2>Delivery Partner Login</h2>
          <p className="delivery-login-subtitle">
            Sign in with the credentials created by your admin to view and update assigned deliveries
          </p>
        </div>

        <form onSubmit={handleSubmit} className="delivery-login-form">
          {error && <div className="delivery-login-error">{error}</div>}

          <div className="form-group">
            <label htmlFor="delivery-email">Email Address *</label>
            <input
              type="email"
              id="delivery-email"
              name="email"
              value={credentials.email}
              onChange={handleChange}
              placeholder="Enter your delivery partner email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="delivery-password">Password *</label>
            <input
              type="password"
              id="delivery-password"
              name="password"
              value={credentials.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          <button type="submit" className="delivery-login-btn" disabled={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="delivery-login-footer">
          <button type="button" className="back-home-link" onClick={() => navigate('/')}>
            ← Back to Storefront
          </button>
        </div>
      </div>
    </div>
  );
}

export default DeliveryLogin;
