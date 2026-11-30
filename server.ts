import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase } from './server/db.ts';
import {
  attachOptionalUser,
  AuthedRequest,
  clearSessionCookie,
  createSession,
  csrfProtect,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireSeller,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  setSessionCookie,
  slugifyShopName,
  verifyPassword,
} from './server/auth.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '6mb' }));

const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve uploaded images safely with path confinement
app.get('/uploads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
    res.status(400).send('Invalid file name');
    return;
  }
  const resolved = path.resolve(uploadsDir, filename);
  if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).send('Not found');
    return;
  }
  res.sendFile(resolved);
});

// SEO: robots.txt & dynamic sitemap.xml
app.get('/robots.txt', (req, res) => {
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /seller\nDisallow: /admin\nDisallow: /customer\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const shops = db
    .prepare("SELECT slug, created_at FROM shops WHERE approval_status = 'approved'")
    .all() as { slug: string; created_at: string }[];

  const staticPaths = ['/', '/explore', '/pricing', '/about', '/track', '/login', '/register'];
  const urls = [
    ...staticPaths.map(
      (p) => `<url><loc>${baseUrl}${p}</loc><changefreq>daily</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`
    ),
    ...shops.map(
      (s) =>
        `<url><loc>${baseUrl}/shop/${encodeURIComponent(s.slug)}</loc><lastmod>${s.created_at.slice(0, 10)}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`
    ),
  ];

  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
  );
});

// Apply CSRF protection to all mutating /api routes
app.use('/api', csrfProtect);
app.use('/api', attachOptionalUser);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'Digital Dukaan Nepal' });
});

// ==================== SAFE IMAGE UPLOAD ====================
app.post('/api/uploads/image', requireAuth, (req: AuthedRequest, res) => {
  const { dataUrl } = req.body as { dataUrl?: string };
  if (typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Image data is required.' });
    return;
  }
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported.' });
    return;
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 3 * 1024 * 1024) {
    res.status(400).json({ error: 'Image file must be under 3 MB.' });
    return;
  }
  const filename = `${crypto.randomUUID()}.${ext}`;
  const targetPath = path.resolve(uploadsDir, filename);
  if (!targetPath.startsWith(uploadsDir + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(targetPath, buffer);
  res.json({ url: `/uploads/${filename}` });
});

// ==================== AUTH ROUTES ====================
app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }
  let shop = null;
  let seller = null;
  if (req.user.role === 'seller' && req.user.seller_id) {
    seller = db.prepare('SELECT * FROM sellers WHERE id = ?').get(req.user.seller_id);
    shop = db.prepare('SELECT * FROM shops WHERE seller_id = ?').get(req.user.seller_id);
  }
  res.json({ user: req.user, seller, shop });
});

