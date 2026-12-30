const mongoose = require('mongoose');
const SalesBill = require('../models/SalesBill');
const Customer = require('../models/Customer');
const Product = require('../models/Product');
const StockTransaction = require('../models/StockTransaction');
const { roundMoney, toPaise, fromPaise } = require('../utils/money');

exports.getSales = async (req, res, next) => {
  try {
    const bills = await SalesBill.find({ shopId: req.user.shopId })
      .populate('customerId', 'name phone')
      .sort({ billDate: -1, createdAt: -1 });
    res.json({ success: true, message: 'Sales bills retrieved',
      data: { sales: bills.map((b) => ({ ...b.toObject(), customer: b.customerId })) } });
  } catch (error) { next(error); }
};

exports.getSale = async (req, res, next) => {
  try {
    const bill = await SalesBill.findOne({ _id: req.params.id, shopId: req.user.shopId }).populate('customerId');
    if (!bill) return res.status(404).json({ success: false, message: 'Sales bill not found' });
    res.json({ success: true, message: 'Sales bill retrieved',
      data: { sale: { ...bill.toObject(), customer: bill.customerId } } });
  } catch (error) { next(error); }
};

exports.createSale = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let savedBill;
    await session.withTransaction(async () => {
      if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
        throw Object.assign(new Error('At least one sales item is required'), { status: 400 });
      }
      let customer = null;
      if (req.body.customerId) {
        customer = await Customer.findOne({
          _id: req.body.customerId,
          shopId: req.user.shopId,
          active: true,
        }).session(session);
        if (!customer) throw Object.assign(new Error('Customer not found in this shop'), { status: 404 });
      }

      let subtotalPaise = 0;
      const billItems = [];
      for (const item of req.body.items) {
        const quantity = Number(item.quantity);
        const sellingPrice = Number(item.sellingPrice ?? item.unitPrice);
        const itemDiscount = Number(item.discount || 0);
        const gstPercent = Number(item.gstPercent || req.body.gstPercent || 0);
        if (!quantity || quantity <= 0 || !Number.isFinite(quantity)) throw Object.assign(new Error('Invalid sales quantity'), { status: 400 });
        if (!Number.isFinite(sellingPrice) || sellingPrice < 0 || itemDiscount < 0) throw Object.assign(new Error('Invalid selling price or discount'), { status: 400 });

        const product = await Product.findOne({ _id: item.productId, shopId: req.user.shopId }).session(session);
        if (!product) throw Object.assign(new Error(`Product not found: ${item.productId}`), { status: 404 });
        if (quantity > product.stock) throw Object.assign(new Error(`Insufficient stock for ${product.name}. Available: ${product.stock}`), { status: 400 });

        const lineSubtotal = toPaise(quantity * sellingPrice);
        const lineDiscount = toPaise(itemDiscount);
        const lineTotal = Math.max(0, lineSubtotal - lineDiscount);
        subtotalPaise += lineTotal;
        billItems.push({
          productId: product._id,
          productName: product.name,
          quantity,
          sellingPrice: roundMoney(sellingPrice),
          discount: roundMoney(itemDiscount),
          gstPercent,
          total: fromPaise(lineTotal),
        });

        const previousStock = product.stock;
        product.stock = previousStock - quantity;
        await product.save({ session });
      }

      const billDiscountPaise = toPaise(req.body.discount || 0);
      const taxablePaise = Math.max(0, subtotalPaise - billDiscountPaise);
      const gstAmountPaise = req.body.gstPercent === undefined
        ? billItems.reduce((sum, item) => sum + toPaise(fromPaise(taxablePaise) * item.gstPercent / 100), 0)
        : toPaise(fromPaise(taxablePaise) * Number(req.body.gstPercent) / 100);
      const grandTotalPaise = taxablePaise + gstAmountPaise;

      const requestedNumber = req.body.billNumber ? String(req.body.billNumber).trim() : '';
      const billNumber = requestedNumber || `INV-${Date.now()}`;

      const [bill] = await SalesBill.create([{
        shopId: req.user.shopId,
        billNumber,
        customerId: customer ? customer._id : null,
        customerName: customer?.name || req.body.customerName || 'Walk-in Customer',
        customerPhone: customer?.phone || req.body.customerPhone || '',
        billDate: req.body.billDate ? new Date(req.body.billDate) : new Date(),
        items: billItems,
        subtotal: fromPaise(subtotalPaise),
        discount: fromPaise(billDiscountPaise),
        gstAmount: fromPaise(gstAmountPaise),
        grandTotal: fromPaise(grandTotalPaise),
        paymentMethod: req.body.paymentMethod || 'Cash',
        notes: req.body.notes || '',
      }], { session });

      for (const item of billItems) {
        const product = await Product.findOne({ _id: item.productId, shopId: req.user.shopId }).session(session);
        await StockTransaction.create([{
          shopId: req.user.shopId,
          productId: item.productId,
          transactionType: 'SALE',
          quantity: item.quantity,
          previousStock: product.stock + item.quantity,
          newStock: product.stock,
          customerId: customer ? customer._id : null,
          salesBillId: bill._id,
          notes: req.body.notes || `Sales bill ${bill.billNumber}`,
        }], { session });
      }
      savedBill = bill;
    });
    res.status(201).json({ success: true, message: 'Sales bill created and stock deducted',
      data: { sale: savedBill } });
  } catch (error) { next(error); }
  finally { await session.endSession(); }
};
