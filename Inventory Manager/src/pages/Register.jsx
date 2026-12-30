import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getApiErrorMessage } from '../utils/apiHelpers';

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    ownerName: '',
    shopName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const validate = () => {
    const errs = {};
    if (!form.ownerName.trim()) errs.ownerName = 'Owner name is required';
    if (!form.shopName.trim()) errs.shopName = 'Shop name is required';
    if (!form.email.trim()) {
      errs.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!form.password) {
      errs.password = 'Password is required';
    } else if (form.password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    }
    if (!form.confirmPassword) {
      errs.confirmPassword = 'Please confirm your password';
    } else if (form.confirmPassword !== form.password) {
      errs.confirmPassword = 'Passwords do not match';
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
      const result = await register({
        ownerName: form.ownerName.trim(),
        shopName: form.shopName.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      if (result.autoLoggedIn) {
        toast.success(`Shop workspace "${form.shopName.trim()}" created!`);
        navigate('/dashboard', { replace: true });
      } else {
        toast.success(
          result.message || 'Shop registered successfully! Please sign in.'
        );
        navigate('/login', { replace: true });
      }
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Unable to register shop.'));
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
          <h1>Create Your Dedicated Shop Workspace</h1>
          <p>
            Every newly registered shop automatically gets its own completely
            isolated catalog, suppliers, customers, billing history, and analytics.
          </p>

          <div className="auth-features">
            <div className="auth-feature-item">
              <Layers size={20} className="auth-feature-icon" />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Private Data Partitioning</div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  No shop can ever view or edit another shop&apos;s inventory or bills.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <ShieldCheck size={20} className="auth-feature-icon" />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Secure JWT Sessions</div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  Every API call is scoped on the backend using your verified token.
                </div>
              </div>
            </div>
            <div className="auth-feature-item">
              <CheckCircle2 size={20} className="auth-feature-icon" />
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Ready in Seconds</div>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  Start adding products with Google Drive images immediately after signup.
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
        <div className="auth-card" style={{ maxWidth: 480 }}>
          <h2>Register your shop</h2>
          <p className="auth-card-subtitle">
            Set up a new retail workspace for your business.
          </p>

          {apiError && (
            <div className="alert alert-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{apiError}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="reg-owner" className="form-label">
                Owner Name <span className="required">*</span>
              </label>
              <input
                id="reg-owner"
                type="text"
                className={`form-control ${errors.ownerName ? 'is-invalid' : ''}`}
                placeholder="e.g., Rahul Sharma"
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              />
              {errors.ownerName && <span className="form-error">{errors.ownerName}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="reg-shop" className="form-label">
                Shop Name <span className="required">*</span>
              </label>
              <input
                id="reg-shop"
                type="text"
                className={`form-control ${errors.shopName ? 'is-invalid' : ''}`}
                placeholder="e.g., Sharma Electronics & Mart"
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
              />
              {errors.shopName && <span className="form-error">{errors.shopName}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="reg-email" className="form-label">
                Email Address <span className="required">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                placeholder="owner@yourshop.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="reg-password" className="form-label">
                  Password <span className="required">*</span>
                </label>
                <div className="password-wrapper">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                    placeholder="Min. 6 characters"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {errors.password && <span className="form-error">{errors.password}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="reg-confirm" className="form-label">
                  Confirm Password <span className="required">*</span>
                </label>
                <div className="password-wrapper">
                  <input
                    id="reg-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    className={`form-control ${errors.confirmPassword ? 'is-invalid' : ''}`}
                    placeholder="Re-enter password"
                    value={form.confirmPassword}
                    onChange={(e) =>
                      setForm({ ...form, confirmPassword: e.target.value })
                    }
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  >
                    {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <span className="form-error">{errors.confirmPassword}</span>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting}
            >
              {submitting ? 'Creating Shop Workspace...' : 'Create Shop Account'}
            </button>
          </form>

          <p className="auth-switch">
            Already registered?{' '}
            <Link to="/login" className="font-semibold">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
