import express from 'express';
import { generateBarcodeValue } from '../db.js';
import { createMovementInTransaction } from '../utils/movementTx.js';

export function createProductsRouter(db) {
  const router = express.Router();

  // --- Catégories ---
  router.get('/categories', (_req, res) => {
    const rows = db.prepare(`
      SELECT c.*, COUNT(p.id) AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name COLLATE NOCASE ASC
    `).all();
    res.json({ categories: rows });
  });

  router.post('/categories', (req, res) => {
    const { name, color = '#2563eb', description = '' } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: 'Le nom de la catégorie est requis.' });
    }
    try {
      const info = db.prepare('INSERT INTO categories (name, color, description) VALUES (?, ?, ?)').run(
        cleanName,
        String(color || '#2563eb').trim(),
        String(description || '').trim(),
      );
      const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
      return res.status(201).json({ category });
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return res.status(409).json({ error: 'Une catégorie avec ce nom existe déjà.' });
      }
      throw err;
    }
  });

  router.put('/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const { name, color = '#2563eb', description = '' } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: 'Le nom de la catégorie est requis.' });
    }
    try {
      const info = db.prepare('UPDATE categories SET name = ?, color = ?, description = ? WHERE id = ?').run(
        cleanName,
        String(color || '#2563eb').trim(),
        String(description || '').trim(),
        id,
      );
      if (info.changes === 0) {
        return res.status(404).json({ error: 'Catégorie introuvable.' });
      }
      const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
      return res.json({ category });
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return res.status(409).json({ error: 'Une catégorie avec ce nom existe déjà.' });
      }
      throw err;
    }
  });

  router.delete('/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Catégorie introuvable.' });
    }
    return res.json({ message: 'Catégorie supprimée.' });
  });

  // --- Produits ---
  router.get('/products', (req, res) => {
    const { search = '', categoryId = '', status = 'all' } = req.query;
    const conditions = [];
    const params = [];

    if (String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      conditions.push('(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)');
      params.push(term, term, term);
    }

    if (categoryId) {
      conditions.push('p.category_id = ?');
      params.push(Number(categoryId));
    }

    if (status === 'out') {
      conditions.push('p.stock_qty = 0');
    } else if (status === 'low') {
      conditions.push('p.stock_qty > 0 AND p.stock_qty <= p.min_stock_alert');
    } else if (status === 'alert') {
      conditions.push('p.stock_qty <= p.min_stock_alert');
    } else if (status === 'ok') {
      conditions.push('p.stock_qty > p.min_stock_alert');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const products = db.prepare(`
      SELECT
        p.*,
        c.name AS category_name,
        c.color AS category_color
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ${where}
      ORDER BY p.name COLLATE NOCASE ASC
    `).all(...params);

    res.json({ products });
  });

  router.get('/products/lookup/:code', (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!code) {
      return res.status(400).json({ error: 'Code SKU ou code-barres requis.' });
    }
    const product = db.prepare(`
      SELECT p.*, c.name AS category_name, c.color AS category_color
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE LOWER(p.barcode) = LOWER(?) OR LOWER(p.sku) = LOWER(?)
      LIMIT 1
    `).get(code, code);

    if (!product) {
      return res.status(404).json({ error: `Aucun produit trouvé pour le code "${code}".` });
    }
    return res.json({ product });
  });

  router.post('/products', (req, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Le nom du produit est requis.' });
    }

    const purchasePrice = Math.round(Number(body.purchase_price ?? 0));
    const salePrice = Math.round(Number(body.sale_price ?? 0));
    const minStockAlert = Math.round(Number(body.min_stock_alert ?? 5));
    const initialStock = Math.round(Number(body.initial_stock ?? 0));

    if (purchasePrice < 0 || salePrice < 0 || minStockAlert < 0 || initialStock < 0) {
      return res.status(400).json({ error: 'Les prix, seuils et quantités ne peuvent pas être négatifs.' });
    }

    const nextSeq = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM products').get().next_id) || 1;
    const sku = String(body.sku || '').trim() || `PRD-${String(nextSeq).padStart(4, '0')}`;
    const barcode = String(body.barcode || '').trim() || generateBarcodeValue(nextSeq + 100);
    const categoryId = body.category_id ? Number(body.category_id) : null;
    const unit = String(body.unit || 'Unité').trim() || 'Unité';
    const notes = String(body.notes || '').trim();

    db.exec('BEGIN IMMEDIATE');
    try {
      const info = db.prepare(`
        INSERT INTO products (sku, barcode, name, category_id, unit, purchase_price, sale_price, stock_qty, min_stock_alert, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `).run(sku, barcode, name, categoryId, unit, purchasePrice, salePrice, minStockAlert, notes);

      const productId = info.lastInsertRowid;

      if (initialStock > 0) {
        createMovementInTransaction(db, {
          type: 'IN',
          reason: 'Stock initial',
          note: `Initialisation du produit ${name}`,
          items: [{ product_id: Number(productId), quantity: initialStock, unit_price: purchasePrice }],
        });
      }

      db.exec('COMMIT');

      const product = db.prepare(`
        SELECT p.*, c.name AS category_name, c.color AS category_color
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `).get(productId);
      return res.status(201).json({ product });
    } catch (err) {
      db.exec('ROLLBACK');
      if (String(err.message).includes('UNIQUE')) {
        return res.status(409).json({ error: 'Ce SKU ou code-barres est déjà utilisé par un autre produit.' });
      }
      if (err.status) {
        return res.status(err.status).json({ error: err.message });
      }
      throw err;
    }
  });

  router.put('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Produit introuvable.' });
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const sku = String(body.sku ?? existing.sku).trim();
    const barcode = String(body.barcode ?? existing.barcode ?? '').trim() || null;
    const categoryId = body.category_id === '' || body.category_id === null
      ? null
      : Number(body.category_id ?? existing.category_id);
    const unit = String(body.unit ?? existing.unit).trim() || 'Unité';
    const purchasePrice = Math.round(Number(body.purchase_price ?? existing.purchase_price));
    const salePrice = Math.round(Number(body.sale_price ?? existing.sale_price));
    const minStockAlert = Math.round(Number(body.min_stock_alert ?? existing.min_stock_alert));
    const notes = String(body.notes ?? existing.notes).trim();

    if (!name || !sku) {
      return res.status(400).json({ error: 'Le nom et le SKU du produit sont requis.' });
    }
    if (purchasePrice < 0 || salePrice < 0 || minStockAlert < 0) {
      return res.status(400).json({ error: 'Les prix et le seuil d\'alerte ne peuvent pas être négatifs.' });
    }

    try {
      db.prepare(`
        UPDATE products
        SET sku = ?, barcode = ?, name = ?, category_id = ?, unit = ?,
            purchase_price = ?, sale_price = ?, min_stock_alert = ?, notes = ?,
            updated_at = datetime('now', 'localtime')
        WHERE id = ?
      `).run(sku, barcode, name, categoryId, unit, purchasePrice, salePrice, minStockAlert, notes, id);

      const product = db.prepare(`
        SELECT p.*, c.name AS category_name, c.color AS category_color
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `).get(id);
      return res.json({ product });
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return res.status(409).json({ error: 'Ce SKU ou code-barres est déjà utilisé par un autre produit.' });
      }
      throw err;
    }
  });

  router.delete('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    try {
      const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
      if (info.changes === 0) {
        return res.status(404).json({ error: 'Produit introuvable.' });
      }
      return res.json({ message: 'Produit supprimé.' });
    } catch (err) {
      if (String(err.message).includes('FOREIGN KEY')) {
        return res.status(409).json({
          error: 'Impossible de supprimer ce produit car il figure déjà dans des bons d\'entrée ou de sortie.',
        });
      }
      throw err;
    }
  });

  return router;
}
