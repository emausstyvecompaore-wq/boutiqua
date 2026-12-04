import express from 'express';
import { createMovementInTransaction } from '../utils/movementTx.js';

export function createMovementsRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const {
      type = '',
      search = '',
      startDate = '',
      endDate = '',
      supplierId = '',
      customerId = '',
      limit = '100',
    } = req.query;

    const conditions = [];
    const params = [];

    if (type === 'IN' || type === 'OUT') {
      conditions.push('m.type = ?');
      params.push(type);
    }
    if (String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      conditions.push('(m.reference LIKE ? OR m.reason LIKE ? OR m.note LIKE ? OR s.name LIKE ? OR c.name LIKE ?)');
      params.push(term, term, term, term, term);
    }
    if (startDate) {
      conditions.push('date(m.created_at) >= date(?)');
      params.push(String(startDate));
    }
    if (endDate) {
      conditions.push('date(m.created_at) <= date(?)');
      params.push(String(endDate));
    }
    if (supplierId) {
      conditions.push('m.supplier_id = ?');
      params.push(Number(supplierId));
    }
    if (customerId) {
      conditions.push('m.customer_id = ?');
      params.push(Number(customerId));
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const maxRows = Math.min(Math.max(Number(limit) || 100, 1), 500);

    const movements = db.prepare(`
      SELECT
        m.*,
        s.name AS supplier_name,
        c.name AS customer_name,
        COUNT(i.id) AS item_count,
        COALESCE(SUM(i.quantity), 0) AS total_qty
      FROM stock_movements m
      LEFT JOIN suppliers s ON s.id = m.supplier_id
      LEFT JOIN customers c ON c.id = m.customer_id
      LEFT JOIN stock_movement_items i ON i.movement_id = m.id
      ${where}
      GROUP BY m.id
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ?
    `).all(...params, maxRows);

    res.json({ movements });
  });

  router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    const movement = db.prepare(`
      SELECT
        m.*,
        s.name AS supplier_name, s.phone AS supplier_phone, s.address AS supplier_address,
        c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address
      FROM stock_movements m
      LEFT JOIN suppliers s ON s.id = m.supplier_id
      LEFT JOIN customers c ON c.id = m.customer_id
      WHERE m.id = ?
    `).get(id);

    if (!movement) {
      return res.status(404).json({ error: 'Bon de mouvement introuvable.' });
    }

    const items = db.prepare(`
      SELECT
        i.*,
        p.name AS product_name,
        p.sku AS product_sku,
        p.barcode AS product_barcode,
        p.unit AS product_unit
      FROM stock_movement_items i
      JOIN products p ON p.id = i.product_id
      WHERE i.movement_id = ?
      ORDER BY i.id ASC
    `).all(id);

    const shop = db.prepare(`
      SELECT shop_name, shop_phone, shop_address, shop_email, currency
      FROM admin_settings WHERE id = 1
    `).get();

    return res.json({ movement, items, shop });
  });

  router.post('/', (req, res) => {
    const { type, reason, supplier_id, customer_id, note, items } = req.body || {};

    db.exec('BEGIN IMMEDIATE');
    try {
      const movementId = createMovementInTransaction(db, {
        type,
        reason,
        supplierId: supplier_id,
        customerId: customer_id,
        note,
        items,
      });
      db.exec('COMMIT');

      const movement = db.prepare(`
        SELECT m.*, s.name AS supplier_name, c.name AS customer_name
        FROM stock_movements m
        LEFT JOIN suppliers s ON s.id = m.supplier_id
        LEFT JOIN customers c ON c.id = m.customer_id
        WHERE m.id = ?
      `).get(movementId);

      return res.status(201).json({ movement });
    } catch (err) {
      db.exec('ROLLBACK');
      if (err.status) {
        return res.status(err.status).json({ error: err.message });
      }
      throw err;
    }
  });

  return router;
}
