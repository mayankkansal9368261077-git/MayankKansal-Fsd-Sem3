import { useState, useEffect, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { productsAPI } from '../services/api';
import { extractList } from '../utils/apiHelpers';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lowStockProducts, setLowStockProducts] = useState([]);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await productsAPI.getAll();
      const list = extractList(res.data, ['products']);
      const low = list.filter((p) => {
        const stock = Number(p.currentStock ?? p.stock ?? 0);
        const min = Number(p.minStockAlert ?? p.minStock ?? 0);
        return stock <= min;
      });
      setLowStockProducts(low);
    } catch {
      // Silently ignore here; individual pages surface API errors directly
      setLowStockProducts([]);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  return (
    <div className="app-shell">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="app-main">
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          lowStockProducts={lowStockProducts}
        />
        <main className="app-content">
          <Outlet context={{ refreshAlerts: loadAlerts }} />
        </main>
      </div>
    </div>
  );
}
