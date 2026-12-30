const Supplier = require('../models/Supplier');
const Customer = require('../models/Customer');
const PurchaseBill = require('../models/PurchaseBill');
const SalesBill = require('../models/SalesBill');
const { logDatabaseOperation } = require('../utils/devLogger');

const shopFilter = (req, id) => ({ _id: id, shopId: req.user.shopId });

exports.getSuppliers = async (req, res, next) => {
  try {
    const suppliers = await Supplier.find({ shopId: req.user.shopId, active: true }).sort({ name: 1 });
    res.json({ success: true, message: 'Suppliers retrieved', data: { suppliers } });
  } catch (error) { next(error); }
};

exports.getSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne(shopFilter(req, req.params.id));
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    res.json({ success: true, message: 'Supplier retrieved', data: { supplier } });
  } catch (error) { next(error); }
};

exports.createSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.create({
      shopId: req.user.shopId,
      name: req.body.name,
      phone: req.body.phone,
      email: req.body.email,
      address: req.body.address,
      gstin: req.body.gstin,
    });
    res.status(201).json({ success: true, message: 'Supplier created', data: { supplier } });
  } catch (error) { next(error); }
};

exports.updateSupplier = async (req, res, next) => {
  try {
    const update = {};
    ['name', 'phone', 'email', 'address', 'gstin', 'active'].forEach((field) => {
      if (req.body[field] !== undefined) update[field] = req.body[field];
    });
    const supplier = await Supplier.findOneAndUpdate(
      shopFilter(req, req.params.id),
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    res.json({ success: true, message: 'Supplier updated', data: { supplier } });
  } catch (error) { next(error); }
};

exports.deleteSupplier = async (req, res, next) => {
  try {
    const used = await PurchaseBill.exists({ shopId: req.user.shopId, supplierId: req.params.id });
    if (used) {
      await Supplier.findOneAndUpdate(shopFilter(req, req.params.id), { active: false });
      return res.json({ success: true, message: 'Supplier archived because purchase history references it', data: {} });
    }
    const supplier = await Supplier.findOneAndDelete(shopFilter(req, req.params.id));
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    res.json({ success: true, message: 'Supplier deleted', data: {} });
  } catch (error) { next(error); }
};

exports.getCustomers = async (req, res, next) => {
  try {
    const customers = await Customer.find({ shopId: req.user.shopId, active: true }).sort({ name: 1 });
    logDatabaseOperation('customers.find', req, { count: customers.length });
    res.json({ success: true, message: 'Customers retrieved', data: { customers } });
  } catch (error) {
    logDatabaseOperation('customers.find', req, { error });
    next(error);
  }
};

exports.getCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findOne(shopFilter(req, req.params.id));
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
    res.json({ success: true, message: 'Customer retrieved', data: { customer } });
  } catch (error) { next(error); }
};

exports.createCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.create({
      shopId: req.user.shopId,
      name: req.body.name,
      phone: req.body.phone,
      email: req.body.email,
      address: req.body.address,
      gstin: req.body.gstin,
    });
    logDatabaseOperation('customers.create', req, { documentId: String(customer._id) });
    res.status(201).json({ success: true, message: 'Customer created', data: { customer } });
  } catch (error) {
    logDatabaseOperation('customers.create', req, { error });
    next(error);
  }
};

exports.updateCustomer = async (req, res, next) => {
  try {
    const update = {};
    ['name', 'phone', 'email', 'address', 'gstin', 'active'].forEach((field) => {
      if (req.body[field] !== undefined) update[field] = req.body[field];
    });
    const customer = await Customer.findOneAndUpdate(
      shopFilter(req, req.params.id),
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
    res.json({ success: true, message: 'Customer updated', data: { customer } });
  } catch (error) { next(error); }
};

exports.deleteCustomer = async (req, res, next) => {
  try {
    const used = await SalesBill.exists({ shopId: req.user.shopId, customerId: req.params.id });
    if (used) {
      await Customer.findOneAndUpdate(shopFilter(req, req.params.id), { active: false });
      return res.json({ success: true, message: 'Customer archived because sales history references it', data: {} });
    }
    const customer = await Customer.findOneAndDelete(shopFilter(req, req.params.id));
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
    res.json({ success: true, message: 'Customer deleted', data: {} });
  } catch (error) { next(error); }
};