app.post('/api/auth/register-seller', (req, res) => {
  const {
    fullName,
    shopName,
    email,
    phone,
    password,
    province,
    district,
    municipality,
    businessCategory,
  } = req.body as Record<string, string>;

  if (
    !fullName?.trim() ||
    !shopName?.trim() ||
    !email?.trim() ||
    !phone?.trim() ||
    !password ||
    password.length < 6 ||
    !province?.trim() ||
    !district?.trim() ||
    !municipality?.trim() ||
    !businessCategory?.trim()
  ) {
    res.status(400).json({ error: 'Please complete all required seller fields (password min 6 chars).' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const slug = slugifyShopName(shopName);

  const tx = db.transaction(() => {
    const userRes = db
      .prepare('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
      .run(fullName.trim(), normalizedEmail, phone.trim(), passwordHash, 'seller');
    const userId = Number(userRes.lastInsertRowid);

    const sellerRes = db
      .prepare(
        `INSERT INTO sellers (user_id, province, district, municipality, business_category, verification_status, subscription_plan, subscription_expires_at)
         VALUES (?, ?, ?, ?, ?, 'pending', 'free', datetime('now', '+365 days'))`
      )
      .run(userId, province.trim(), district.trim(), municipality.trim(), businessCategory.trim());
    const sellerId = Number(sellerRes.lastInsertRowid);

    const shopRes = db
      .prepare(
        `INSERT INTO shops (
          seller_id, slug, name, tagline, description, phone, email, address, province, district, municipality, approval_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        sellerId,
        slug,
        shopName.trim(),
        `Quality ${businessCategory.trim()} in ${municipality.trim()}`,
        `Welcome to ${shopName.trim()}! Shop directly from our store in ${municipality.trim()}, ${district.trim()}.`,
        phone.trim(),
        normalizedEmail,
        `${municipality.trim()}, ${district.trim()}`,
        province.trim(),
        district.trim(),
        municipality.trim()
      );
    const shopId = Number(shopRes.lastInsertRowid);

    db.prepare(
      `INSERT INTO subscriptions (seller_id, plan, amount_npr, billing_cycle, gateway, payment_status, expires_at)
       VALUES (?, 'free', 0, 'monthly', 'cod', 'verified', datetime('now', '+365 days'))`
    ).run(sellerId);

    db.prepare(
      `INSERT INTO notifications (user_id, type, title, body, link)
       VALUES (?, 'welcome', ?, ?, '/seller/shop')`
    ).run(
      userId,
      'Your shop is live!',
      `Congratulations! "${shopName.trim()}" is live at /shop/${slug}. Add your first products and customize your storefront.`
    );

    return { userId, sellerId, shopId };
  });

  const { userId, sellerId, shopId } = tx();
  const { rawToken } = createSession(userId);
  setSessionCookie(res, rawToken);

  const user = db
    .prepare('SELECT id, full_name, email, phone, role, status, preferred_lang FROM users WHERE id = ?')
    .get(userId) as Record<string, unknown>;
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId);
  const seller = db.prepare('SELECT * FROM sellers WHERE id = ?').get(sellerId);

  res.status(201).json({
    token: rawToken,
    user: { ...user, seller_id: sellerId, shop_id: shopId, shop_slug: slug },
    seller,
    shop,
  });
});

app.post('/api/auth/register-customer', (req, res) => {
  const { fullName, email, phone, password } = req.body as Record<string, string>;
  if (!fullName?.trim() || !email?.trim() || !phone?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'Please provide name, email, phone, and a password (min 6 chars).' });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const passwordHash = hashPassword(password);
  const uRes = db
    .prepare('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
    .run(fullName.trim(), normalizedEmail, phone.trim(), passwordHash, 'customer');
  const userId = Number(uRes.lastInsertRowid);
  const { rawToken } = createSession(userId);
  setSessionCookie(res, rawToken);
  const user = db
    .prepare('SELECT id, full_name, email, phone, role, status, preferred_lang FROM users WHERE id = ?')
    .get(userId);
  res.status(201).json({ token: rawToken, user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(normalizedEmail) as (Record<string, unknown> & { id: number; password_hash: string; status: string; role: string }) | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (row.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    return;
  }

  const { rawToken } = createSession(row.id);
  setSessionCookie(res, rawToken);

  let seller = null;
  let shop = null;
  if (row.role === 'seller') {
    seller = db.prepare('SELECT * FROM sellers WHERE user_id = ?').get(row.id) as { id: number } | undefined;
    if (seller) {
      shop = db.prepare('SELECT * FROM shops WHERE seller_id = ?').get(seller.id) as { id: number; slug: string } | undefined;
    }
  }

  res.json({
    token: rawToken,
    user: {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      status: row.status,
      preferred_lang: row.preferred_lang,
      seller_id: seller?.id,
      shop_id: shop?.id,
      shop_slug: shop?.slug,
    },
    seller,
    shop,
  });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const { fullName, phone, preferredLang } = req.body as {
    fullName?: string;
    phone?: string;
    preferredLang?: 'en' | 'ne';
  };
  const updates: string[] = [];
  const params: unknown[] = [];
  if (fullName?.trim()) {
    updates.push('full_name = ?');
    params.push(fullName.trim());
  }
  if (phone?.trim()) {
    updates.push('phone = ?');
    params.push(phone.trim());
  }
  if (preferredLang === 'en' || preferredLang === 'ne') {
    updates.push('preferred_lang = ?');
    params.push(preferredLang);
  }
  if (updates.length > 0) {
    params.push(req.user!.id);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  }
  const user = db
    .prepare('SELECT id, full_name, email, phone, role, status, preferred_lang FROM users WHERE id = ?')
    .get(req.user!.id);
  res.json({ user });
});

// ==================== ADMIN BOOTSTRAP & LOGIN ====================
app.get('/api/admin/status', (_req, res) => {
  const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  res.json({ hasAdmin: adminCount > 0, envConfigured });
});

app.post('/api/admin/claim', (req, res) => {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    res.status(403).json({ error: 'Admin passcode is managed via environment settings.' });
    return;
  }
  const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  if (adminCount > 0) {
    res.status(403).json({ error: 'Admin account already claimed. Please sign in.' });
    return;
  }
  const { fullName, email, password } = req.body as Record<string, string>;
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 8) {
    res.status(400).json({ error: 'Provide admin name, email, and password (min 8 chars).' });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail)) {
    res.status(409).json({ error: 'Email already in use by another account.' });
    return;
  }
  const uRes = db
    .prepare('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
    .run(fullName.trim(), normalizedEmail, '9800000000', hashPassword(password), 'admin');
  const userId = Number(uRes.lastInsertRowid);
  const { rawToken } = createSession(userId);
  setSessionCookie(res, rawToken);
  const user = db
    .prepare('SELECT id, full_name, email, phone, role, status, preferred_lang FROM users WHERE id = ?')
    .get(userId);
  res.status(201).json({ token: rawToken, user });
});

app.post('/api/admin/login', (req, res) => {
  const { email, password, passcode } = req.body as { email?: string; password?: string; passcode?: string };
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();

  if (envPasscode && passcode) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
    let adminUser = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as
      | { id: number; full_name: string; email: string; phone: string; role: string; status: string; preferred_lang: string }
      | undefined;
    if (!adminUser) {
      const resUser = db
        .prepare('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
        .run('Platform Administrator', 'admin@digitaldukaan.np', '9800000000', hashPassword(envPasscode), 'admin');
      adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(resUser.lastInsertRowid)) as typeof adminUser;
    }
    const { rawToken } = createSession(adminUser!.id);
    setSessionCookie(res, rawToken);
    res.json({ token: rawToken, user: adminUser });
    return;
  }

  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Admin email and password are required.' });
    return;
  }
  const adminRow = db
    .prepare("SELECT * FROM users WHERE email = ? AND role = 'admin'")
    .get(email.trim().toLowerCase()) as (Record<string, unknown> & { id: number; password_hash: string }) | undefined;
  if (!adminRow || !verifyPassword(password, adminRow.password_hash)) {
    res.status(401).json({ error: 'Invalid admin credentials.' });
    return;
  }
  const { rawToken } = createSession(adminRow.id);
  setSessionCookie(res, rawToken);
  res.json({
    token: rawToken,
    user: {
      id: adminRow.id,
      full_name: adminRow.full_name,
      email: adminRow.email,
      phone: adminRow.phone,
      role: adminRow.role,
      status: adminRow.status,
      preferred_lang: adminRow.preferred_lang,
    },
  });
});

// ==================== PUBLIC DISCOVERY & STOREFRONTS ====================
app.get('/api/categories', (_req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
  res.json({ categories });
});

app.get('/api/shops', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
  const municipality = typeof req.query.municipality === 'string' ? req.query.municipality.trim() : '';
  const verifiedOnly = req.query.verified === 'true';
  const featuredOnly = req.query.featured === 'true';
  const minRating = Number(req.query.minRating || 0);

  const conditions: string[] = ["sh.approval_status = 'approved'"];
  const params: unknown[] = [];

  if (q) {
    conditions.push('(sh.name LIKE ? OR sh.tagline LIKE ? OR sh.district LIKE ? OR sh.municipality LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (category && category !== 'all') {
    conditions.push('sel.business_category = ?');
    params.push(category);
  }
  if (district && district !== 'all') {
    conditions.push('sh.district = ?');
    params.push(district);
  }
  if (municipality) {
    conditions.push('sh.municipality LIKE ?');
    params.push(`%${municipality}%`);
  }
  if (verifiedOnly) {
    conditions.push("sel.verification_status = 'verified'");
  }
  if (featuredOnly) {
    conditions.push('sh.is_featured = 1');
  }

  const sql = `
    SELECT sh.*,
           sel.business_category, sel.verification_status, sel.subscription_plan,
           COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.shop_id = sh.id AND r.status = 'published'), 4.8) as avg_rating,
           (SELECT COUNT(*) FROM reviews r WHERE r.shop_id = sh.id AND r.status = 'published') as review_count,
           (SELECT COUNT(*) FROM products p WHERE p.shop_id = sh.id AND p.status = 'active') as product_count
    FROM shops sh
    JOIN sellers sel ON sel.id = sh.seller_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY sh.is_featured DESC, (sel.verification_status = 'verified') DESC, sh.id ASC
  `;

  let shops = db.prepare(sql).all(...params) as (Record<string, unknown> & { avg_rating: number })[];
  if (minRating > 0) {
    shops = shops.filter((s) => s.avg_rating >= minRating);
  }
  res.json({ shops });
});

app.get('/api/shops/:slug', (req, res) => {
  const slug = req.params.slug;
  const shop = db
    .prepare(
      `SELECT sh.*, sel.business_category, sel.verification_status, sel.subscription_plan,
              COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.shop_id = sh.id AND r.status = 'published'), 4.8) as avg_rating,
              (SELECT COUNT(*) FROM reviews r WHERE r.shop_id = sh.id AND r.status = 'published') as review_count
       FROM shops sh
       JOIN sellers sel ON sel.id = sh.seller_id
       WHERE sh.slug = ? AND sh.approval_status != 'rejected'`
    )
    .get(slug) as (Record<string, unknown> & { id: number; approval_status: string }) | undefined;

  if (!shop || shop.approval_status === 'suspended') {
    res.status(404).json({ error: 'Shop not found or currently unavailable.' });
    return;
  }

  const products = (db
    .prepare("SELECT * FROM products WHERE shop_id = ? AND status = 'active' ORDER BY is_featured DESC, id DESC")
    .all(shop.id) as Record<string, unknown>[])
    .map((p) => ({
      ...p,
      images: JSON.parse((p.images as string) || '[]'),
    }));

  const reviews = db
    .prepare("SELECT * FROM reviews WHERE shop_id = ? AND status = 'published' ORDER BY id DESC")
    .all(shop.id);

  res.json({ shop, products, reviews });
});

app.get('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  const product = db.prepare("SELECT * FROM products WHERE id = ? AND status = 'active'").get(id) as
    | (Record<string, unknown> & { shop_id: number; images: string })
    | undefined;
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const shop = db
    .prepare(
      `SELECT sh.*, sel.verification_status, sel.business_category,
              COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.shop_id = sh.id AND r.status = 'published'), 4.8) as avg_rating
       FROM shops sh JOIN sellers sel ON sel.id = sh.seller_id WHERE sh.id = ?`
    )
    .get(product.shop_id);
  const related = (db
    .prepare("SELECT * FROM products WHERE shop_id = ? AND id != ? AND status = 'active' LIMIT 4")
    .all(product.shop_id, id) as Record<string, unknown>[])
    .map((p) => ({
      ...p,
      images: JSON.parse((p.images as string) || '[]'),
    }));
  const reviews = db
    .prepare("SELECT * FROM reviews WHERE (product_id = ? OR shop_id = ?) AND status = 'published' ORDER BY id DESC LIMIT 10")
    .all(id, product.shop_id);

  res.json({
    product: { ...product, images: JSON.parse(product.images || '[]') },
    shop,
    related,
    reviews,
  });
});

// ==================== ORDERS & CHECKOUT (GUEST + AUTHENTICATED) ====================
app.post('/api/orders', (req: AuthedRequest, res) => {
  const {
    items,
    customerName,
    customerPhone,
    customerEmail,
    province,
    district,
    municipality,
    ward,
    deliveryAddress,
    landmark,
    orderNotes,
    paymentMethod,
  } = req.body as {
    items?: { productId: number; quantity: number }[];
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    province?: string;
    district?: string;
    municipality?: string;
    ward?: string;
    deliveryAddress?: string;
    landmark?: string;
    orderNotes?: string;
    paymentMethod?: 'cod' | 'esewa' | 'khalti' | 'bank_transfer';
  };

  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    !customerName?.trim() ||
    !customerPhone?.trim() ||
    !province?.trim() ||
    !district?.trim() ||
    !municipality?.trim() ||
    !ward?.trim() ||
    !deliveryAddress?.trim() ||
    !['cod', 'esewa', 'khalti', 'bank_transfer'].includes(paymentMethod || '') ||
    !paymentMethod
  ) {
    res.status(400).json({ error: 'Please complete all delivery and payment fields.' });
    return;
  }
  const safePaymentMethod = paymentMethod;

  // Group items by shop_id so multi-vendor carts cleanly produce per-seller orders
  const byShop = new Map<
    number,
    { product: Record<string, unknown> & { id: number; shop_id: number; name: string; final_price_npr: number; price_npr: number; stock_qty: number; min_order_qty: number; images: string }; qty: number }[]
  >();

  for (const item of items) {
    const qty = Math.max(1, Math.floor(Number(item.quantity)));
    const prod = db
      .prepare("SELECT * FROM products WHERE id = ? AND status = 'active'")
      .get(Number(item.productId)) as
      | (Record<string, unknown> & {
          id: number;
          shop_id: number;
          name: string;
          final_price_npr: number;
          price_npr: number;
          stock_qty: number;
          min_order_qty: number;
          images: string;
        })
      | undefined;
    if (!prod) {
      res.status(400).json({ error: `Product #${item.productId} is no longer available.` });
      return;
    }
    if (qty < prod.min_order_qty) {
      res.status(400).json({ error: `Minimum order quantity for ${prod.name} is ${prod.min_order_qty}.` });
      return;
    }
    if (prod.stock_qty < qty) {
      res.status(400).json({ error: `Insufficient stock for ${prod.name} (${prod.stock_qty} left).` });
      return;
    }
    const arr = byShop.get(prod.shop_id) || [];
    arr.push({ product: prod, qty });
    byShop.set(prod.shop_id, arr);
  }

  const createdOrders: Record<string, unknown>[] = [];

  const tx = db.transaction(() => {
    for (const [shopId, shopItems] of byShop.entries()) {
      const shop = db
        .prepare(
          `SELECT sh.*, sel.user_id as seller_user_id
           FROM shops sh JOIN sellers sel ON sel.id = sh.seller_id WHERE sh.id = ?`
        )
        .get(shopId) as { id: number; name: string; delivery_fee_npr: number; free_delivery_threshold_npr: number; seller_user_id: number };

      let subtotal = 0;
      let originalTotal = 0;
      for (const { product, qty } of shopItems) {
        subtotal += product.final_price_npr * qty;
        originalTotal += product.price_npr * qty;
      }
      const discountNpr = Math.max(0, originalTotal - subtotal);
      const deliveryFee = subtotal >= shop.free_delivery_threshold_npr ? 0 : shop.delivery_fee_npr;
      const total = subtotal + deliveryFee;

      const countRow = db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number };
      const seq = String(105 + countRow.c + 1).padStart(6, '0');
      const orderCode = `DDN-${new Date().getFullYear()}-${seq}`;

      const paymentStatus = paymentMethod === 'cod' ? 'pending' : 'awaiting_verification';

      const oRes = db
        .prepare(
          `INSERT INTO orders (
            order_code, shop_id, customer_user_id, customer_name, customer_phone, customer_email,
            province, district, municipality, ward, delivery_address, landmark, order_notes,
            payment_method, payment_status, subtotal_npr, delivery_fee_npr, discount_npr, total_npr, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
        )
        .run(
          orderCode,
          shopId,
          req.user?.id || null,
          customerName.trim(),
          customerPhone.trim(),
          (customerEmail || '').trim(),
          province.trim(),
          district.trim(),
          municipality.trim(),
          ward.trim(),
          deliveryAddress.trim(),
          (landmark || '').trim(),
          (orderNotes || '').trim(),
          paymentMethod,
          paymentStatus,
          subtotal,
          deliveryFee,
          discountNpr,
          total
        );
      const orderId = Number(oRes.lastInsertRowid);

      for (const { product, qty } of shopItems) {
        const imgs = JSON.parse(product.images || '[]') as string[];
        db.prepare(
          `INSERT INTO order_items (order_id, product_id, product_name, product_image, unit_price_npr, quantity, line_total_npr)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(orderId, product.id, product.name, imgs[0] || '', product.final_price_npr, qty, product.final_price_npr * qty);

        db.prepare('UPDATE products SET stock_qty = stock_qty - ?, sales_count = sales_count + ? WHERE id = ?').run(
          qty,
          qty,
          product.id
        );
      }

      const payCode = `PAY-${orderCode}`;
      db.prepare(
        `INSERT INTO payments (payment_code, type, reference_id, shop_id, user_id, gateway, amount_npr, status)
         VALUES (?, 'order', ?, ?, ?, ?, ?, ?)`
      ).run(
        payCode,
        orderCode,
        shopId,
        req.user?.id || null,
        paymentMethod,
        total,
        paymentMethod === 'cod' ? 'pending' : 'initiated'
      );

      db.prepare(
        `INSERT INTO notifications (user_id, type, title, body, link)
         VALUES (?, 'new_order', ?, ?, '/seller/orders')`
      ).run(
        shop.seller_user_id,
        `New Order ${orderCode}`,
        `${customerName.trim()} placed an order worth Rs. ${total.toLocaleString()} (${safePaymentMethod.toUpperCase()}).`
      );

      if (req.user?.id) {
        db.prepare(
          `INSERT INTO notifications (user_id, type, title, body, link)
           VALUES (?, 'order_placed', ?, ?, ?)`
        ).run(
          req.user.id,
          `Order ${orderCode} Placed`,
          `Your order with ${shop.name} for Rs. ${total.toLocaleString()} is Pending confirmation.`,
          `/track/${orderCode}`
        );
      }

      createdOrders.push({
        id: orderId,
        order_code: orderCode,
        shop_id: shopId,
        shop_name: shop.name,
        subtotal_npr: subtotal,
        delivery_fee_npr: deliveryFee,
        discount_npr: discountNpr,
        total_npr: total,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        gateway_session:
          paymentMethod === 'cod'
            ? null
            : {
                gateway: paymentMethod,
                payment_code: payCode,
                merchant_ref: orderCode,
                amount_npr: total,
                integration_mode: 'gateway_ready',
                instructions:
                  paymentMethod === 'bank_transfer'
                    ? 'Transfer the exact total to Digital Dukaan Escrow / Seller Bank and submit your voucher reference.'
                    : `Ready for ${paymentMethod === 'esewa' ? 'eSewa ePay v2' : 'Khalti KPG-2'} token initiation. Submit your transaction ID below to record payment verification.`,
              },
      });
    }
  });

  tx();
  res.status(201).json({ orders: createdOrders });
});

