import { Printer, Store } from 'lucide-react';
import Modal from './Modal';
import { formatCurrency, formatDate } from '../utils/formatCurrency';
import { useAuth } from '../context/AuthContext';

export default function InvoiceModal({ isOpen, onClose, bill, type = 'sale' }) {
  const { user } = useAuth();
  if (!bill) return null;

  const isPurchase = type === 'purchase';
  const items = bill.items || [];
  const partyName = isPurchase
    ? bill.supplier?.name || bill.supplierName || 'Supplier'
    : bill.customer?.name || bill.customerName || 'Walk-in Customer';
  const partyPhone = isPurchase
    ? bill.supplier?.phone || bill.supplierPhone || ''
    : bill.customer?.phone || bill.customerPhone || '';
  const partyGstin = isPurchase
    ? bill.supplier?.gstin || ''
    : bill.customer?.gstin || '';

  const billNumber = bill.billNumber || bill.invoiceNumber || bill._id || bill.id || '—';
  const billDate = bill.billDate || bill.date || bill.createdAt;
  const subtotal =
    Number(bill.subtotal) ||
    items.reduce((sum, it) => {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unitPrice ?? it.price ?? it.purchasePrice ?? it.sellingPrice ?? 0);
      return sum + qty * price;
    }, 0);
  const discount = Number(bill.discount || 0);
  const gstPercent = Number(bill.gstPercent ?? bill.gstRate ?? 0);
  const gstAmount =
    bill.gstAmount !== undefined
      ? Number(bill.gstAmount)
      : Math.max(0, subtotal - discount) * (gstPercent / 100);
  const grandTotal =
    Number(bill.grandTotal ?? bill.totalAmount ?? bill.total) ||
    Math.max(0, subtotal - discount) + gstAmount;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPurchase ? 'Purchase Invoice' : 'Sales Tax Invoice'}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-secondary no-print" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary no-print"
            onClick={() => window.print()}
          >
            <Printer size={16} /> Print Invoice
          </button>
        </>
      }
    >
      <div className="invoice-sheet printable-invoice">
        <div className="invoice-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Store size={20} style={{ color: '#2563eb' }} />
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                {user?.shopName || 'Retail Shop'}
              </h2>
            </div>
            {user?.ownerName && (
              <p style={{ fontSize: 12.5, color: '#475569' }}>Owner: {user.ownerName}</p>
            )}
            {user?.email && (
              <p style={{ fontSize: 12.5, color: '#475569' }}>{user.email}</p>
            )}
            {user?.shopAddress && (
              <p style={{ fontSize: 12.5, color: '#475569' }}>{user.shopAddress}</p>
            )}
            {user?.shopGstin && (
              <p style={{ fontSize: 12.5, color: '#475569' }}>GSTIN: {user.shopGstin}</p>
            )}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#2563eb',
                textTransform: 'uppercase',
              }}
            >
              {isPurchase ? 'Purchase Bill' : 'Sales Invoice'}
            </div>
            <div className="mono font-bold" style={{ fontSize: 16, marginTop: 4 }}>
              #{billNumber}
            </div>
            <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>
              Date: {formatDate(billDate)}
            </div>
          </div>
        </div>

        <div className="invoice-parties">
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              {isPurchase ? 'Supplier Details' : 'Billed To'}
            </div>
            <div className="font-bold" style={{ fontSize: 15, marginTop: 3 }}>
              {partyName}
            </div>
            {partyPhone && <div style={{ fontSize: 12.5, color: '#475569' }}>Phone: {partyPhone}</div>}
            {partyGstin && <div style={{ fontSize: 12.5, color: '#475569' }}>GSTIN: {partyGstin}</div>}
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Transaction Summary
            </div>
            <div style={{ fontSize: 13, marginTop: 3 }}>
              Items: <strong>{items.length}</strong>
            </div>
            <div style={{ fontSize: 13 }}>
              Payment Status: <strong style={{ color: '#059669' }}>{bill.status || 'Recorded'}</strong>
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Discount</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const qty = Number(item.quantity || 0);
                const rate = Number(
                  item.unitPrice ?? item.price ?? item.purchasePrice ?? item.sellingPrice ?? 0
                );
                const itemDisc = Number(item.discount || 0);
                const lineTotal =
                  item.total !== undefined
                    ? Number(item.total)
                    : Math.max(0, qty * rate - itemDisc);
                return (
                  <tr key={idx}>
                    <td>{idx + 1}</td>
                    <td className="font-semibold">
                      {item.productName || item.product?.name || item.name || 'Product'}
                    </td>
                    <td className="text-right">{qty}</td>
                    <td className="text-right">{formatCurrency(rate)}</td>
                    <td className="text-right">{formatCurrency(itemDisc)}</td>
                    <td className="text-right font-semibold">{formatCurrency(lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="invoice-totals">
          <div className="bill-summary">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="summary-row">
                <span>Discount</span>
                <span>- {formatCurrency(discount)}</span>
              </div>
            )}
            {gstPercent > 0 && (
              <div className="summary-row">
                <span>GST ({gstPercent}%)</span>
                <span>{formatCurrency(gstAmount)}</span>
              </div>
            )}
            <div className="summary-row total">
              <span>Grand Total</span>
              <span>{formatCurrency(grandTotal)}</span>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 28,
            paddingTop: 14,
            borderTop: '1px dashed #cbd5e1',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11.5,
            color: '#64748b',
          }}
        >
          <span>Generated by StockFlow Multi-Shop Inventory Manager</span>
          <span>Thank you for your business!</span>
        </div>
      </div>
    </Modal>
  );
}
