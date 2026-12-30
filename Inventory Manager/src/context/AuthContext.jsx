import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  authAPI,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
  clearStoredAuth,
  registerUnauthorizedHandler,
} from '../services/api';

const AuthContext = createContext(null);

/**
 * Normalizes backend user/shop response objects into a consistent frontend shape.
 * Supports common MERN patterns:
 *   { token, user: { name, ownerName, email, shopName }, shop: { name, ... } }
 *   { accessToken, ownerName, shopName, email }
 */
function normalizeAuthUser(data, fallback = {}) {
  const userObj = data?.user || data?.owner || data?.account || {};
  const shopObj = data?.shop || userObj?.shop || {};

  return {
    id: userObj._id || userObj.id || data?.id || data?._id || '',
    ownerName:
      userObj.ownerName ||
      userObj.name ||
      data?.ownerName ||
      data?.name ||
      fallback.ownerName ||
      'Shop Owner',
    email: userObj.email || data?.email || fallback.email || '',
    shopName:
      shopObj.name ||
      shopObj.shopName ||
      userObj.shopName ||
      data?.shopName ||
      fallback.shopName ||
      'My Retail Shop',
    shopPhone: shopObj.phone || userObj.phone || data?.phone || '',
    shopAddress: shopObj.address || userObj.address || data?.address || '',
    shopGstin: shopObj.gstin || userObj.gstin || data?.gstin || '',
    role: userObj.role || data?.role || 'Owner',
  };
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback((expired = false) => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    setSessionExpired(expired);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout(true);
    });
    return () => registerUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async ({ email, password, rememberMe = true }) => {
    const response = await authAPI.login({ email, password });
    const data = response.data?.data || response.data;
    const receivedToken = data?.token || data?.accessToken || data?.jwt;

    if (!receivedToken) {
      throw new Error(
        'Login succeeded but the server did not return a JWT token (expected "token" or "accessToken").'
      );
    }

    const normalizedUser = normalizeAuthUser(data, { email });
    setStoredAuth(receivedToken, normalizedUser, rememberMe);
    setToken(receivedToken);
    setUser(normalizedUser);
    setSessionExpired(false);
    return normalizedUser;
  }, []);

  const register = useCallback(async ({ ownerName, shopName, email, password }) => {
    const response = await authAPI.register({
      ownerName,
      shopName,
      email,
      password,
    });
    const data = response.data?.data || response.data;
    const receivedToken = data?.token || data?.accessToken || data?.jwt;

    // If the backend auto-logs-in after registration by returning a token, store it
    if (receivedToken) {
      const normalizedUser = normalizeAuthUser(data, {
        ownerName,
        shopName,
        email,
      });
      setStoredAuth(receivedToken, normalizedUser, true);
      setToken(receivedToken);
      setUser(normalizedUser);
      setSessionExpired(false);
      return { autoLoggedIn: true, user: normalizedUser };
    }

    return { autoLoggedIn: false, message: response.data?.message };
  }, []);

  const clearSessionExpired = useCallback(() => setSessionExpired(false), []);

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token),
    sessionExpired,
    clearSessionExpired,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