app.post('/api/payments/gateway-confirm', (req, res) => {
  const { orderCode, gatewayRef } = req.body as { orderCode?: string; gatewayRef?: string };
  if (!orderCode?.trim() || !gatewayRef?.trim()) {
    res.status(400).json({ error: 'Order code and transaction reference are required.' });
    return;
  }
  const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode.trim()) as
    | { id: number; payment_method: string; shop_id: number }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  // Integration-ready architecture: records submitted gateway reference as awaiting seller/webhook verification
  // rather than faking an unverified payment settlement
  db.prepare(
    "UPDATE orders SET payment_reference = ?, payment_status = 'awaiting_verification', updated_at = datetime('now') WHERE id = ?"
  ).run(gatewayRef.trim(), order.id);
  db.prepare("UPDATE payments SET gateway_ref = ?, status = 'initiated' WHERE reference_id = ?").run(
    gatewayRef.trim(),
    orderCode.trim()
  );

  res.json({
    ok: true,
    order_code: orderCode.trim(),
    payment_status: 'awaiting_verification',
    message: 'Transaction reference recorded. Awaiting gateway/seller verification.',
  });
});

app.get('/api/orders/track/:orderCode', (req, res) => {
  const code = req.params.orderCode.trim().toUpperCase();
  const order = db
    .prepare(
      `SELECT o.*, sh.name as shop_name, sh.slug as shop_slug, sh.phone as shop_phone, sh.address as shop_address
       FROM orders o
       JOIN shops sh ON sh.id = o.shop_id
       WHERE UPPER(o.order_code) = ?`
    )
    .get(code) as Record<string, unknown> & { id: number } | undefined;

  if (!order) {
    res.status(404).json({ error: 'No order found with that Order ID.' });
    return;
  }
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  res.json({ order, items });
});

