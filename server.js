const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/skincare';
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_in_prod';
const ADMIN_SECRET = process.env.ADMIN_SECRET || '';
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('Mongo connection error:', err.message));

// After connecting, try seeding products
mongoose.connection.once('open', () => {
  seedProducts().catch(() => {});
});

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  isAdmin: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

// Initial products to seed into MongoDB (if empty)
const initialProducts = [
  { skin: 'dry', name: 'HydraCream Moisturizer', desc: 'Deep hydration for dry skin', link: 'https://example.com/hydracream', price: '$24.99', image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=60' },
  { skin: 'dry', name: 'Aloe Gentle Cleanser', desc: 'Non-stripping, soothing cleanser', link: 'https://example.com/aloe-cleanser', price: '$12.99', image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=60' },
  { skin: 'oily', name: 'Matte Control Gel', desc: 'Controls oil and minimizes shine', link: 'https://example.com/matte-gel', price: '$19.99', image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=60' },
  { skin: 'oily', name: 'Balancing Toner', desc: 'Removes excess oil and refines pores', link: 'https://example.com/balancing-toner', price: '$14.99', image: 'https://images.unsplash.com/photo-1556228720-8c8a7f4c0f75?auto=format&fit=crop&w=800&q=60' },
  { skin: 'sensitive', name: 'Calm Repair Serum', desc: 'Reduces redness and strengthens barrier', link: 'https://example.com/calm-serum', price: '$29.99', image: 'https://images.unsplash.com/photo-1549880338-65ddcdfd017b?auto=format&fit=crop&w=800&q=60' },
  { skin: 'sensitive', name: 'Fragrance-Free Moisturizer', desc: 'Gentle hydration for sensitive skin', link: 'https://example.com/ff-moist', price: '$22.50', image: 'https://images.unsplash.com/photo-1507120410856-1f35574c3b45?auto=format&fit=crop&w=800&q=60' },
  { skin: 'acne', name: 'BHA Spot Treatment', desc: 'Clears breakouts and unclogs pores', link: 'https://example.com/bha-spot', price: '$17.99', image: 'https://images.unsplash.com/photo-1580281657521-1a3c18e8b5a2?auto=format&fit=crop&w=800&q=60' },
  { skin: 'acne', name: 'Oil-Free Moisturizer', desc: 'Lightweight, non-comedogenic hydration', link: 'https://example.com/oilfree', price: '$15.99', image: 'https://images.unsplash.com/photo-1526045612212-70caf35c14df?auto=format&fit=crop&w=800&q=60' }
];

// Product schema + model
const productSchema = new mongoose.Schema({
  skin: { type: String, required: true },
  name: { type: String, required: true },
  desc: String,
  link: String,
  price: String,
  image: String,
  createdAt: { type: Date, default: Date.now }
});
const Product = mongoose.model('Product', productSchema);

// Seed initial products if collection is empty
async function seedProducts() {
  try {
    const count = await Product.countDocuments();
    if (count === 0) {
      await Product.insertMany(initialProducts);
      console.log('Seeded initial products');
    }
  } catch (err) {
    console.error('Error seeding products:', err.message);
  }
}

app.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 10);
    // Admin list from env var (comma-separated)
    const adminList = (process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const isAdmin = adminList.includes(String(email).toLowerCase());
    const user = new User({ name, email, password: hash, isAdmin });
    await user.save();
    res.json({ success: true, message: 'User created', isAdmin });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Missing fields' });
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ error: 'Invalid credentials' });
    // Sign a JWT (include isAdmin)
    const token = jwt.sign({ id: user._id, email: user.email, name: user.name, isAdmin: !!user.isAdmin }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ success: true, message: 'Logged in', token, user: { name: user.name, email: user.email, isAdmin: !!user.isAdmin } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Protect products endpoint with JWT auth and fetch from DB
app.get('/products', async (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  // Allow admin UI to fetch all products with ?skin=all
  const qSkin = (req.query.skin || '').toLowerCase();
  const skin = qSkin === 'all' ? null : qSkin;
  try {
    const filter = {};
    if (skin) filter.skin = skin;
    // optional full-text search by ?q=term
    const term = req.query.q;
    if (term) filter.$or = [ { name: new RegExp(term, 'i') }, { desc: new RegExp(term, 'i') } ];
    const items = await Product.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ skin: skin || 'all', products: items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Admin: create a new product (protected)
app.post('/api/products', async (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  try {
    // Ensure the user exists and is admin
    const user = await User.findById(payload.id);
    if (!user || !user.isAdmin) return res.status(403).json({ error: 'Admin role required' });
    const { skin, name, desc, link, price, image } = req.body;
    if (!skin || !name) return res.status(400).json({ error: 'Missing required fields' });
    const p = new Product({ skin: String(skin).toLowerCase(), name, desc, link, price, image });
    await p.save();
    res.json({ success: true, product: p });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Placeholder OAuth/demo routes
app.get('/auth/:provider', (req, res) => {
  const provider = req.params.provider;
  // In production you would initiate the OAuth flow here (redirect to provider auth URL)
  res.status(501).send(`OAuth for ${provider} is not configured on this demo server. Implement OAuth and redirect back to /auth/:provider/callback`);
});

// Note: demo sign-in endpoint removed for security. Implement real OAuth or server-side test users as needed.

// Admin promotion endpoint: protected by server ADMIN_SECRET
app.post('/admin/promote', async (req, res) => {
  try {
    const secret = req.headers['x-admin-secret'] || req.body.secret || req.query.secret;
    if (!ADMIN_SECRET || !secret || secret !== ADMIN_SECRET) return res.status(403).json({ error: 'Invalid admin secret' });
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required' });
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.isAdmin = true;
    await user.save();
    res.json({ success: true, message: 'User promoted', user: { email: user.email, isAdmin: user.isAdmin } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
