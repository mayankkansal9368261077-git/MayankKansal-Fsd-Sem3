import { useNavigate } from 'react-router-dom';
import {
  Store,
  User,
  Mail,
  ShieldCheck,
  LogOut,
  Server,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../services/api';

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(false);
    navigate('/login');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            View your shop workspace details, owner account, and session security.
          </p>
        </div>
      </div>

      <div className="charts-grid" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Store size={18} style={{ color: 'var(--primary)' }} /> Shop Details
            </h2>
            <span className="badge badge-blue">Isolated Workspace</span>
          </div>
          <div className="card-body">
            <div className="form-grid">
              <div className="meta-tile form-group-full">
                <div className="meta-tile-label">Shop Name</div>
                <div className="meta-tile-value">{user?.shopName || '—'}</div>
              </div>
              <div className="meta-tile">
                <div className="meta-tile-label">Owner Name</div>
                <div className="meta-tile-value" style={{ fontSize: 15 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <User size={15} className="text-muted" />
                    {user?.ownerName || '—'}
                  </span>
                </div>
              </div>
              <div className="meta-tile">
                <div className="meta-tile-label">Email Address</div>
                <div
                  className="meta-tile-value"
                  style={{ fontSize: 14, wordBreak: 'break-all' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Mail size={15} className="text-muted" />
                    {user?.email || '—'}
                  </span>
                </div>
              </div>
              <div className="meta-tile">
                <div className="meta-tile-label">Phone</div>
                <div className="meta-tile-value" style={{ fontSize: 14 }}>
                  {user?.shopPhone || 'Not provided'}
                </div>
              </div>
              <div className="meta-tile">
                <div className="meta-tile-label">GSTIN</div>
                <div className="meta-tile-value mono" style={{ fontSize: 14 }}>
                  {user?.shopGstin || 'Not provided'}
                </div>
              </div>
              <div className="meta-tile form-group-full">
                <div className="meta-tile-label">Shop Address</div>
                <div className="meta-tile-value" style={{ fontSize: 14, fontWeight: 500 }}>
                  {user?.shopAddress || 'Not provided'}
                </div>
              </div>
            </div>

            <div className="alert alert-info" style={{ marginTop: 18, marginBottom: 0 }}>
              <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                Multi-shop isolation is enforced by your JWT authentication token. The
                frontend never passes a manual <code>shopId</code> to the backend API.
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Server size={18} style={{ color: 'var(--primary)' }} /> Backend Connection
              </h2>
            </div>
            <div className="card-body">
              <div className="meta-tile">
                <div className="meta-tile-label">Configured API Base URL</div>
                <div className="meta-tile-value mono" style={{ fontSize: 13.5 }}>
                  {API_BASE_URL}
                </div>
              </div>
              <p className="form-hint" style={{ marginTop: 10 }}>
                To change the backend endpoint, set <code>VITE_API_BASE_URL</code> in your{' '}
                <code>.env</code> file and restart the dev server.
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Lock size={18} style={{ color: 'var(--danger)' }} /> Session Management
              </h2>
            </div>
            <div className="card-body">
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, marginBottom: 16 }}>
                Signing out clears your stored JWT token from this browser and redirects
                you back to the login screen.
              </p>
              <button type="button" className="btn btn-danger" onClick={handleLogout}>
                <LogOut size={16} /> Logout from {user?.shopName || 'Workspace'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