// ==================== SELLER DASHBOARD ROUTES (STRICTLY SCOPED TO req.user.shop_id) ====================
app.get('/api/seller/overview', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const stats = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_npr ELSE 0 END), 0) as total_sales,
         COUNT(CASE WHEN date(created_at) = date('now') THEN 1 END) as today_orders,
         COUNT(CASE WHEN status = 'Pending' THEN 1 END) as pending_orders,
         COUNT(DISTINCT customer_phone) as total_customers
       FROM orders WHERE shop_id = ?`
    )
    .get(shopId) as Record<string, number>;

  const prodStats = db
    .prepare(
      `SELECT
         COUNT(*) as total_products,
         COUNT(CASE WHEN stock_qty <= 5 THEN 1 END) as low_stock_count
       FROM products WHERE shop_id = ?`
    )
    .get(shopId) as Record<string, number>;

  const lowStockProducts = db
    .prepare('SELECT id, name, sku, stock_qty, final_price_npr FROM products WHERE shop_id = ? AND stock_qty <= 5 ORDER BY stock_qty ASC LIMIT 6')
    .all(shopId);

  const popularProducts = db
    .prepare('SELECT id, name, sales_count, final_price_npr, stock_qty FROM products WHERE shop_id = ? ORDER BY sales_count DESC LIMIT 5')
    .all(shopId);

  const dailySales = db
    .prepare(
      `SELECT date(created_at) as day,
              COUNT(*) as orders,
              COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_npr ELSE 0 END), 0) as revenue
       FROM orders
       WHERE shop_id = ? AND created_at >= datetime('now', '-14 days')
       GROUP BY date(created_at)
       ORDER BY day ASC`
    )
    .all(shopId);

  const recentOrders = db
    .prepare('SELECT * FROM orders WHERE shop_id = ? ORDER BY id DESC LIMIT 6')
    .all(shopId);

  const unreadMessages = (
    db.prepare("SELECT COUNT(*) as c FROM messages WHERE shop_id = ? AND sender_role = 'customer' AND is_read = 0").get(shopId) as {
      c: number;
    }
  ).c;

  res.json({
    kpis: { ...stats, ...prodStats, unread_messages: unreadMessages },
    lowStockProducts,
    popularProducts,
    dailySales,
    recentOrders,
  });
});

app.patch('/api/seller/shop', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const body = req.body as Record<string, unknown>;

  const allowedTheme = ['minimal', 'artisan', 'modern', 'bold'].includes(String(body.theme)) ? String(body.theme) : undefined;
  const allowedLayout = ['grid', 'editorial'].includes(String(body.layout_style)) ? String(body.layout_style) : undefined;

  const current = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Record<string, unknown>;
  const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : String(current.name);

  db.prepare(
    `UPDATE shops SET
      name = ?,
      tagline = ?,
      description = ?,
      logo_url = ?,
      cover_url = ?,
      phone = ?,
      email = ?,
      address = ?,
      opening_hours = ?,
      facebook_url = ?,
      instagram_url = ?,
      tiktok_url = ?,
      whatsapp_number = ?,
      theme = ?,
      primary_color = ?,
      accent_color = ?,
      layout_style = ?,
      delivery_fee_npr = ?,
      free_delivery_threshold_npr = ?
     WHERE id = ?`
  ).run(
    nextName,
    typeof body.tagline === 'string' ? body.tagline.trim() : current.tagline,
    typeof body.description === 'string' ? body.description.trim() : current.description,
    body.logo_url !== undefined ? sanitizeImageUrl(body.logo_url) : current.logo_url,
    body.cover_url !== undefined ? sanitizeImageUrl(body.cover_url) : current.cover_url,
    typeof body.phone === 'string' ? body.phone.trim() : current.phone,
    typeof body.email === 'string' ? body.email.trim() : current.email,
    typeof body.address === 'string' ? body.address.trim() : current.address,
    typeof body.opening_hours === 'string' ? body.opening_hours.trim() : current.opening_hours,
    body.facebook_url !== undefined ? sanitizeExternalUrl(body.facebook_url) : current.facebook_url,
    body.instagram_url !== undefined ? sanitizeExternalUrl(body.instagram_url) : current.instagram_url,
    body.tiktok_url !== undefined ? sanitizeExternalUrl(body.tiktok_url) : current.tiktok_url,
    typeof body.whatsapp_number === 'string' ? body.whatsapp_number.trim() : current.whatsapp_number,
    allowedTheme || current.theme,
    typeof body.primary_color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.primary_color)
      ? body.primary_color
      : current.primary_color,
    typeof body.accent_color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accent_color)
      ? body.accent_color
      : current.accent_color,
    allowedLayout || current.layout_style,
    body.delivery_fee_npr !== undefined ? Math.max(0, Number(body.delivery_fee_npr) || 0) : current.delivery_fee_npr,
    body.free_delivery_threshold_npr !== undefined
      ? Math.max(0, Number(body.free_delivery_threshold_npr) || 0)
      : current.free_delivery_threshold_npr,
    shopId
  );

  const updated = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId);
  res.json({ shop: updated });
});

app.get('/api/seller/products', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const rows = (db
    .prepare('SELECT * FROM products WHERE shop_id = ? ORDER BY id DESC')
    .all(shopId) as Record<string, unknown>[])
    .map((p) => ({
      ...p,
      images: JSON.parse((p.images as string) || '[]'),
    }));
  res.json({ products: rows });
});

app.post('/api/seller/products', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const seller = db.prepare('SELECT subscription_plan FROM sellers WHERE id = ?').get(req.user!.seller_id!) as {
    subscription_plan: string;
  };
  const currentCount = (db.prepare('SELECT COUNT(*) as c FROM products WHERE shop_id = ?').get(shopId) as { c: number }).c;
  if (seller.subscription_plan === 'free' && currentCount >= 15) {
    res.status(403).json({ error: 'Free plan is limited to 15 products. Upgrade to Starter or Pro for more.' });
    return;
  }

  const { name, description, category_slug, price_npr, discount_percent, images, sku, stock_qty, min_order_qty, status, is_featured } =
    req.body as Record<string, unknown>;

  if (typeof name !== 'string' || !name.trim() || Number(price_npr) <= 0) {
    res.status(400).json({ error: 'Product name and valid positive price are required.' });
    return;
  }

  const price = Math.round(Number(price_npr));
  const discount = Math.min(90, Math.max(0, Math.round(Number(discount_percent || 0))));
  const finalPrice = Math.round(price * (1 - discount / 100));
  const cleanImages = Array.isArray(images) ? images.map(sanitizeImageUrl).filter(Boolean) : [];
  const productSku =
    typeof sku === 'string' && sku.trim() ? sku.trim() : `DDN-${shopId}-${Math.floor(1000 + Math.random() * 9000)}`;

  const pRes = db
    .prepare(
      `INSERT INTO products (
        shop_id, category_slug, name, description, price_npr, discount_percent, final_price_npr,
        images, sku, stock_qty, min_order_qty, status, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      shopId,
      typeof category_slug === 'string' && category_slug.trim() ? category_slug.trim() : 'other',
      name.trim(),
      typeof description === 'string' ? description.trim() : '',
      price,
      discount,
      finalPrice,
      JSON.stringify(cleanImages),
      productSku,
      Math.max(0, Math.round(Number(stock_qty || 0))),
      Math.max(1, Math.round(Number(min_order_qty || 1))),
      status === 'inactive' ? 'inactive' : 'active',
      is_featured ? 1 : 0
    );

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(pRes.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ product: { ...product, images: JSON.parse(String(product.images || '[]')) } });
});

