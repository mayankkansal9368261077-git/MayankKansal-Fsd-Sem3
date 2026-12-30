import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Edit2,
  Trash2,
  Eye,
  AlertTriangle,
  Info,
  RefreshCw,
} from 'lucide-react';
import Modal, { ConfirmModal } from '../components/Modal';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import DataTable from '../components/DataTable';
import { Loading, ErrorState, EmptyState } from '../components/Loading';
import { productsAPI } from '../services/api';
import { extractList, getEntityId, getApiErrorMessage } from '../utils/apiHelpers';
import { formatCurrency } from '../utils/formatCurrency';
import {
  convertGoogleDriveLink,
  extractGoogleDriveFileId,
  isValidImageUrl,
} from '../utils/imageHelper';
import { useToast } from '../context/ToastContext';

const INITIAL_FORM = {
  name: '',
  sku: '',
  category: '',
  sellingPrice: '',
  purchasePrice: '',
  currentStock: '0',
  minStockAlert: '5',
  unit: 'pcs',
  imageUrl: '',
};

export default function Products() {
  const navigate = useNavigate();
  const toast = useToast();
  const outletContext = useOutletContext();
  const refreshAlerts = outletContext?.refreshAlerts;
  const [searchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(searchParams.get('filter') === 'low');
  const [viewMode, setViewMode] = useState('grid');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await productsAPI.getAll();
      if (res.data?.success === false) {
        throw new Error(res.data.message || 'The backend rejected the product request.');
      }
      if (res.data?.success !== true ||
          !res.data.data ||
          !Array.isArray(res.data.data.products)) {
        throw new Error('The server returned an unexpected product response.');
      }
      const productList = extractList(res.data, ['products']);
      if (res.data && Array.isArray(res.data.data?.products)) {
        setProducts(res.data.data.products);
      } else {
        setProducts(productList);
      }
      refreshAlerts?.();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load products.'));
    } finally {
      setLoading(false);
    }
  }, [refreshAlerts]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const set = new Set();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesQuery =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q);
      const matchesCat =
        categoryFilter === 'ALL' || (p.category || 'Uncategorized') === categoryFilter;
      const stock = Number(p.currentStock ?? p.stock ?? 0);
      const min = Number(p.minStockAlert ?? p.minStock ?? 0);
      const matchesLow = !lowStockOnly || stock <= min;
      return matchesQuery && matchesCat && matchesLow;
    });
  }, [products, search, categoryFilter, lowStockOnly]);

  const convertedPreviewUrl = useMemo(
    () => convertGoogleDriveLink(form.imageUrl),
    [form.imageUrl]
  );
  const detectedDriveId = useMemo(
    () => extractGoogleDriveFileId(form.imageUrl),
    [form.imageUrl]
  );

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(INITIAL_FORM);
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name || '',
      sku: product.sku || '',
      category: product.category || '',
      sellingPrice: product.sellingPrice ?? '',
      purchasePrice: product.purchasePrice ?? '',
      currentStock: product.currentStock ?? product.stock ?? '0',
      minStockAlert: product.minStockAlert ?? product.minStock ?? '5',
      unit: product.unit || 'pcs',
      imageUrl: product.imageUrl || product.image || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const validateForm = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Product name is required';
    if (!form.sku.trim()) errs.sku = 'SKU is required';
    if (!form.category.trim()) errs.category = 'Category is required';
    if (form.sellingPrice === '' || Number(form.sellingPrice) < 0) {
      errs.sellingPrice = 'Enter a valid selling price';
    }
    if (form.purchasePrice === '' || Number(form.purchasePrice) < 0) {
      errs.purchasePrice = 'Enter a valid purchase price';
    }
    if (form.currentStock === '' || Number(form.currentStock) < 0) {
      errs.currentStock = 'Stock cannot be negative';
    }
    if (form.minStockAlert === '' || Number(form.minStockAlert) < 0) {
      errs.minStockAlert = 'Minimum alert must be 0 or higher';
    }
    if (!form.unit.trim()) errs.unit = 'Unit is required (e.g., pcs, kg, box)';
    if (!isValidImageUrl(form.imageUrl)) {
      errs.imageUrl = 'Enter a valid http(s) URL or Google Drive share link';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category.trim(),
      sellingPrice: Number(form.sellingPrice),
      purchasePrice: Number(form.purchasePrice),
      currentStock: Number(form.currentStock),
      minStockAlert: Number(form.minStockAlert),
      unit: form.unit.trim(),
      imageUrl: convertGoogleDriveLink(form.imageUrl),
    };

    setSaving(true);
    try {
      if (editingProduct) {
        await productsAPI.update(getEntityId(editingProduct), payload);
        toast.success('Product updated successfully.');
      } else {
        await productsAPI.create(payload);
        toast.success('Product added successfully.');
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save product.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productsAPI.remove(getEntityId(deleteTarget));
      toast.success(`"${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete product.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'product',
      label: 'Product',
      render: (p) => (
        <div
          className="table-product-cell"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate(`/products/${getEntityId(p)}`)}
        >
          <ProductImage
            src={p.imageUrl || p.image}
            alt={p.name}
            className="table-thumb"
          />
          <div>
            <div className="font-semibold">{p.name}</div>
            <div className="mono text-muted" style={{ fontSize: 11.5 }}>
              {p.sku || '—'}
            </div>
          </div>
        </div>
      ),
    },
    { key: 'category', label: 'Category', render: (p) => p.category || '—' },
    {
      key: 'purchasePrice',
      label: 'Purchase',
      align: 'right',
      render: (p) => formatCurrency(p.purchasePrice),
    },
    {
      key: 'sellingPrice',
      label: 'Selling',
      align: 'right',
      render: (p) => <span className="font-semibold">{formatCurrency(p.sellingPrice)}</span>,
    },
    {
      key: 'stock',
      label: 'Stock',
      align: 'center',
      render: (p) => {
        const stock = Number(p.currentStock ?? p.stock ?? 0);
        const min = Number(p.minStockAlert ?? p.minStock ?? 0);
        const cls = stock <= 0 ? 'badge-red' : stock <= min ? 'badge-amber' : 'badge-green';
        return (
          <span className={`badge ${cls}`}>
            {stock <= min && <AlertTriangle size={11} />}
            {stock} {p.unit || 'pcs'}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (p) => (
        <div style={{ display: 'inline-flex', gap: 4 }}>
          <button
            type="button"
            className="btn-icon"
            title="View details & history"
            onClick={() => navigate(`/products/${getEntityId(p)}`)}
          >
            <Eye size={16} />
          </button>
          <button
            type="button"
            className="btn-icon"
            title="Edit product"
            onClick={() => openEditModal(p)}
          >
            <Edit2 size={16} />
          </button>
          <button
            type="button"
            className="btn-icon btn-icon-danger"
            title="Delete product"
            onClick={() => setDeleteTarget(p)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Products</h1>
          <p className="page-subtitle">
            Manage your shop&apos;s catalog, prices, low-stock thresholds, and Google Drive images.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={loadProducts}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <Plus size={16} /> Add Product
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body" style={{ padding: 14 }}>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <div className="toolbar-group">
              <div className="search-box">
                <Search size={16} className="search-box-icon" />
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by product name or SKU..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="form-control"
                style={{ width: 'auto', minWidth: 165 }}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <label className="checkbox-row" style={{ padding: '0 6px' }}>
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                />
                <span>Low stock only</span>
              </label>
            </div>

            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${viewMode === 'grid' ? 'active' : ''}`}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid size={15} /> Grid
              </button>
              <button
                type="button"
                className={`tab-btn ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
              >
                <List size={15} /> Table
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <Loading label="Loading products..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={loadProducts} />
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="card">
          <EmptyState
            title={products.length === 0 ? 'No products in this shop yet' : 'No matching products'}
            description={
              products.length === 0
                ? 'Click "Add Product" to start building your inventory catalog.'
                : 'Try adjusting your search query or category filter.'
            }
            action={
              products.length === 0 && (
                <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
                  <Plus size={14} /> Add First Product
                </button>
              )
            }
          />
        </div>
      ) : viewMode === 'grid' ? (
        <div className="product-grid">
          {filteredProducts.map((product) => (
            <ProductCard
              key={getEntityId(product)}
              product={product}
              onView={(id) => navigate(`/products/${id}`)}
              onEdit={openEditModal}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      ) : (
        <div className="card">
          <DataTable columns={columns} data={filteredProducts} />
        </div>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        size="lg"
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
              form="product-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : editingProduct
                ? 'Update Product'
                : 'Save Product'}
            </button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSave} noValidate>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">
                Product Name <span className="required">*</span>
              </label>
              <input
                type="text"
                className={`form-control ${formErrors.name ? 'is-invalid' : ''}`}
                placeholder="e.g., Wireless Mouse M235"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              {formErrors.name && <span className="form-error">{formErrors.name}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">
                SKU <span className="required">*</span>
              </label>
              <input
                type="text"
                className={`form-control mono ${formErrors.sku ? 'is-invalid' : ''}`}
                placeholder="e.g., ELEC-MSE-001"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
              {formErrors.sku && <span className="form-error">{formErrors.sku}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">
                Category <span className="required">*</span>
              </label>
              <input
                type="text"
                list="product-categories"
                className={`form-control ${formErrors.category ? 'is-invalid' : ''}`}
                placeholder="e.g., Electronics, Grocery, Apparel"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
              <datalist id="product-categories">
                {categories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {formErrors.category && <span className="form-error">{formErrors.category}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">
                Unit <span className="required">*</span>
              </label>
              <input
                type="text"
                list="product-units"
                className={`form-control ${formErrors.unit ? 'is-invalid' : ''}`}
                placeholder="pcs, kg, box, litre..."
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
              <datalist id="product-units">
                <option value="pcs" />
                <option value="kg" />
                <option value="g" />
                <option value="litre" />
                <option value="box" />
                <option value="pack" />
                <option value="dozen" />
              </datalist>
              {formErrors.unit && <span className="form-error">{formErrors.unit}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">
                Purchase Price <span className="required">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={`form-control ${formErrors.purchasePrice ? 'is-invalid' : ''}`}
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
              />
              {formErrors.purchasePrice && (
                <span className="form-error">{formErrors.purchasePrice}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Selling Price <span className="required">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                className={`form-control ${formErrors.sellingPrice ? 'is-invalid' : ''}`}
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
              />
              {formErrors.sellingPrice && (
                <span className="form-error">{formErrors.sellingPrice}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Current Stock <span className="required">*</span>
              </label>
              <input
                type="number"
                min="0"
                className={`form-control ${formErrors.currentStock ? 'is-invalid' : ''}`}
                value={form.currentStock}
                onChange={(e) => setForm({ ...form, currentStock: e.target.value })}
              />
              {formErrors.currentStock && (
                <span className="form-error">{formErrors.currentStock}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">
                Minimum Stock Alert <span className="required">*</span>
              </label>
              <input
                type="number"
                min="0"
                className={`form-control ${formErrors.minStockAlert ? 'is-invalid' : ''}`}
                value={form.minStockAlert}
                onChange={(e) => setForm({ ...form, minStockAlert: e.target.value })}
              />
              {formErrors.minStockAlert && (
                <span className="form-error">{formErrors.minStockAlert}</span>
              )}
            </div>

            <div className="form-group form-group-full">
              <label className="form-label">Google Drive Image Link</label>
              <input
                type="url"
                className={`form-control ${formErrors.imageUrl ? 'is-invalid' : ''}`}
                placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              />
              {formErrors.imageUrl && (
                <span className="form-error">{formErrors.imageUrl}</span>
              )}
              <div
                className="form-hint"
                style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}
              >
                <Info size={13} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <span>
                  Set Google Drive sharing permission to{' '}
                  <strong>Anyone with the link – Viewer</strong>.
                </span>
              </div>
            </div>

            <div className="form-group form-group-full">
              <div className="image-preview-box">
                <ProductImage
                  src={form.imageUrl}
                  alt={form.name || 'Preview'}
                  className="image-preview-thumb"
                />
                <div className="image-preview-meta">
                  <strong>Live Image Preview</strong>
                  {detectedDriveId ? (
                    <>
                      <span className="badge badge-green" style={{ alignSelf: 'flex-start' }}>
                        Google Drive link detected &amp; converted
                      </span>
                      <span className="image-preview-url">{convertedPreviewUrl}</span>
                    </>
                  ) : form.imageUrl.trim() ? (
                    <span className="image-preview-url">{convertedPreviewUrl}</span>
                  ) : (
                    <span className="text-muted">
                      No image URL entered — default placeholder will be shown.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name || ''}"? This action cannot be undone.`}
      />
    </div>
  );
}
