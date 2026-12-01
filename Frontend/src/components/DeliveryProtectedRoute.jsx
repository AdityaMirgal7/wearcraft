import React from 'react';
import { Navigate } from 'react-router-dom';

function DeliveryProtectedRoute({ children }) {
  const isAuthenticated = localStorage.getItem('deliveryToken');

  if (!isAuthenticated) {
    return <Navigate to="/delivery-login" replace />;
  }

  return children;
}

export default DeliveryProtectedRoute;
