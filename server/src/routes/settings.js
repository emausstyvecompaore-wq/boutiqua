import express from 'express';

export function createSettingsRouter(db) {
  const router = express.Router();

  router.get('/', (_req, res) => {
    const settings = db.prepare(`
      SELECT username, shop_name, shop_phone, shop_address, shop_email, currency, default_min_stock, updated_at
      FROM admin_settings WHERE id = 1
    `).get();
    res.json({ settings });
  });

  router.put('/', (req, res) => {
    const {
      shop_name,
      shop_phone = '',
      shop_address = '',
      shop_email = '',
      currency = 'FCFA',
      default_min_stock = 5,
    } = req.body || {};

    const cleanShopName = String(shop_name || '').trim();
    if (!cleanShopName) {
      return res.status(400).json({ error: 'Le nom de la boutique est requis.' });
    }
    const minStock = Math.max(0, Math.round(Number(default_min_stock) || 0));

    db.prepare(`
      UPDATE admin_settings
      SET shop_name = ?, shop_phone = ?, shop_address = ?, shop_email = ?,
          currency = ?, default_min_stock = ?, updated_at = datetime('now', 'localtime')
      WHERE id = 1
    `).run(
      cleanShopName,
      String(shop_phone || '').trim(),
      String(shop_address || '').trim(),
      String(shop_email || '').trim(),
      String(currency || 'FCFA').trim() || 'FCFA',
      minStock,
    );

    const settings = db.prepare(`
      SELECT username, shop_name, shop_phone, shop_address, shop_email, currency, default_min_stock, updated_at
      FROM admin_settings WHERE id = 1
    `).get();

    return res.json({ settings });
  });

  router.post('/clear-data', (_req, res) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('DELETE FROM stock_movement_items');
      db.exec('DELETE FROM stock_movements');
      db.exec('DELETE FROM products');
      db.exec('DELETE FROM categories');
      db.exec('DELETE FROM suppliers');
      db.exec('DELETE FROM customers');
      db.exec('COMMIT');
      return res.json({ message: 'Toutes les données métier ont été vidées.' });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  return router;
}