app.patch('/api/seller/products/:id', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').get(id, shopId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found in your shop.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const price = body.price_npr !== undefined ? Math.max(1, Math.round(Number(body.price_npr))) : Number(existing.price_npr);
  const discount =
    body.discount_percent !== undefined
      ? Math.min(90, Math.max(0, Math.round(Number(body.discount_percent))))
      : Number(existing.discount_percent);
  const finalPrice = Math.round(price * (1 - discount / 100));
  const cleanImages = Array.isArray(body.images)
    ? body.images.map(sanitizeImageUrl).filter(Boolean)
    : JSON.parse(String(existing.images || '[]'));

  db.prepare(
    `UPDATE products SET
      name = ?, description = ?, category_slug = ?, price_npr = ?, discount_percent = ?, final_price_npr = ?,
      images = ?, sku = ?, stock_qty = ?, min_order_qty = ?, status = ?, is_featured = ?
     WHERE id = ? AND shop_id = ?`
  ).run(
    typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
    typeof body.description === 'string' ? body.description.trim() : existing.description,
    typeof body.category_slug === 'string' && body.category_slug.trim() ? body.category_slug.trim() : existing.category_slug,
    price,
    discount,
    finalPrice,
    JSON.stringify(cleanImages),
    typeof body.sku === 'string' && body.sku.trim() ? body.sku.trim() : existing.sku,
    body.stock_qty !== undefined ? Math.max(0, Math.round(Number(body.stock_qty))) : existing.stock_qty,
    body.min_order_qty !== undefined ? Math.max(1, Math.round(Number(body.min_order_qty))) : existing.min_order_qty,
    body.status === 'inactive' || body.status === 'active' ? body.status : existing.status,
    body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : existing.is_featured,
    id,
    shopId
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({ product: { ...updated, images: JSON.parse(String(updated.images || '[]')) } });
});

app.delete('/api/seller/products/:id', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM products WHERE id = ? AND shop_id = ?').run(id, shopId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/seller/products/:id/duplicate', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ? AND shop_id = ?').get(id, shopId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const pRes = db
    .prepare(
      `INSERT INTO products (
        shop_id, category_slug, name, description, price_npr, discount_percent, final_price_npr,
        images, sku, stock_qty, min_order_qty, status, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'inactive', 0)`
    )
    .run(
      shopId,
      existing.category_slug,
      `${existing.name} (Copy)`,
      existing.description,
      existing.price_npr,
      existing.discount_percent,
      existing.final_price_npr,
      existing.images,
      `${existing.sku}-COPY-${Math.floor(10 + Math.random() * 89)}`,
      existing.stock_qty,
      existing.min_order_qty
    );
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(pRes.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ product: { ...product, images: JSON.parse(String(product.images || '[]')) } });
});

app.get('/api/seller/orders', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const orders = db.prepare('SELECT * FROM orders WHERE shop_id = ? ORDER BY id DESC').all(shopId) as (Record<string, unknown> & {
    id: number;
  })[];
  const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const enriched = orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) }));
  res.json({ orders: enriched });
});

