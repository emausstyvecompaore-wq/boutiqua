import express from 'express';

function buildPartnerCrud(db, tableName, movementFkColumn, label) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const search = String(req.query.search || '').trim();
    const where = search ? 'WHERE p.name LIKE ? OR p.phone LIKE ? OR p.email LIKE ?' : '';
    const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];

    const rows = db.prepare(`
      SELECT
        p.*,
        COUNT(m.id) AS movement_count,
        COALESCE(SUM(m.total_amount), 0) AS total_amount
      FROM ${tableName} p
      LEFT JOIN stock_movements m ON m.${movementFkColumn} = p.id
      ${where}
      GROUP BY p.id
      ORDER BY p.name COLLATE NOCASE ASC
    `).all(...params);

    res.json({ items: rows });
  });

  router.post('/', (req, res) => {
    const { name, phone = '', email = '', address = '', notes = '' } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: `Le nom du ${label} est requis.` });
    }

    const info = db.prepare(`
      INSERT INTO ${tableName} (name, phone, email, address, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      cleanName,
      String(phone || '').trim(),
      String(email || '').trim(),
      String(address || '').trim(),
      String(notes || '').trim(),
    );

    const item = db.prepare(`SELECT * FROM ${tableName} WHERE id = ?`).get(info.lastInsertRowid);
    return res.status(201).json({ item });
  });

  router.put('/:id', (req, res) => {
    const id = Number(req.params.id);
    const { name, phone = '', email = '', address = '', notes = '' } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: `Le nom du ${label} est requis.` });
    }

    const info = db.prepare(`
      UPDATE ${tableName}
      SET name = ?, phone = ?, email = ?, address = ?, notes = ?
      WHERE id = ?
    `).run(
      cleanName,
      String(phone || '').trim(),
      String(email || '').trim(),
      String(address || '').trim(),
      String(notes || '').trim(),
      id,
    );

    if (info.changes === 0) {
      return res.status(404).json({ error: `${label} introuvable.` });
    }

    const item = db.prepare(`SELECT * FROM ${tableName} WHERE id = ?`).get(id);
    return res.json({ item });
  });

  router.delete('/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare(`DELETE FROM ${tableName} WHERE id = ?`).run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: `${label} introuvable.` });
    }
    return res.json({ message: `${label} supprimé.` });
  });

  return router;
}

export function createPartnersRouter(db) {
  const router = express.Router();
  router.use('/suppliers', buildPartnerCrud(db, 'suppliers', 'supplier_id', 'fournisseur'));
  router.use('/customers', buildPartnerCrud(db, 'customers', 'customer_id', 'client'));
  return router;
}
