import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Store,
  Eye,
  EyeOff,
  ShieldCheck,
  BarChart3,
  PackageCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/apiHelpers';

export default function Login() {
  const { login, isAuthenticated, clearSessionExpired } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const expired = searchParams.get('expired') === '1';

  const [form, setForm] = useState({
    email: '',
    password: '',
    rememberMe: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (expired) {
      clearSessionExpired();
    }
  }, [expired, clearSessionExpired]);

  const validate = () => {
    const errs = {};
    if (!form.email.trim()) {
      errs.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!form.password) {
      errs.password = 'Password is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const user = await login({
        email: form.email.trim(),
        password: form.password,
        rememberMe: form.rememberMe,
      });
      toast.success(`Welcome back to ${user.shopName}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="auth-hero-brand">
          <div className="brand-icon" style={{ width: 42, height: 42 }}>
            <Store size={22} />
          </div>
          <div>
            <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-0.02em' }}>
              StockFlow
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Multi-Shop Retail Inventory Suite
            </div>
          </div>
        </div>

        <div className="auth-hero-content">
          <h1>Smart Inventory &amp; Billing for Every Retail Shop</h1>
          <p>
            Manage products, live stock history, suppliers, customers, purchase
            bills, and POS sales invoices — all inside your own isolated shop
            workspace.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <ShieldCheck size={20} className="auth-feature-icon" />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Isolated Multi-Shop Workspaces</div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  JWT-authenticated access keeps every shop&apos;s data strictly separate.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <PackageCheck size={20} className="auth-feature-icon" />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Real-Time Stock Tracking</div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  Every manual adjustment, purchase, and sale is recorded chronologically.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <BarChart3 size={20} className="auth-feature-icon" />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Insights &amp; Printable Invoices</div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  Track monthly revenue, profit estimates, low-stock alerts, and CSV exports.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: '#94a3b8' }}>
          &copy; {new Date().getFullYear()} StockFlow Inventory Manager
        </div>
      </div>

      <div className="auth-form-side">
        <div className="auth-card">
          <h2>Sign in to your shop</h2>
          <p className="auth-card-subtitle">
            Enter your account credentials to access your shop dashboard.
          </p>

          {expired && (
            <div className="alert alert-warning">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          )}

          {apiError && (
            <div className="alert alert-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{apiError}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                Email Address <span className="required">*</span>
              </label>
              <input
                id="login-email"
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                placeholder="owner@yourshop.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Password <span className="required">*</span>
              </label>
              <div className="password-wrapper">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <div className="auth-row">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.rememberMe}
                  onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
                />
                <span>Remember me</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Login to Dashboard'}
            </button>
          </form>

          <p className="auth-switch">
            Don&apos;t have a shop workspace yet?{' '}
            <Link to="/register" className="font-semibold">
              Register your shop
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