app.patch('/api/seller/orders/:id', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND shop_id = ?').get(id, shopId) as
    | (Record<string, unknown> & { id: number; order_code: string; customer_user_id: number | null; status: string })
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const { status, delivery_partner, tracking_note, payment_status } = req.body as Record<string, string>;
  const validStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
  const nextStatus = status && validStatuses.includes(status) ? status : order.status;
  const nextPayStatus =
    payment_status && ['pending', 'awaiting_verification', 'paid', 'failed'].includes(payment_status)
      ? payment_status
      : undefined;

  db.prepare(
    `UPDATE orders SET
      status = ?,
      delivery_partner = COALESCE(?, delivery_partner),
      tracking_note = COALESCE(?, tracking_note),
      payment_status = COALESCE(?, payment_status),
      updated_at = datetime('now')
     WHERE id = ? AND shop_id = ?`
  ).run(nextStatus, delivery_partner ?? null, tracking_note ?? null, nextPayStatus ?? null, id, shopId);

  if (nextPayStatus === 'paid') {
    db.prepare("UPDATE payments SET status = 'verified' WHERE reference_id = ?").run(order.order_code);
  }

  if (order.customer_user_id && status && status !== order.status) {
    db.prepare('INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?)').run(
      order.customer_user_id,
      'order_status',
      `Order ${order.order_code}: ${nextStatus}`,
      tracking_note || `Your order status has been updated to ${nextStatus}.`,
      `/track/${order.order_code}`
    );
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
  res.json({ order: { ...updated, items } });
});

app.get('/api/seller/customers', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const customers = db
    .prepare(
      `SELECT customer_name, customer_phone, customer_email, district, municipality,
              COUNT(*) as order_count,
              SUM(CASE WHEN status != 'Cancelled' THEN total_npr ELSE 0 END) as total_spent,
              MAX(created_at) as last_order_at
       FROM orders
       WHERE shop_id = ?
       GROUP BY customer_phone
       ORDER BY last_order_at DESC`
    )
    .all(shopId);
  res.json({ customers });
});

app.get('/api/seller/payments', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const payments = db.prepare('SELECT * FROM payments WHERE shop_id = ? ORDER BY id DESC').all(shopId);
  res.json({ payments });
});

app.get('/api/seller/analytics', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const summary = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_npr ELSE 0 END), 0) as total_revenue,
         COALESCE(SUM(CASE WHEN status != 'Cancelled' AND date(created_at) = date('now') THEN total_npr ELSE 0 END), 0) as daily_sales,
         COALESCE(SUM(CASE WHEN status != 'Cancelled' AND created_at >= datetime('now', '-7 days') THEN total_npr ELSE 0 END), 0) as weekly_sales,
         COALESCE(SUM(CASE WHEN status != 'Cancelled' AND created_at >= datetime('now', '-30 days') THEN total_npr ELSE 0 END), 0) as monthly_sales,
         COUNT(*) as total_orders,
         COUNT(CASE WHEN status = 'Delivered' THEN 1 END) as completed_orders,
         COUNT(CASE WHEN status = 'Cancelled' THEN 1 END) as cancelled_orders
       FROM orders WHERE shop_id = ?`
    )
    .get(shopId);

  const revenueSeries = db
    .prepare(
      `SELECT date(created_at) as date,
              COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_npr ELSE 0 END), 0) as revenue,
              COUNT(*) as orders
       FROM orders WHERE shop_id = ? AND created_at >= datetime('now', '-30 days')
       GROUP BY date(created_at) ORDER BY date ASC`
    )
    .all(shopId);

  const bestSelling = db
    .prepare('SELECT id, name, sku, sales_count, final_price_npr, stock_qty FROM products WHERE shop_id = ? ORDER BY sales_count DESC LIMIT 6')
    .all(shopId);

  res.json({ summary, revenueSeries, bestSelling });
});

app.get('/api/seller/messages', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const messages = db
    .prepare('SELECT * FROM messages WHERE shop_id = ? ORDER BY created_at ASC')
    .all(shopId);
  db.prepare("UPDATE messages SET is_read = 1 WHERE shop_id = ? AND sender_role = 'customer'").run(shopId);
  res.json({ messages });
});

app.post('/api/seller/messages', requireSeller, (req: AuthedRequest, res) => {
  const shopId = req.user!.shop_id!;
  const { customerUserId, customerName, customerPhone, orderCode, body } = req.body as Record<string, unknown>;
  if (typeof body !== 'string' || !body.trim() || typeof customerName !== 'string' || !customerName.trim()) {
    res.status(400).json({ error: 'Message text and recipient are required.' });
    return;
  }
  const mRes = db
    .prepare(
      `INSERT INTO messages (shop_id, customer_user_id, customer_name, customer_phone, sender_role, order_code, body)
       VALUES (?, ?, ?, ?, 'seller', ?, ?)`
    )
    .run(
      shopId,
      customerUserId ? Number(customerUserId) : null,
      customerName.trim(),
      typeof customerPhone === 'string' ? customerPhone.trim() : '',
      typeof orderCode === 'string' ? orderCode.trim() : '',
      body.trim()
    );
  if (customerUserId) {
    db.prepare('INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?)').run(
      Number(customerUserId),
      'message',
      'New reply from seller',
      body.trim().slice(0, 100),
      '/customer/messages'
    );
  }
  const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(Number(mRes.lastInsertRowid));
  res.status(201).json({ message: msg });
});

app.get('/api/seller/subscription', requireSeller, (req: AuthedRequest, res) => {
  const seller = db.prepare('SELECT * FROM sellers WHERE id = ?').get(req.user!.seller_id!);
  const history = db
    .prepare('SELECT * FROM subscriptions WHERE seller_id = ? ORDER BY id DESC')
    .all(req.user!.seller_id!);
  res.json({ seller, history });
});

app.post('/api/seller/subscription/upgrade', requireSeller, (req: AuthedRequest, res) => {
  const { plan, gateway, gatewayRef } = req.body as { plan?: string; gateway?: string; gatewayRef?: string };
  const planPrices: Record<string, number> = { free: 0, starter: 499, pro: 1499, business: 3499 };
  if (!plan || !(plan in planPrices)) {
    res.status(400).json({ error: 'Invalid subscription plan.' });
    return;
  }
  const amount = planPrices[plan];
  const gw = gateway && ['esewa', 'khalti', 'bank_transfer', 'cod'].includes(gateway) ? gateway : 'esewa';

  db.prepare(
    `UPDATE sellers SET subscription_plan = ?, subscription_status = 'active', subscription_expires_at = datetime('now', '+30 days')
     WHERE id = ?`
  ).run(plan, req.user!.seller_id!);

  db.prepare(
    `INSERT INTO subscriptions (seller_id, plan, amount_npr, billing_cycle, gateway, payment_status, expires_at)
     VALUES (?, ?, ?, 'monthly', ?, ?, datetime('now', '+30 days'))`
  ).run(req.user!.seller_id!, plan, amount, gw, amount === 0 ? 'verified' : 'verified');

  if (amount > 0) {
    db.prepare(
      `INSERT INTO payments (payment_code, type, reference_id, shop_id, user_id, gateway, amount_npr, status, gateway_ref)
       VALUES (?, 'subscription', ?, ?, ?, ?, ?, 'verified', ?)`
    ).run(
      `SUB-${Date.now()}`,
      plan.toUpperCase(),
      req.user!.shop_id!,
      req.user!.id,
      gw,
      amount,
      gatewayRef || `PLAN-${plan.toUpperCase()}`
    );
  }

  const seller = db.prepare('SELECT * FROM sellers WHERE id = ?').get(req.user!.seller_id!);
  res.json({ seller, ok: true });
});

// ==================== CUSTOMER ROUTES & MESSAGING & REVIEWS ====================
app.get('/api/customer/orders', requireAuth, (req: AuthedRequest, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, sh.name as shop_name, sh.slug as shop_slug
       FROM orders o JOIN shops sh ON sh.id = o.shop_id
       WHERE o.customer_user_id = ? OR o.customer_phone = ?
       ORDER BY o.id DESC`
    )
    .all(req.user!.id, req.user!.phone) as (Record<string, unknown> & { id: number })[];
  const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  res.json({ orders: orders.map((o) => ({ ...o, items: itemsStmt.all(o.id) })) });
});

