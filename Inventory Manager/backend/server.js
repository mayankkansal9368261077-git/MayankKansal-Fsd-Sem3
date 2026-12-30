require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { isDevelopment, redactRequestBody } = require('./utils/devLogger');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    const configured = (process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const allowed = [
      ...configured,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ];
    if (!origin || allowed.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize());
app.use('/api', (req, res, next) => {
  if (isDevelopment) {
    const startedAt = Date.now();
    const path = `${req.baseUrl}${req.path}`;
    console.info('[api] incoming request', {
      method: req.method,
      path,
      body: redactRequestBody(req.body),
    });
    res.on('finish', () => {
      console.info('[api] request completed', {
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      });
    });
  }
  next();
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Backend is running', data: { status: 'ok' } });
});
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/suppliers', require('./routes/supplierRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/stock', require('./routes/stockRoutes'));
app.use('/api/purchases', require('./routes/purchaseRoutes'));
app.use('/api/sales', require('./routes/salesRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));

app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(port, () => console.log(`StockFlow backend listening on port ${port}`));
  })
  .catch((error) => {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  });

module.exports = app;
