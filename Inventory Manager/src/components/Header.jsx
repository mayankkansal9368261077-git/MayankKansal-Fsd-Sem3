import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Menu, AlertTriangle, Store, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header({ onMenuClick, lowStockProducts = [] }) {
  const { user } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef(null);

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const initials = (user?.ownerName || user?.shopName || 'SO')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="header no-print">
      <div className="header-left">
        <button
          type="button"
          className="menu-toggle-btn"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>
        <div className="header-shop-info">
          <div className="header-shop-name">
            <Store size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <span>{user?.shopName || 'My Retail Shop'}</span>
          </div>
          <span className="header-date">{todayFormatted}</span>
        </div>
      </div>

      <div className="header-right">
        <div className="notif-wrapper" ref={dropdownRef}>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
          >
            <Bell size={18} />
            {lowStockProducts.length > 0 && (
              <span className="notif-badge">{lowStockProducts.length}</span>
            )}
          </button>

          {notifOpen && (
            <div className="notif-dropdown">
              <div className="notif-dropdown-header">
                <span>Stock Alerts</span>
                <span className="badge badge-gray">{lowStockProducts.length}</span>
              </div>
              <div className="notif-dropdown-body">
                {lowStockProducts.length === 0 ? (
                  <div className="notif-item" style={{ color: 'var(--text-muted)' }}>
                    <CheckCircle2 size={16} style={{ color: 'var(--success)', flexShrink: 0 }} />
                    <span>No low-stock alerts right now.</span>
                  </div>
                ) : (
                  lowStockProducts.slice(0, 8).map((item) => (
                    <Link
                      key={item._id || item.id}
                      to={`/products/${item._id || item.id}`}
                      className="notif-item"
                      style={{ textDecoration: 'none' }}
                      onClick={() => setNotifOpen(false)}
                    >
                      <AlertTriangle
                        size={16}
                        style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 2 }}
                      />
                      <div>
                        <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {item.name}
                        </div>
                        <div>
                          Only{' '}
                          <strong style={{ color: 'var(--danger)' }}>
                            {item.currentStock ?? item.stock ?? 0}
                          </strong>{' '}
                          {item.unit || 'units'} left (min: {item.minStockAlert ?? item.minStock ?? 0})
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <Link to="/settings" style={{ textDecoration: 'none' }}>
          <div className="header-profile">
            <div className="avatar">{initials}</div>
            <div className="profile-meta">
              <span className="profile-name">{user?.ownerName || 'Shop Owner'}</span>
              <span className="profile-role">{user?.role || 'Owner'}</span>
            </div>
          </div>
        </Link>
      </div>
    </header>
  );
}
