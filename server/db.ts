import Database from 'better-sqlite3';
import crypto from 'crypto';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'digital_dukaan.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('seller', 'customer', 'admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK(preferred_lang IN ('en', 'ne')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sellers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      municipality TEXT NOT NULL,
      business_category TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending', 'verified', 'suspended')),
      subscription_plan TEXT NOT NULL DEFAULT 'free' CHECK(subscription_plan IN ('free', 'starter', 'pro', 'business')),
      subscription_status TEXT NOT NULL DEFAULT 'active' CHECK(subscription_status IN ('active', 'expiring', 'expired')),
      subscription_expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_ne TEXT NOT NULL,
      icon_name TEXT NOT NULL DEFAULT 'Tag',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      municipality TEXT NOT NULL,
      opening_hours TEXT NOT NULL DEFAULT '9:00 AM - 8:00 PM',
      facebook_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      tiktok_url TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      theme TEXT NOT NULL DEFAULT 'minimal' CHECK(theme IN ('minimal', 'artisan', 'modern', 'bold')),
      primary_color TEXT NOT NULL DEFAULT '#B91C1C',
      accent_color TEXT NOT NULL DEFAULT '#0F766E',
      layout_style TEXT NOT NULL DEFAULT 'grid' CHECK(layout_style IN ('grid', 'editorial')),
      featured_product_ids TEXT NOT NULL DEFAULT '[]',
      approval_status TEXT NOT NULL DEFAULT 'approved' CHECK(approval_status IN ('approved', 'pending', 'rejected', 'suspended')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      delivery_fee_npr INTEGER NOT NULL DEFAULT 100,
      free_delivery_threshold_npr INTEGER NOT NULL DEFAULT 2500,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      category_slug TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_npr INTEGER NOT NULL,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      final_price_npr INTEGER NOT NULL,
      images TEXT NOT NULL DEFAULT '[]',
      sku TEXT NOT NULL,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      min_order_qty INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      sales_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      shop_id INTEGER NOT NULL,
      customer_user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      municipality TEXT NOT NULL,
      ward TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      landmark TEXT NOT NULL DEFAULT '',
      order_notes TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cod', 'esewa', 'khalti', 'bank_transfer')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'awaiting_verification', 'paid', 'failed')),
      payment_reference TEXT NOT NULL DEFAULT '',
      subtotal_npr INTEGER NOT NULL,
      delivery_fee_npr INTEGER NOT NULL,
      discount_npr INTEGER NOT NULL DEFAULT 0,
      total_npr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled')),
      delivery_partner TEXT NOT NULL DEFAULT '',
      tracking_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      product_image TEXT NOT NULL DEFAULT '',
      unit_price_npr INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      line_total_npr INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_code TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK(type IN ('order', 'subscription')),
      reference_id TEXT NOT NULL,
      shop_id INTEGER,
      user_id INTEGER,
      gateway TEXT NOT NULL CHECK(gateway IN ('cod', 'esewa', 'khalti', 'bank_transfer')),
      amount_npr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'initiated', 'verified', 'failed')),
      gateway_ref TEXT NOT NULL DEFAULT '',
      meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      customer_user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      sender_role TEXT NOT NULL CHECK(sender_role IN ('customer', 'seller')),
      order_code TEXT NOT NULL DEFAULT '',
      product_id INTEGER,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
      FOREIGN KEY (customer_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      product_id INTEGER,
      order_code TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('published', 'removed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT NOT NULL DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      province TEXT NOT NULL,
      district TEXT NOT NULL,
      municipality TEXT NOT NULL,
      ward TEXT NOT NULL,
      full_address TEXT NOT NULL,
      landmark TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      plan TEXT NOT NULL CHECK(plan IN ('free', 'starter', 'pro', 'business')),
      amount_npr INTEGER NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      gateway TEXT NOT NULL DEFAULT 'esewa',
      payment_status TEXT NOT NULL DEFAULT 'verified',
      starts_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE CASCADE
    );
  `);

  seedInitialData();
}

function hashSeedPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function seedInitialData() {
  const catCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (slug, name_en, name_ne, icon_name, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    const categories = [
      ['fashion', 'Fashion', 'फेसन र पहिरन', 'Shirt', 1],
      ['electronics', 'Electronics', 'इलेक्ट्रोनिक्स', 'Smartphone', 2],
      ['grocery', 'Grocery', 'किराना र अर्गानिक', 'ShoppingBasket', 3],
      ['cosmetics', 'Cosmetics', 'सौन्दर्य सामग्री', 'Sparkles', 4],
      ['stationery', 'Stationery', 'स्टेशनरी र किताब', 'BookOpen', 5],
      ['food', 'Food & Bakery', 'खाना र बेकरी', 'UtensilsCrossed', 6],
      ['home-kitchen', 'Home & Kitchen', 'घर र भान्सा', 'Lamp', 7],
      ['services', 'Services', 'स्थानीय सेवाहरू', 'Wrench', 8],
      ['other', 'Other', 'अन्य सामान', 'Package', 9],
    ];
    for (const c of categories) insertCat.run(...c);
  }

  const shopCount = (db.prepare('SELECT COUNT(*) as c FROM shops').get() as { c: number }).c;
  if (shopCount > 0) return;

  // Seed authentic Nepali marketplace stores (Note: never seed admin accounts here; admin uses first-run claim or ADMIN_PASSCODE)
  const insertUser = db.prepare(
    'INSERT INTO users (full_name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertSeller = db.prepare(
    `INSERT INTO sellers (user_id, province, district, municipality, business_category, verification_status, subscription_plan, subscription_status, subscription_expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active', datetime('now', '+90 days'))`
  );
  const insertShop = db.prepare(
    `INSERT INTO shops (
      seller_id, slug, name, tagline, description, logo_url, cover_url, phone, email, address,
      province, district, municipality, opening_hours, facebook_url, instagram_url, whatsapp_number,
      theme, primary_color, accent_color, layout_style, approval_status, is_featured, delivery_fee_npr, free_delivery_threshold_npr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?)`
  );
  const insertProduct = db.prepare(
    `INSERT INTO products (
      shop_id, category_slug, name, description, price_npr, discount_percent, final_price_npr,
      images, sku, stock_qty, min_order_qty, status, is_featured, sales_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
  );

  // Use random unguessable password hashes for showcase merchant accounts (users register their own real accounts)
  const makeShowcaseHash = () => hashSeedPassword(crypto.randomBytes(24).toString('hex'));

  const seededStores = [
    {
      owner: 'Sita Shrestha',
      email: 'sita@himalayanhues.np',
      phone: '9841223344',
      province: 'Bagmati Province',
      district: 'Kathmandu',
      municipality: 'Kathmandu Metropolitan',
      category: 'fashion',
      verified: 'verified',
      plan: 'pro',
      slug: 'himalayan-hues-kathmandu',
      name: 'Himalayan Hues',
      tagline: 'Handwoven Dhaka & Cashmere Craft from Kathmandu',
      description: 'Family-run atelier in Ason & Thamel bringing authentic Palpali Dhaka textiles, cashmere shawls, and modern Nepali apparel straight to your doorstep.',
      logo_url: '/src/assets/images/product_dhaka_shawl_1796036512882.jpg',
      cover_url: '/src/assets/images/hero_nepal_storefront_1796036512936.jpg',
      address: 'Indrachowk Lane 4, Ward 24, Kathmandu',
      hours: '9:30 AM - 8:00 PM',
      theme: 'artisan',
      primary: '#B91C1C',
      accent: '#D97706',
      featured: 1,
      deliveryFee: 100,
      threshold: 3000,
      products: [
        {
          cat: 'fashion',
          name: 'Palpali Crimson Dhaka Cashmere Shawl',
          desc: 'Hand-loomed in Palpa using fine Himalayan wool and heritage crimson-gold geometric Dhaka weave. Soft, breathable, and gift-boxed.',
          price: 4200,
          discount: 10,
          images: ['/src/assets/images/product_dhaka_shawl_1796036512882.jpg', '/src/assets/images/hero_nepal_storefront_1796036512936.jpg'],
          sku: 'HH-DH-001',
          stock: 18,
          featured: 1,
          sales: 42,
        },
        {
          cat: 'fashion',
          name: 'Handwoven Dhaka Daura Kurta Set',
          desc: 'Tailored cotton-linen kurta accented with traditional Dhaka collar trim. Ideal for Dashain, Tihar, and formal gatherings.',
          price: 3600,
          discount: 0,
          images: ['/src/assets/images/hero_nepal_storefront_1796036512936.jpg'],
          sku: 'HH-DK-002',
          stock: 12,
          featured: 1,
          sales: 27,
        },
        {
          cat: 'fashion',
          name: 'Natural Hemp & Cotton Crossbody Tote',
          desc: 'Durable eco-friendly Himalayan hemp tote stitched in Kathmandu with brass zipper and inner laptop sleeve.',
          price: 1850,
          discount: 15,
          images: ['/src/assets/images/shop_cover_kathmandu_1796036513472.jpg'],
          sku: 'HH-HT-003',
          stock: 4,
          featured: 0,
          sales: 31,
        },
      ],
    },
    {
      owner: 'Bikram Shakya',
      email: 'bikram@patanbrass.np',
      phone: '9851109988',
      province: 'Bagmati Province',
      district: 'Lalitpur',
      municipality: 'Lalitpur Metropolitan',
      category: 'home-kitchen',
      verified: 'verified',
      plan: 'business',
      slug: 'patan-brass-craft',
      name: 'Patan Brass & Craft',
      tagline: 'Hammered Singing Bowls & Heritage Homeware',
      description: 'Third-generation Newari metalcraft workshop near Patan Durbar Square. Every singing bowl, copper vessel, and brass decor piece is hand-beaten and tuned.',
      logo_url: '/src/assets/images/product_singing_bowl_1796036512491.jpg',
      cover_url: '/src/assets/images/shop_cover_kathmandu_1796036513472.jpg',
      address: 'Mangal Bazaar, Ward 16, Lalitpur',
      hours: '10:00 AM - 7:30 PM',
      theme: 'minimal',
      primary: '#78350F',
      accent: '#0F766E',
      featured: 1,
      deliveryFee: 120,
      threshold: 4000,
      products: [
        {
          cat: 'home-kitchen',
          name: 'Hand-Hammered Seven-Metal Singing Bowl (6 inch)',
          desc: 'Deep resonant meditation singing bowl crafted by Patan artisans. Includes rosewood striker and hand-sewn cushion.',
          price: 5500,
          discount: 10,
          images: ['/src/assets/images/product_singing_bowl_1796036512491.jpg'],
          sku: 'PBC-SB-101',
          stock: 14,
          featured: 1,
          sales: 56,
        },
        {
          cat: 'home-kitchen',
          name: 'Pure Copper Karuwa & Water Carafe Set',
          desc: 'Traditional Nepali copper water vessel with hand-carved brass spout for healthy Ayurvedic hydration.',
          price: 3800,
          discount: 5,
          images: ['/src/assets/images/shop_cover_kathmandu_1796036513472.jpg'],
          sku: 'PBC-CW-102',
          stock: 9,
          featured: 1,
          sales: 23,
        },
        {
          cat: 'home-kitchen',
          name: 'Handwoven Bamboo & Nigalo Fruit Basket',
          desc: 'Natural mountain bamboo storage basket crafted by rural artisan collectives.',
          price: 1250,
          discount: 0,
          images: ['/src/assets/images/shop_cover_kathmandu_1796036513472.jpg'],
          sku: 'PBC-BB-103',
          stock: 25,
          featured: 0,
          sales: 19,
        },
      ],
    },
    {
      owner: 'Anjali Rai',
      email: 'anjali@ilamorganics.np',
      phone: '9842665544',
      province: 'Koshi Province',
      district: 'Ilam',
      municipality: 'Ilam Municipality',
      category: 'grocery',
      verified: 'verified',
      plan: 'starter',
      slug: 'ilam-mountain-pantry',
      name: 'Ilam Mountain Pantry',
      tagline: 'Single-Origin Orthodox Tea & Himalayan Spices',
      description: 'Direct from family tea gardens in Ilam and organic farms in Eastern Nepal. Freshly packed orthodox tea, wild honey, and Timur pepper.',
      logo_url: '/src/assets/images/product_ilam_tea_1796036512625.jpg',
      cover_url: '/src/assets/images/product_ilam_tea_1796036512625.jpg',
      address: 'Chiyabari Road, Ward 7, Ilam',
      hours: '8:00 AM - 7:00 PM',
      theme: 'modern',
      primary: '#0F766E',
      accent: '#B45309',
      featured: 1,
      deliveryFee: 150,
      threshold: 2000,
      products: [
        {
          cat: 'grocery',
          name: 'Ilam First Flush Orthodox Black Tea (150g Tin)',
          desc: 'Aromatic spring-harvest golden tippy orthodox tea grown at 1,800m elevation in Ilam. Packed in airtight matte tin.',
          price: 950,
          discount: 0,
          images: ['/src/assets/images/product_ilam_tea_1796036512625.jpg'],
          sku: 'IMP-TEA-201',
          stock: 42,
          featured: 1,
          sales: 88,
        },
        {
          cat: 'food',
          name: 'High-Altitude Wild Cliff Honey (500g)',
          desc: 'Raw unfiltered Himalayan forest honey harvested sustainably with zero added sugar.',
          price: 1650,
          discount: 10,
          images: ['/src/assets/images/product_ilam_tea_1796036512625.jpg'],
          sku: 'IMP-HNY-202',
          stock: 15,
          featured: 1,
          sales: 34,
        },
        {
          cat: 'grocery',
          name: 'Sun-Dried Nepali Timur & Masala Gift Box',
          desc: 'Whole mountain Sichuan pepper (Timur), cardamom (Alaichi), and organic turmeric packed fresh.',
          price: 780,
          discount: 0,
          images: ['/src/assets/images/product_ilam_tea_1796036512625.jpg'],
          sku: 'IMP-SPC-203',
          stock: 3,
          featured: 0,
          sales: 45,
        },
      ],
    },
    {
      owner: 'Nabin Gurung',
      email: 'nabin@pokharatrail.np',
      phone: '9806612345',
      province: 'Gandaki Province',
      district: 'Kaski',
      municipality: 'Pokhara Metropolitan',
      category: 'other',
      verified: 'verified',
      plan: 'pro',
      slug: 'pokhara-trail-gear',
      name: 'Pokhara Trail Gear',
      tagline: 'Tested Trekking Packs & Mountain Equipment',
      description: 'Lakeside Pokhara outdoor store supplying trekkers and travelers with weather-sealed daypacks, merino layers, and trail essentials.',
      logo_url: '/src/assets/images/product_trekking_pack_1796036512566.jpg',
      cover_url: '/src/assets/images/product_trekking_pack_1796036512566.jpg',
      address: 'Lakeside Street 14, Ward 6, Pokhara',
      hours: '7:30 AM - 9:00 PM',
      theme: 'bold',
      primary: '#1E293B',
      accent: '#D97706',
      featured: 1,
      deliveryFee: 150,
      threshold: 3500,
      products: [
        {
          cat: 'other',
          name: 'Annapurna 35L Weatherproof Trekking Daypack',
          desc: 'Ripstop nylon 35L backpack with breathable mesh back panel, hydration sleeve, rain cover, and trekking pole loops.',
          price: 4900,
          discount: 12,
          images: ['/src/assets/images/product_trekking_pack_1796036512566.jpg'],
          sku: 'PTG-BP-301',
          stock: 22,
          featured: 1,
          sales: 51,
        },
        {
          cat: 'electronics',
          name: 'Solar 20,000mAh Trail Power Bank',
          desc: 'Shock-resistant dual USB-C fast charging power bank built for multi-day Himalayan treks.',
          price: 3400,
          discount: 5,
          images: ['/src/assets/images/product_trekking_pack_1796036512566.jpg'],
          sku: 'PTG-PB-302',
          stock: 11,
          featured: 1,
          sales: 29,
        },
      ],
    },
    {
      owner: 'Prakash Adhikari',
      email: 'prakash@lalitpurtech.np',
      phone: '9851244556',
      province: 'Bagmati Province',
      district: 'Lalitpur',
      municipality: 'Lalitpur Metropolitan',
      category: 'electronics',
      verified: 'verified',
      plan: 'starter',
      slug: 'pulchowk-gadget-hub',
      name: 'Pulchowk Gadget Hub',
      tagline: 'Genuine Accessories, Audio & Student Tech',
      description: 'Trusted electronics & stationery accessories store in Pulchowk offering genuine chargers, mechanical keyboards, study lamps, and laptop sleeves.',
      logo_url: '',
      cover_url: '',
      address: 'Pulchowk Chowk, Ward 3, Lalitpur',
      hours: '10:00 AM - 8:00 PM',
      theme: 'modern',
      primary: '#1D4ED8',
      accent: '#0F766E',
      featured: 0,
      deliveryFee: 80,
      threshold: 2500,
      products: [
        {
          cat: 'electronics',
          name: '65W GaN Dual USB-C Fast Charger (Nepal Plug)',
          desc: 'Compact GaN wall charger compatible with laptops, tablets, and Android phones with surge protection.',
          price: 2650,
          discount: 8,
          images: [],
          sku: 'PGH-CG-401',
          stock: 28,
          featured: 1,
          sales: 39,
        },
        {
          cat: 'stationery',
          name: 'Lokta Paper Hardcover Studio Sketchbook',
          desc: 'Handmade Nepali Lokta paper journal with 160 acid-free pages for sketching, notes, and journaling.',
          price: 680,
          discount: 0,
          images: ['/src/assets/images/shop_cover_kathmandu_1796036513472.jpg'],
          sku: 'PGH-NB-402',
          stock: 35,
          featured: 0,
          sales: 64,
        },
      ],
    },
    {
      owner: 'Roshni Karki',
      email: 'roshni@chitwanbotanicals.np',
      phone: '9845088776',
      province: 'Bagmati Province',
      district: 'Chitwan',
      municipality: 'Bharatpur Metropolitan',
      category: 'cosmetics',
      verified: 'pending',
      plan: 'free',
      slug: 'chitwan-botanical-care',
      name: 'Chitwan Botanical Care',
      tagline: 'Cold-Pressed Chiuri & Herbal Skincare',
      description: 'Small-batch herbal soaps, lip balms, and body oils formulated in Bharatpur using Nepali Chiuri butter, neem, and Himalayan rosemary.',
      logo_url: '',
      cover_url: '',
      address: 'Narayangarh Main Road, Ward 2, Bharatpur',
      hours: '9:30 AM - 7:30 PM',
      theme: 'minimal',
      primary: '#047857',
      accent: '#D97706',
      featured: 0,
      deliveryFee: 120,
      threshold: 1800,
      products: [
        {
          cat: 'cosmetics',
          name: 'Himalayan Chiuri & Saffron Night Serum (30ml)',
          desc: 'Lightweight botanical facial oil infused with Nepali saffron threads and cold-pressed apricot kernel oil.',
          price: 1450,
          discount: 10,
          images: [],
          sku: 'CBC-SR-501',
          stock: 16,
          featured: 1,
          sales: 21,
        },
        {
          cat: 'cosmetics',
          name: 'Organic Chiuri Butter Lip & Hand Balm Duo',
          desc: 'Deeply nourishing winter skin protection crafted with wild Chiuri butter and beeswax.',
          price: 550,
          discount: 0,
          images: [],
          sku: 'CBC-LB-502',
          stock: 2,
          featured: 0,
          sales: 47,
        },
      ],
    },
  ];

  const shopIds: number[] = [];
  const productIds: { id: number; shopId: number; name: string; price: number; image: string }[] = [];

  for (const s of seededStores) {
    const uRes = insertUser.run(s.owner, s.email, s.phone, makeShowcaseHash(), 'seller', 'active');
    const userId = Number(uRes.lastInsertRowid);
    const selRes = insertSeller.run(
      userId,
      s.province,
      s.district,
      s.municipality,
      s.category,
      s.verified,
      s.plan
    );
    const sellerId = Number(selRes.lastInsertRowid);
    const shRes = insertShop.run(
      sellerId,
      s.slug,
      s.name,
      s.tagline,
      s.description,
      s.logo_url,
      s.cover_url,
      s.phone,
      s.email,
      s.address,
      s.province,
      s.district,
      s.municipality,
      s.hours,
      `https://facebook.com/${s.slug}`,
      `https://instagram.com/${s.slug}`,
      s.phone,
      s.theme,
      s.primary,
      s.accent,
      'grid',
      s.featured,
      s.deliveryFee,
      s.threshold
    );
    const shopId = Number(shRes.lastInsertRowid);
    shopIds.push(shopId);

    for (const p of s.products) {
      const finalPrice = Math.round(p.price * (1 - p.discount / 100));
      const pRes = insertProduct.run(
        shopId,
        p.cat,
        p.name,
        p.desc,
        p.price,
        p.discount,
        finalPrice,
        JSON.stringify(p.images),
        p.sku,
        p.stock,
        1,
        p.featured,
        p.sales
      );
      productIds.push({
        id: Number(pRes.lastInsertRowid),
        shopId,
        name: p.name,
        price: finalPrice,
        image: p.images[0] || '',
      });
    }
  }

  // Seed sample orders & reviews for instant rich tracking & reports
  const insertOrder = db.prepare(
    `INSERT INTO orders (
      order_code, shop_id, customer_name, customer_phone, customer_email,
      province, district, municipality, ward, delivery_address, landmark,
      payment_method, payment_status, payment_reference, subtotal_npr, delivery_fee_npr,
      discount_npr, total_npr, status, delivery_partner, tracking_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`
  );
  const insertOrderItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, product_image, unit_price_npr, quantity, line_total_npr)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertPayment = db.prepare(
    `INSERT INTO payments (payment_code, type, reference_id, shop_id, gateway, amount_npr, status, gateway_ref, created_at)
     VALUES (?, 'order', ?, ?, ?, ?, ?, ?, datetime('now', ?))`
  );
  const insertReview = db.prepare(
    `INSERT INTO reviews (shop_id, product_id, order_code, reviewer_name, rating, comment, status)
     VALUES (?, ?, ?, ?, ?, ?, 'published')`
  );

  const sampleOrders = [
    {
      code: 'DDN-2026-000101',
      prodIdx: 0,
      qty: 1,
      customer: 'Aarav Thapa',
      phone: '9841556677',
      prov: 'Bagmati Province',
      dist: 'Kathmandu',
      muni: 'Kathmandu Metropolitan',
      ward: '10',
      addr: 'New Baneshwor, Shankhamul Marg',
      landmark: 'Near Eyeplex Mall',
      method: 'esewa',
      pStatus: 'paid',
      pRef: 'ESW-994821',
      status: 'Delivered',
      partner: 'Nepal Can Move',
      note: 'Delivered and signed by recipient.',
      daysAgo: '-6 days',
    },
    {
      code: 'DDN-2026-000102',
      prodIdx: 3,
      qty: 1,
      customer: 'Manisha Bhattarai',
      phone: '9849001122',
      prov: 'Bagmati Province',
      dist: 'Lalitpur',
      muni: 'Lalitpur Metropolitan',
      ward: '5',
      addr: 'Jhamsikhel Road',
      landmark: 'Opposite Bakery Cafe',
      method: 'khalti',
      pStatus: 'paid',
      pRef: 'KHL-441209',
      status: 'Out for Delivery',
      partner: 'Pathao Parcel',
      note: 'Rider departed Patan hub at 10:15 AM.',
      daysAgo: '-1 days',
    },
    {
      code: 'DDN-2026-000103',
      prodIdx: 6,
      qty: 2,
      customer: 'Suman Maharjan',
      phone: '9813445566',
      prov: 'Gandaki Province',
      dist: 'Kaski',
      muni: 'Pokhara Metropolitan',
      ward: '8',
      addr: 'Srijana Chowk',
      landmark: 'Beside NIC Asia Bank',
      method: 'cod',
      pStatus: 'pending',
      pRef: '',
      status: 'Confirmed',
      partner: 'Upaya City Cargo',
      note: 'Fresh tea batch packed for dispatch.',
      daysAgo: '0 days',
    },
    {
      code: 'DDN-2026-000104',
      prodIdx: 9,
      qty: 1,
      customer: 'Dipendra Basnet',
      phone: '9852077889',
      prov: 'Bagmati Province',
      dist: 'Kathmandu',
      muni: 'Budhanilkantha',
      ward: '3',
      addr: 'Golfutar Height',
      landmark: 'Near Basketball Court',
      method: 'bank_transfer',
      pStatus: 'paid',
      pRef: 'FONEPAY-77312',
      status: 'Delivered',
      partner: 'Himalayan Courier',
      note: 'Delivered on schedule.',
      daysAgo: '-3 days',
    },
  ];

  for (const o of sampleOrders) {
    const prod = productIds[o.prodIdx];
    if (!prod) continue;
    const subtotal = prod.price * o.qty;
    const fee = subtotal >= 2500 ? 0 : 100;
    const total = subtotal + fee;
    const res = insertOrder.run(
      o.code,
      prod.shopId,
      o.customer,
      o.phone,
      '',
      o.prov,
      o.dist,
      o.muni,
      o.ward,
      o.addr,
      o.landmark,
      o.method,
      o.pStatus,
      o.pRef,
      subtotal,
      fee,
      0,
      total,
      o.status,
      o.partner,
      o.note,
      o.daysAgo
    );
    const orderId = Number(res.lastInsertRowid);
    insertOrderItem.run(orderId, prod.id, prod.name, prod.image, prod.price, o.qty, subtotal);
    insertPayment.run(
      `PAY-${o.code}`,
      o.code,
      prod.shopId,
      o.method,
      total,
      o.pStatus === 'paid' ? 'verified' : 'pending',
      o.pRef,
      o.daysAgo
    );
  }

  if (productIds[0]) {
    insertReview.run(
      productIds[0].shopId,
      productIds[0].id,
      'DDN-2026-000101',
      'Aarav Thapa',
      5,
      'Exceptional Dhaka weave quality and warm cashmere feel. Arrived neatly boxed in Kathmandu the next day.'
    );
  }
  if (productIds[3]) {
    insertReview.run(
      productIds[3].shopId,
      productIds[3].id,
      '',
      'Pooja Tamang',
      5,
      'Authentic Patan craft. The singing bowl resonance lasts a long time and packaging was very secure.'
    );
  }
  if (productIds[6]) {
    insertReview.run(
      productIds[6].shopId,
      productIds[6].id,
      '',
      'Kiran Dahal',
      5,
      'Aroma of the Ilam first flush tea is wonderful. Will order again for family.'
    );
  }
  if (productIds[9]) {
    insertReview.run(
      productIds[9].shopId,
      productIds[9].id,
      'DDN-2026-000104',
      'Dipendra Basnet',
      4,
      'Took the 35L pack on Mardi Himal trek. Very comfortable shoulder straps and weather-resistant.'
    );
  }
}
