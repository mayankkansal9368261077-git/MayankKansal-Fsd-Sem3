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
import { customersAPI, salesAPI } from '../services/api';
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

export default function Customers() {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [salesError, setSalesError] = useState('');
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

  const [historyCustomer, setHistoryCustomer] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    setSalesError('');
    try {
      const [customerResult, salesResult] = await Promise.allSettled([
        customersAPI.getAll(),
        salesAPI.getAll(),
      ]);

      if (customerResult.status === 'rejected') throw customerResult.reason;
      const customerData = customerResult.value.data;
      if (customerData?.success !== true || !Array.isArray(customerData.data?.customers)) {
        throw new Error('The server returned an unexpected customers response.');
      }
      setCustomers(extractList(customerData, ['customers']));

      if (
        salesResult.status === 'fulfilled' &&
        salesResult.value.data?.success === true &&
        Array.isArray(salesResult.value.data.data?.sales)
      ) {
        setSales(extractList(salesResult.value.data, ['sales', 'bills']));
      } else {
        setSales([]);
        const salesLoadError = salesResult.status === 'rejected'
          ? salesResult.reason
          : new Error('The server returned an unexpected sales response.');
        setSalesError(getApiErrorMessage(salesLoadError, 'Failed to load sales history.'));
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load customers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Map customerId -> { count, total, bills }
  const customerStats = useMemo(() => {
    const map = new Map();
    sales.forEach((bill) => {
      const custId =
        typeof bill.customer === 'object'
          ? getEntityId(bill.customer)
          : bill.customerId || bill.customer || '';
      if (!custId) return;
      const prev = map.get(custId) || { count: 0, total: 0, bills: [] };
      prev.count += 1;
      prev.total += Number(bill.grandTotal ?? bill.totalAmount ?? bill.total ?? 0);
      prev.bills.push(bill);
      map.set(custId, prev);
    });
    return map;
  }, [sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.gstin || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEdit = (customer) => {
    setEditing(customer);
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      gstin: customer.gstin || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Customer name is required';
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
        await customersAPI.update(getEntityId(editing), payload);
        toast.success('Customer updated.');
      } else {
        await customersAPI.create(payload);
        toast.success('Customer added.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save customer.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await customersAPI.remove(getEntityId(deleteTarget));
      toast.success(`Customer "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete customer.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Customer',
      render: (c) => (
        <div>
          <div className="font-semibold">{c.name}</div>
          {c.address && (
            <div className="text-muted" style={{ fontSize: 12 }}>
              {c.address}
            </div>
          )}
        </div>
      ),
    },
    { key: 'phone', label: 'Phone', render: (c) => c.phone || '—' },
    { key: 'email', label: 'Email', render: (c) => c.email || '—' },
    {
      key: 'gstin',
      label: 'GSTIN',
      render: (c) => <span className="mono">{c.gstin || '—'}</span>,
    },
    {
      key: 'totalSales',
      label: 'Total Sales Amount',
      align: 'right',
      render: (c) => {
        const stat = customerStats.get(getEntityId(c));
        const total = c.totalSalesAmount ?? stat?.total ?? 0;
        return (
          <div>
            <div className="font-bold">{formatCurrency(total)}</div>
            <div className="text-muted" style={{ fontSize: 11.5 }}>
              {stat?.count ?? 0} invoice(s)
            </div>
          </div>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (c) => (
        <div style={{ display: 'inline-flex', gap: 4 }}>
          <button
            type="button"
            className="btn-icon"
            title="View purchase history"
            onClick={() => setHistoryCustomer(c)}
          >
            <History size={16} />
          </button>
          <button
            type="button"
            className="btn-icon"
            title="Edit customer"
            onClick={() => openEdit(c)}
          >
            <Edit2 size={16} />
          </button>
          <button
            type="button"
            className="btn-icon btn-icon-danger"
            title="Delete customer"
            onClick={() => setDeleteTarget(c)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ];

  const selectedHistoryBills = historyCustomer
    ? customerStats.get(getEntityId(historyCustomer))?.bills || []
    : [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-subtitle">
            Manage customer profiles, contact info, and total sales history.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> Add Customer
          </button>
        </div>
      </div>

      {salesError && (
        <div className="alert alert-warning" role="status">
          Sales history is unavailable: {salesError}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div className="search-box">
            <Search size={16} className="search-box-icon" />
            <input
              type="text"
              className="form-control"
              placeholder="Search customers by name, phone, email, or GSTIN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="badge badge-gray">{filtered.length} customers</span>
        </div>

        {loading ? (
          <Loading label="Loading customers..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadData} />
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            emptyTitle="No customers found"
            emptyDescription="Add customers here or select walk-in customers during POS billing."
          />
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Customer' : 'Add Customer'}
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
              form="customer-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Saving...' : editing ? 'Update Customer' : 'Save Customer'}
            </button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSave} noValidate>
          <div className="form-grid">
            <div className="form-group form-group-full">
              <label className="form-label">
                Customer Name <span className="required">*</span>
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

      {/* Customer Purchase History Modal */}
      <Modal
        isOpen={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={`Purchase History — ${historyCustomer?.name || ''}`}
        size="lg"
      >
        <div className="meta-tile" style={{ marginBottom: 16 }}>
          <div className="meta-tile-label">Total Sales Amount</div>
          <div className="meta-tile-value" style={{ color: 'var(--success)' }}>
            {formatCurrency(
              historyCustomer
                ? historyCustomer.totalSalesAmount ??
                    customerStats.get(getEntityId(historyCustomer))?.total ??
                    0
                : 0
            )}
          </div>
        </div>
        <DataTable
          columns={[
            {
              key: 'billNumber',
              label: 'Invoice #',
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
          emptyTitle="No sales invoices yet"
          emptyDescription="Sales bills associated with this customer will appear here."
        />
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Customer"
        message={`Are you sure you want to delete customer "${deleteTarget?.name || ''}"?`}
      />
    </div>
  );
}
