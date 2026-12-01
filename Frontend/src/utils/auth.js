/**
 * Read the current user and token from localStorage safely.
 * @returns {{ user: object | null, token: string | null, isAuthenticated: boolean }}
 */
export const getAuthState = () => {
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem('user'));
  } catch {
    localStorage.removeItem('user');
  }
  const token = localStorage.getItem('token');
  return {
    user,
    token,
    isAuthenticated: Boolean(user?.isLoggedIn && token)
  };
};

/**
 * Clear stored user authentication data from localStorage.
 */
export const clearAuthState = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
};