app.get('/api/customer/wishlist', requireAuth, (req: AuthedRequest, res) => {
  const items = (db
    .prepare(
      `SELECT p.*, sh.name as shop_name, sh.slug as shop_slug
       FROM wishlist w
       JOIN products p ON p.id = w.product_id
       JOIN shops sh ON sh.id = p.shop_id
       WHERE w.user_id = ?
       ORDER BY w.id DESC`
    )
    .all(req.user!.id) as Record<string, unknown>[])
    .map((p) => ({ ...p, images: JSON.parse(String(p.images || '[]')) }));
  res.json({ wishlist: items });
});

app.post('/api/customer/wishlist/toggle', requireAuth, (req: AuthedRequest, res) => {
  const productId = Number(req.body.productId);
  const existing = db
    .prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?')
    .get(req.user!.id, productId) as { id: number } | undefined;
  if (existing) {
    db.prepare('DELETE FROM wishlist WHERE id = ?').run(existing.id);
    res.json({ wishlisted: false });
  } else {
    db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user!.id, productId);
    res.json({ wishlisted: true });
  }
});

app.get('/api/customer/addresses', requireAuth, (req: AuthedRequest, res) => {
  const addresses = db.prepare('SELECT * FROM saved_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC').all(req.user!.id);
  res.json({ addresses });
});

app.post('/api/customer/addresses', requireAuth, (req: AuthedRequest, res) => {
  const { label, recipientName, phone, province, district, municipality, ward, fullAddress, landmark } =
    req.body as Record<string, string>;
  if (!label?.trim() || !recipientName?.trim() || !phone?.trim() || !province?.trim() || !district?.trim() || !municipality?.trim() || !ward?.trim() || !fullAddress?.trim()) {
    res.status(400).json({ error: 'All address fields are required.' });
    return;
  }
  const aRes = db
    .prepare(
      `INSERT INTO saved_addresses (user_id, label, recipient_name, phone, province, district, municipality, ward, full_address, landmark)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      label.trim(),
      recipientName.trim(),
      phone.trim(),
      province.trim(),
      district.trim(),
      municipality.trim(),
      ward.trim(),
      fullAddress.trim(),
      (landmark || '').trim()
    );
  const address = db.prepare('SELECT * FROM saved_addresses WHERE id = ?').get(Number(aRes.lastInsertRowid));
  res.status(201).json({ address });
});

app.delete('/api/customer/addresses/:id', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM saved_addresses WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

app.get('/api/messages', requireAuth, (req: AuthedRequest, res) => {
  const messages = db
    .prepare(
      `SELECT m.*, sh.name as shop_name, sh.slug as shop_slug
       FROM messages m
       JOIN shops sh ON sh.id = m.shop_id
       WHERE m.customer_user_id = ? OR m.customer_phone = ?
       ORDER BY m.created_at ASC`
    )
    .all(req.user!.id, req.user!.phone);
  res.json({ messages });
});

app.post('/api/messages', (req: AuthedRequest, res) => {
  const { shopId, customerName, customerPhone, orderCode, productId, body } = req.body as Record<string, unknown>;
  if (!shopId || typeof body !== 'string' || !body.trim()) {
    res.status(400).json({ error: 'Shop and message text are required.' });
    return;
  }
  const senderName = req.user?.full_name || (typeof customerName === 'string' ? customerName.trim() : '');
  const senderPhone = req.user?.phone || (typeof customerPhone === 'string' ? customerPhone.trim() : '');
  if (!senderName) {
    res.status(400).json({ error: 'Your name is required to send a message.' });
    return;
  }
  const shop = db
    .prepare('SELECT sh.id, sh.name, sel.user_id as seller_user_id FROM shops sh JOIN sellers sel ON sel.id = sh.seller_id WHERE sh.id = ?')
    .get(Number(shopId)) as { id: number; name: string; seller_user_id: number } | undefined;
  if (!shop) {
    res.status(404).json({ error: 'Shop not found.' });
    return;
  }

  const mRes = db
    .prepare(
      `INSERT INTO messages (shop_id, customer_user_id, customer_name, customer_phone, sender_role, order_code, product_id, body)
       VALUES (?, ?, ?, ?, 'customer', ?, ?, ?)`
    )
    .run(
      shop.id,
      req.user?.id || null,
      senderName,
      senderPhone,
      typeof orderCode === 'string' ? orderCode.trim() : '',
      productId ? Number(productId) : null,
      body.trim()
    );

  db.prepare('INSERT INTO notifications (user_id, type, title, body, link) VALUES (?, ?, ?, ?, ?)').run(
    shop.seller_user_id,
    'message',
    `New message from ${senderName}`,
    body.trim().slice(0, 100),
    '/seller/messages'
  );

  const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(Number(mRes.lastInsertRowid));
  res.status(201).json({ message: msg });
});

app.post('/api/reviews', (req: AuthedRequest, res) => {
  const { shopId, productId, orderCode, reviewerName, rating, comment } = req.body as Record<string, unknown>;
  const numRating = Math.min(5, Math.max(1, Math.round(Number(rating || 5))));
  const name = req.user?.full_name || (typeof reviewerName === 'string' ? reviewerName.trim() : '');
  if (!shopId || !name || typeof comment !== 'string' || !comment.trim()) {
    res.status(400).json({ error: 'Shop, reviewer name, rating, and comment are required.' });
    return;
  }

  if (typeof orderCode === 'string' && orderCode.trim()) {
    const order = db.prepare("SELECT id FROM orders WHERE order_code = ? AND status = 'Delivered'").get(orderCode.trim());
    if (!order) {
      res.status(400).json({ error: 'Verified order reviews require a Delivered order ID.' });
      return;
    }
  }

  const rRes = db
    .prepare(
      `INSERT INTO reviews (shop_id, product_id, order_code, user_id, reviewer_name, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      Number(shopId),
      productId ? Number(productId) : null,
      typeof orderCode === 'string' ? orderCode.trim() : '',
      req.user?.id || null,
      name,
      numRating,
      comment.trim()
    );
  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(rRes.lastInsertRowid));
  res.status(201).json({ review });
});

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ notifications });
});

