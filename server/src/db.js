import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.resolve(__dirname, '../data/stock.db');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function generateBarcodeValue(seedNum) {
  const base = String(200000000000 + (seedNum % 999999999)).padStart(12, '0');
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(base[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${base}${checkDigit}`;
}

export function initDb(dbPath = process.env.DB_PATH || defaultDbPath, { seed = true } = {}) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      token_secret TEXT NOT NULL,
      shop_name TEXT NOT NULL DEFAULT 'Ma Boutique',
      shop_phone TEXT NOT NULL DEFAULT '',
      shop_address TEXT NOT NULL DEFAULT '',
      shop_email TEXT NOT NULL DEFAULT '',
      currency TEXT NOT NULL DEFAULT 'FCFA',
      default_min_stock INTEGER NOT NULL DEFAULT 5,
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL DEFAULT '#2563eb',
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      barcode TEXT UNIQUE,
      name TEXT NOT NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      unit TEXT NOT NULL DEFAULT 'Unité',
      purchase_price INTEGER NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
      sale_price INTEGER NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
      stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
      min_stock_alert INTEGER NOT NULL DEFAULT 5 CHECK (min_stock_alert >= 0),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('IN', 'OUT')),
      reason TEXT NOT NULL,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS stock_movement_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      movement_id INTEGER NOT NULL REFERENCES stock_movements(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
      subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0)
    );

    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_movements_type_date ON stock_movements(type, created_at);
    CREATE INDEX IF NOT EXISTS idx_movement_items_mov ON stock_movement_items(movement_id);
  `);

  const existingAdmin = db.prepare('SELECT id FROM admin_settings WHERE id = 1').get();
  if (!existingAdmin) {
    const tokenSecret = crypto.randomBytes(32).toString('hex');
    db.prepare(`
      INSERT INTO admin_settings (
        id, username, password_hash, token_secret,
        shop_name, shop_phone, shop_address, shop_email, currency, default_min_stock
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'admin',
      hashPassword('admin123'),
      tokenSecret,
      'Boutique Centrale',
      '+226 70 00 00 00',
      'Avenue Kwamé Nkrumah, Ouagadougou',
      'contact@boutique-centrale.local',
      'FCFA',
      5,
    );

    if (seed) {
      seedDemoData(db);
    }
  }

  return db;
}

export function seedDemoData(db) {
  const catCount = db.prepare('SELECT COUNT(*) AS count FROM categories').get().count;
  if (catCount > 0) return;

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertCat = db.prepare('INSERT INTO categories (name, color, description) VALUES (?, ?, ?)');
    const catAlim = insertCat.run('Alimentation', '#16a34a', 'Denrées et produits alimentaires').lastInsertRowid;
    const catBoissons = insertCat.run('Boissons', '#0284c7', 'Eaux, jus et boissons gazeuses').lastInsertRowid;
    const catHygiene = insertCat.run('Hygiène & Entretien', '#9333ea', 'Savons, détergents et soins').lastInsertRowid;
    const catElec = insertCat.run('Accessoires Électro', '#ea580c', 'Câbles, chargeurs et piles').lastInsertRowid;

    const insertSup = db.prepare('INSERT INTO suppliers (name, phone, email, address) VALUES (?, ?, ?, ?)');
    const sup1 = insertSup.run('Grossiste Faso Distribution', '+226 70 11 22 33', 'commandes@fasodistrib.bf', 'Zone Industrielle Kossodo').lastInsertRowid;
    const sup2 = insertSup.run('Sodibo Boissons SA', '+226 70 44 55 66', 'ventes@sodibo.bf', 'Boulevard Charles de Gaulle').lastInsertRowid;

    const insertCust = db.prepare('INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)');
    const cust1 = insertCust.run('Client Comptoir', '', '', 'Vente directe en boutique').lastInsertRowid;
    const cust2 = insertCust.run('Mme Aminata Sawadogo', '+226 76 88 99 00', '', 'Quartier Patte d\'Oie').lastInsertRowid;

    const insertProd = db.prepare(`
      INSERT INTO products (sku, barcode, name, category_id, unit, purchase_price, sale_price, stock_qty, min_stock_alert, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const p1 = insertProd.run('PRD-0001', generateBarcodeValue(101), 'Riz Parfumé 25 kg', catAlim, 'Sac', 13500, 15500, 18, 5, 'Sac standard 25 kg').lastInsertRowid;
    const p2 = insertProd.run('PRD-0002', generateBarcodeValue(102), 'Huile Végétale 5L', catAlim, 'Bidon', 5200, 6250, 4, 6, 'Seuil alerte bientôt atteint').lastInsertRowid;
    const p3 = insertProd.run('PRD-0003', generateBarcodeValue(103), 'Eau Minérale Pack 12x1.5L', catBoissons, 'Pack', 2400, 3000, 25, 8, '').lastInsertRowid;
    const p4 = insertProd.run('PRD-0004', generateBarcodeValue(104), 'Jus d\'Ananas 1L', catBoissons, 'Bouteille', 750, 1000, 0, 10, 'Rupture de stock').lastInsertRowid;
    const p5 = insertProd.run('PRD-0005', generateBarcodeValue(105), 'Savon Liquide Multi-Usages 1L', catHygiene, 'Flacon', 1200, 1750, 14, 5, '').lastInsertRowid;
    const p6 = insertProd.run('PRD-0006', generateBarcodeValue(106), 'Câble USB-C Rapide 1m', catElec, 'Pièce', 1500, 2500, 3, 5, '').lastInsertRowid;

    const insertMov = db.prepare(`
      INSERT INTO stock_movements (reference, type, reason, supplier_id, customer_id, total_amount, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertItem = db.prepare(`
      INSERT INTO stock_movement_items (movement_id, product_id, quantity, unit_price, subtotal)
      VALUES (?, ?, ?, ?, ?)
    `);

    const now = new Date();
    const fmtDate = (daysAgo) => {
      const d = new Date(now.getTime() - daysAgo * 86400000);
      return d.toISOString().slice(0, 19).replace('T', ' ');
    };

    const m1 = insertMov.run('ENT-DEMO-0001', 'IN', 'Achat fournisseur', sup1, null, 326000, 'Réception stock initial alimentation', fmtDate(4)).lastInsertRowid;
    insertItem.run(m1, p1, 20, 13500, 270000);
    insertItem.run(m1, p2, 8, 5200, 41600);
    insertItem.run(m1, p5, 12, 1200, 14400);

    const m2 = insertMov.run('ENT-DEMO-0002', 'IN', 'Achat fournisseur', sup2, null, 72000, 'Approvisionnement boissons', fmtDate(2)).lastInsertRowid;
    insertItem.run(m2, p3, 30, 2400, 72000);

    const m3 = insertMov.run('SOR-DEMO-0001', 'OUT', 'Vente', null, cust2, 56000, 'Commande client boutique', fmtDate(1)).lastInsertRowid;
    insertItem.run(m3, p1, 2, 15500, 31000);
    insertItem.run(m3, p2, 4, 6250, 25000);

    const m4 = insertMov.run('SOR-DEMO-0002', 'OUT', 'Vente', null, cust1, 15000, 'Vente comptoir journée', fmtDate(0)).lastInsertRowid;
    insertItem.run(m4, p3, 5, 3000, 15000);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
