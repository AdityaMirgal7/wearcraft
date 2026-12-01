import React from 'react';
import { Navigate } from 'react-router-dom';
import { getAuthState } from '../utils/auth';

function UserProtectedRoute({ children }) {
  if (!getAuthState().isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default UserProtectedRoute; 