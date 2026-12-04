import crypto from 'node:crypto';

export function buildMovementReference(type) {
  const prefix = type === 'IN' ? 'ENT' : 'SOR';
  const now = new Date();
  const datePart = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

export function createMovementInTransaction(db, {
  type,
  reason,
  supplierId = null,
  customerId = null,
  note = '',
  items,
  createdAt = null,
}) {
  if (type !== 'IN' && type !== 'OUT') {
    const err = new Error('Type de mouvement invalide (IN ou OUT requis).');
    err.status = 400;
    throw err;
  }
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('Ajoutez au moins un produit au bon.');
    err.status = 400;
    throw err;
  }

  const normalizedItems = [];
  const requestedTotalsByProduct = new Map();

  for (const raw of items) {
    const productId = Number(raw.product_id);
    const quantity = Number(raw.quantity);
    const unitPrice = Number(raw.unit_price ?? 0);

    if (!Number.isInteger(productId) || productId <= 0) {
      const err = new Error('Produit invalide dans le bon.');
      err.status = 400;
      throw err;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      const err = new Error('La quantité de chaque article doit être un entier positif.');
      err.status = 400;
      throw err;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      const err = new Error('Le prix unitaire ne peut pas être négatif.');
      err.status = 400;
      throw err;
    }

    const roundedPrice = Math.round(unitPrice);
    normalizedItems.push({
      productId,
      quantity,
      unitPrice: roundedPrice,
      subtotal: quantity * roundedPrice,
    });
    requestedTotalsByProduct.set(
      productId,
      (requestedTotalsByProduct.get(productId) || 0) + quantity,
    );
  }

  const selectProd = db.prepare('SELECT id, name, sku, stock_qty FROM products WHERE id = ?');
  const updateStock = db.prepare(`
    UPDATE products
    SET stock_qty = ?, updated_at = datetime('now', 'localtime')
    WHERE id = ?
  `);

  for (const [productId, totalQty] of requestedTotalsByProduct.entries()) {
    const prod = selectProd.get(productId);
    if (!prod) {
      const err = new Error(`Produit #${productId} introuvable.`);
      err.status = 404;
      throw err;
    }
    if (type === 'OUT' && prod.stock_qty < totalQty) {
      const err = new Error(
        `Stock insuffisant pour "${prod.name}" (${prod.sku}) : disponible ${prod.stock_qty}, demandé ${totalQty}.`,
      );
      err.status = 400;
      throw err;
    }
  }

  const totalAmount = normalizedItems.reduce((sum, item) => sum + item.subtotal, 0);
  const reference = buildMovementReference(type);
  const cleanReason = String(reason || (type === 'IN' ? 'Achat fournisseur' : 'Vente')).trim();
  const cleanNote = String(note || '').trim();

  const insertMov = createdAt
    ? db.prepare(`
        INSERT INTO stock_movements (reference, type, reason, supplier_id, customer_id, total_amount, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
    : db.prepare(`
        INSERT INTO stock_movements (reference, type, reason, supplier_id, customer_id, total_amount, note)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

  const movArgs = [
    reference,
    type,
    cleanReason,
    type === 'IN' && supplierId ? Number(supplierId) : null,
    type === 'OUT' && customerId ? Number(customerId) : null,
    totalAmount,
    cleanNote,
  ];
  if (createdAt) movArgs.push(createdAt);

  const movementId = insertMov.run(...movArgs).lastInsertRowid;

  const insertItem = db.prepare(`
    INSERT INTO stock_movement_items (movement_id, product_id, quantity, unit_price, subtotal)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const item of normalizedItems) {
    insertItem.run(movementId, item.productId, item.quantity, item.unitPrice, item.subtotal);
  }

  for (const [productId, totalQty] of requestedTotalsByProduct.entries()) {
    const prod = selectProd.get(productId);
    const nextQty = type === 'IN' ? prod.stock_qty + totalQty : prod.stock_qty - totalQty;
    updateStock.run(nextQty, productId);
  }

  return movementId;
}
