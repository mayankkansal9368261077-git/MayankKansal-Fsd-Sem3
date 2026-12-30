import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  History,
  RefreshCw,
} from 'lucide-react';
import Modal, { ConfirmModal } from '../components/Modal';
import DataTable from '../components/DataTable';
import { Loading, ErrorState } from '../components/Loading';
import { suppliersAPI, purchasesAPI } from '../services/api';
import {
  extractList,
  getEntityId,
  getApiErrorMessage,
} from '../utils/apiHelpers';
import { formatCurrency, formatDate } from '../utils/formatCurrency';
import { useToast } from '../context/ToastContext';

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  gstin: '',
};

export default function Suppliers() {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [historySupplier, setHistorySupplier] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [supRes, purRes] = await Promise.all([
        suppliersAPI.getAll(),
        purchasesAPI.getAll().catch(() => ({ data: [] })),
      ]);
      setSuppliers(extractList(supRes.data, ['suppliers']));
      setPurchases(extractList(purRes.data, ['purchases', 'bills']));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load suppliers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Map supplierId -> { count, total, bills }
  const supplierStats = useMemo(() => {
    const map = new Map();
    purchases.forEach((bill) => {
      const supId =
        typeof bill.supplier === 'object'
          ? getEntityId(bill.supplier)
          : bill.supplierId || bill.supplier || '';
      if (!supId) return;
      const prev = map.get(supId) || { count: 0, total: 0, bills: [] };
      prev.count += 1;
      prev.total += Number(bill.grandTotal ?? bill.totalAmount ?? bill.total ?? 0);
      prev.bills.push(bill);
      map.set(supId, prev);
    });
    return map;
  }, [purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.gstin || '').toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEdit = (supplier) => {
    setEditing(supplier);
    setForm({
      name: supplier.name || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      gstin: supplier.gstin || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Supplier name is required';
    if (!form.phone.trim()) errs.phone = 'Phone number is required';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        gstin: form.gstin.trim(),
      };
      if (editing) {
        await suppliersAPI.update(getEntityId(editing), payload);
        toast.success('Supplier updated.');
      } else {
        await suppliersAPI.create(payload);
        toast.success('Supplier added.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save supplier.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await suppliersAPI.remove(getEntityId(deleteTarget));
      toast.success(`Supplier "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete supplier.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Supplier',
      render: (s) => (
        <div>
          <div className="font-semibold">{s.name}</div>
          {s.address && (
            <div className="text-muted" style={{ fontSize: 12 }}>
              {s.address}
            </div>
          )}
        </div>
      ),
    },
    { key: 'phone', label: 'Phone', render: (s) => s.phone || '—' },
    { key: 'email', label: 'Email', render: (s) => s.email || '—' },
    {
      key: 'gstin',
      label: 'GSTIN',
      render: (s) => <span className="mono">{s.gstin || '—'}</span>,
    },
    {
      key: 'totalPurchase',
      label: 'Total Purchase Amount',
      align: 'right',
      render: (s) => {
        const stat = supplierStats.get(getEntityId(s));
        const total = s.totalPurchaseAmount ?? stat?.total ?? 0;
        return (
          <div>
            <div className="font-bold">{formatCurrency(total)}</div>
            <div className="text-muted" style={{ fontSize: 11.5 }}>
              {stat?.count ?? 0} bill(s)
            </div>
          </div>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (s) => (
        <div style={{ display: 'inline-flex', gap: 4 }}>
          <button
            type="button"
            className="btn-icon"
            title="View purchase history"
            onClick={() => setHistorySupplier(s)}
          >
            <History size={16} />
          </button>
          <button
            type="button"
            className="btn-icon"
            title="Edit supplier"
            onClick={() => openEdit(s)}
          >
            <Edit2 size={16} />
          </button>
          <button
            type="button"
            className="btn-icon btn-icon-danger"
            title="Delete supplier"
            onClick={() => setDeleteTarget(s)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ];

  const selectedHistoryBills = historySupplier
    ? supplierStats.get(getEntityId(historySupplier))?.bills || []
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Suppliers</h1>
          <p className="page-subtitle">
            Manage vendor contacts, GSTIN details, and review supplier purchase history.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Supplier
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="search-box">
            <Search size={16} className="search-box-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Search suppliers by name, phone, email, or GSTIN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="badge badge-gray">{filtered.length} suppliers</span>
        </div>

        {loading ? (
          <Loading label="Loading suppliers..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            emptyTitle="No suppliers found"
            emptyDescription="Add your first supplier to start recording purchase bills."
          />
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="supplier-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : editing ? 'Update Supplier' : 'Save Supplier'}
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSave} noValidate>
          <div className="form-grid">
            <div className="form-group form-group-full">
              <label className="form-label">
                Supplier Name <span className="required">*</span>
              </label>
              <input
                type="text"
                className={`form-control ${formErrors.name ? 'is-invalid' : ''}`}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              {formErrors.name && <span className="form-error">{formErrors.name}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">
                Phone <span className="required">*</span>
              </label>
              <input
                type="tel"
                className={`form-control ${formErrors.phone ? 'is-invalid' : ''}`}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              {formErrors.phone && <span className="form-error">{formErrors.phone}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className={`form-control ${formErrors.email ? 'is-invalid' : ''}`}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              {formErrors.email && <span className="form-error">{formErrors.email}</span>}
            </div>
            <div className="form-group form-group-full">
              <label className="form-label">Address</label>
              <textarea
                className="form-control"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="form-group form-group-full">
              <label className="form-label">GSTIN (optional)</label>
              <input
                type="text"
                className="form-control mono"
                placeholder="e.g., 27ABCDE1234F1Z5"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Purchase History Modal */}
      <Modal
        isOpen={Boolean(historySupplier)}
        onClose={() => setHistorySupplier(null)}
        title={`Purchase History — ${historySupplier?.name || ''}`}
        size="lg"
      >
        <div className="meta-tile" style={{ marginBottom: 16 }}>
          <div className="meta-tile-label">Total Purchase Amount</div>
          <div className="meta-tile-value" style={{ color: 'var(--primary)' }}>
            {formatCurrency(
              historySupplier
                ? historySupplier.totalPurchaseAmount ??
                    supplierStats.get(getEntityId(historySupplier))?.total ??
                    0
                : 0
            )}
          </div>
        </div>
        <DataTable
          columns={[
            {
              key: 'billNumber',
              label: 'Bill #',
              render: (b) => <span className="mono font-semibold">{b.billNumber || b._id}</span>,
            },
            { key: 'date', label: 'Date', render: (b) => formatDate(b.billDate || b.date || b.createdAt) },
            {
              key: 'items',
              label: 'Items',
              align: 'center',
              render: (b) => (b.items || []).length,
            },
            {
              key: 'grandTotal',
              label: 'Grand Total',
              align: 'right',
              render: (b) => (
                <span className="font-bold">
                  {formatCurrency(b.grandTotal ?? b.totalAmount ?? b.total)}
                </span>
              ),
            },
          ]}
          data={selectedHistoryBills}
          emptyTitle="No purchase bills yet"
          emptyDescription="Purchase bills linked to this supplier will appear here."
        />
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Are you sure you want to delete supplier "${deleteTarget?.name || ''}"?`}
      />
    </div>
  );
}