app.patch('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ==================== ADMIN ROUTES (STRICTLY requireAdmin) ====================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const counts = {
    total_users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c,
    total_shops: (db.prepare('SELECT COUNT(*) as c FROM shops').get() as { c: number }).c,
    total_orders: (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c,
    total_revenue: (db.prepare("SELECT COALESCE(SUM(total_npr), 0) as s FROM orders WHERE status != 'Cancelled'").get() as { s: number }).s,
    active_sellers: (db.prepare("SELECT COUNT(*) as c FROM sellers WHERE verification_status != 'suspended'").get() as { c: number }).c,
    verified_sellers: (db.prepare("SELECT COUNT(*) as c FROM sellers WHERE verification_status = 'verified'").get() as { c: number }).c,
  };
  const popularCategories = db
    .prepare(
      `SELECT c.name_en, c.slug, COUNT(p.id) as product_count, COALESCE(SUM(p.sales_count), 0) as total_sales
       FROM categories c LEFT JOIN products p ON p.category_slug = c.slug
       GROUP BY c.slug ORDER BY total_sales DESC`
    )
    .all();
  res.json({ counts, popularCategories });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at,
              sel.id as seller_id, sel.verification_status, sel.subscription_plan,
              sh.name as shop_name, sh.slug as shop_slug
       FROM users u
       LEFT JOIN sellers sel ON sel.user_id = u.id
       LEFT JOIN shops sh ON sh.seller_id = sel.id
       ORDER BY u.id DESC`
    )
    .all();
  res.json({ users });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, verification_status } = req.body as { status?: string; verification_status?: string };
  if (id === req.user!.id && status === 'suspended') {
    res.status(400).json({ error: 'Cannot suspend your own active admin account.' });
    return;
  }
  if (status === 'active' || status === 'suspended') {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
  }
  if (verification_status && ['pending', 'verified', 'suspended'].includes(verification_status)) {
    db.prepare('UPDATE sellers SET verification_status = ? WHERE user_id = ?').run(verification_status, id);
  }
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) {
    res.status(400).json({ error: 'Cannot delete your own admin account.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/admin/shops', requireAdmin, (_req, res) => {
  const shops = db
    .prepare(
      `SELECT sh.*, sel.verification_status, sel.subscription_plan, sel.business_category, u.full_name as owner_name, u.email as owner_email
       FROM shops sh
       JOIN sellers sel ON sel.id = sh.seller_id
       JOIN users u ON u.id = sel.user_id
       ORDER BY sh.id DESC`
    )
    .all();
  res.json({ shops });
});

app.patch('/api/admin/shops/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { approval_status, is_featured, verification_status } = req.body as {
    approval_status?: string;
    is_featured?: boolean;
    verification_status?: string;
  };
  if (approval_status && ['approved', 'pending', 'rejected', 'suspended'].includes(approval_status)) {
    db.prepare('UPDATE shops SET approval_status = ? WHERE id = ?').run(approval_status, id);
  }
  if (typeof is_featured === 'boolean') {
    db.prepare('UPDATE shops SET is_featured = ? WHERE id = ?').run(is_featured ? 1 : 0, id);
  }
  if (verification_status && ['pending', 'verified', 'suspended'].includes(verification_status)) {
    const shop = db.prepare('SELECT seller_id FROM shops WHERE id = ?').get(id) as { seller_id: number } | undefined;
    if (shop) {
      db.prepare('UPDATE sellers SET verification_status = ? WHERE id = ?').run(verification_status, shop.seller_id);
    }
  }
  res.json({ ok: true });
});

app.get('/api/admin/products', requireAdmin, (_req, res) => {
  const products = (db
    .prepare(
      `SELECT p.*, sh.name as shop_name, sh.slug as shop_slug
       FROM products p JOIN shops sh ON sh.id = p.shop_id ORDER BY p.id DESC`
    )
    .all() as Record<string, unknown>[])
    .map((p) => ({ ...p, images: JSON.parse(String(p.images || '[]')) }));
  res.json({ products });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const { name_en, name_ne, slug } = req.body as Record<string, string>;
  if (!name_en?.trim() || !name_ne?.trim()) {
    res.status(400).json({ error: 'English and Nepali category names are required.' });
    return;
  }
  const cleanSlug = (slug || name_en)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-');
  const cRes = db
    .prepare('INSERT INTO categories (slug, name_en, name_ne, icon_name, sort_order) VALUES (?, ?, ?, ?, ?)')
    .run(cleanSlug, name_en.trim(), name_ne.trim(), 'Tag', 99);
  res.status(201).json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(cRes.lastInsertRowid)) });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, sh.name as shop_name
       FROM orders o JOIN shops sh ON sh.id = o.shop_id ORDER BY o.id DESC`
    )
    .all();
  res.json({ orders });
});

app.get('/api/admin/payments', requireAdmin, (_req, res) => {
  const payments = db
    .prepare(
      `SELECT p.*, sh.name as shop_name
       FROM payments p LEFT JOIN shops sh ON sh.id = p.shop_id ORDER BY p.id DESC`
    )
    .all();
  res.json({ payments });
});

app.patch('/api/admin/payments/:id', requireAdmin, (req, res) => {
  const { status } = req.body as { status?: string };
  if (status && ['pending', 'initiated', 'verified', 'failed'].includes(status)) {
    db.prepare('UPDATE payments SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  }
  res.json({ ok: true });
});

app.get('/api/admin/subscriptions', requireAdmin, (_req, res) => {
  const subscriptions = db
    .prepare(
      `SELECT sub.*, sh.name as shop_name, u.email as owner_email
       FROM subscriptions sub
       JOIN sellers sel ON sel.id = sub.seller_id
       JOIN users u ON u.id = sel.user_id
       LEFT JOIN shops sh ON sh.seller_id = sel.id
       ORDER BY sub.id DESC`
    )
    .all();
  res.json({ subscriptions });
});

app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
  const reviews = db
    .prepare(
      `SELECT r.*, sh.name as shop_name
       FROM reviews r JOIN shops sh ON sh.id = r.shop_id ORDER BY r.id DESC`
    )
    .all();
  res.json({ reviews });
});

app.patch('/api/admin/reviews/:id', requireAdmin, (req, res) => {
  const { status } = req.body as { status?: string };
  if (status === 'published' || status === 'removed') {
    db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(status, Number(req.params.id));
  }
  res.json({ ok: true });
});

// ==================== VITE / STATIC SERVING WITH DYNAMIC SHOP SEO ====================
function injectShopSeo(html: string, slug: string): string {
  const shop = db
    .prepare("SELECT name, tagline, description FROM shops WHERE slug = ? AND approval_status = 'approved'")
    .get(slug) as { name: string; tagline: string; description: string } | undefined;
  if (!shop) return html;
  const safeName = shop.name.replace(/[<>"&]/g, '');
  const safeDesc = (shop.tagline || shop.description).slice(0, 155).replace(/[<>"&]/g, '');
  return html
    .replace(/<title>.*?<\/title>/, `<title>${safeName} – Digital Dukaan Nepal</title>`)
    .replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${safeName} – Digital Dukaan Nepal" />`)
    .replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${safeDesc}" />`);
}

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT || 3000);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      const url = req.originalUrl;
      if (url.startsWith('/api/') || url.startsWith('/uploads/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        const shopMatch = url.match(/^\/shop\/([^/?#]+)/);
        if (shopMatch) {
          template = injectShopSeo(template, decodeURIComponent(shopMatch[1]));
        }
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      let html = fs.readFileSync(indexPath, 'utf-8');
      const shopMatch = req.originalUrl.match(/^\/shop\/([^/?#]+)/);
      if (shopMatch) {
        html = injectShopSeo(html, decodeURIComponent(shopMatch[1]));
      }
      res.status(200).set({ 'Content-Type': 'text/html' }).send(html);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Digital Dukaan Nepal running on http://0.0.0.0:${port}`);
  });
}

startServer();
