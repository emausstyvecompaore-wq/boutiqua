import express from 'express';

export function createDashboardRouter(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const daysParam = Number(req.query.days) || 30;
    const days = [7, 30, 90, 365].includes(daysParam) ? daysParam : 30;

    const productStats = db.prepare(`
      SELECT
        COUNT(*) AS totalProducts,
        COALESCE(SUM(stock_qty), 0) AS totalUnits,
        COALESCE(SUM(stock_qty * purchase_price), 0) AS stockPurchaseValue,
        COALESCE(SUM(stock_qty * sale_price), 0) AS stockSaleValue,
        COALESCE(SUM(CASE WHEN stock_qty = 0 THEN 1 ELSE 0 END), 0) AS outOfStockCount,
        COALESCE(SUM(CASE WHEN stock_qty > 0 AND stock_qty <= min_stock_alert THEN 1 ELSE 0 END), 0) AS lowStockCount
      FROM products
    `).get();

    const monthMovements = db.prepare(`
      SELECT
        type,
        COUNT(*) AS count,
        COALESCE(SUM(total_amount), 0) AS amount
      FROM stock_movements
      WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now', 'localtime')
      GROUP BY type
    `).all();

    const inMonth = monthMovements.find((r) => r.type === 'IN') || { count: 0, amount: 0 };
    const outMonth = monthMovements.find((r) => r.type === 'OUT') || { count: 0, amount: 0 };

    const groupByMonth = days === 365;
    const rawSeries = groupByMonth
      ? db.prepare(`
          SELECT
            strftime('%Y-%m', m.created_at) AS period,
            m.type AS type,
            COALESCE(SUM(m.total_amount), 0) AS amount,
            COALESCE(SUM(i.quantity), 0) AS qty
          FROM stock_movements m
          LEFT JOIN stock_movement_items i ON i.movement_id = m.id
          WHERE m.created_at >= date('now', 'localtime', '-365 days')
          GROUP BY period, m.type
          ORDER BY period ASC
        `).all()
      : db.prepare(`
          SELECT
            date(m.created_at) AS period,
            m.type AS type,
            COALESCE(SUM(m.total_amount), 0) AS amount,
            COALESCE(SUM(i.quantity), 0) AS qty
          FROM stock_movements m
          LEFT JOIN stock_movement_items i ON i.movement_id = m.id
          WHERE date(m.created_at) >= date('now', 'localtime', ?)
          GROUP BY period, m.type
          ORDER BY period ASC
        `).all(`-${days - 1} days`);

    const seriesMap = new Map();
    const now = new Date();
    if (groupByMonth) {
      for (let i = 11; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        seriesMap.set(key, {
          date: key,
          label: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
          inAmount: 0,
          outAmount: 0,
          inQty: 0,
          outQty: 0,
        });
      }
    } else {
      for (let i = days - 1; i >= 0; i -= 1) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = [
          d.getFullYear(),
          String(d.getMonth() + 1).padStart(2, '0'),
          String(d.getDate()).padStart(2, '0'),
        ].join('-');
        seriesMap.set(key, {
          date: key,
          label: d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
          inAmount: 0,
          outAmount: 0,
          inQty: 0,
          outQty: 0,
        });
      }
    }

    for (const row of rawSeries) {
      const bucket = seriesMap.get(row.period);
      if (!bucket) continue;
      if (row.type === 'IN') {
        bucket.inAmount = row.amount;
        bucket.inQty = row.qty;
      } else {
        bucket.outAmount = row.amount;
        bucket.outQty = row.qty;
      }
    }

    const alerts = db.prepare(`
      SELECT p.*, c.name AS category_name, c.color AS category_color
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.stock_qty <= p.min_stock_alert
      ORDER BY p.stock_qty ASC, p.name ASC
      LIMIT 12
    `).all();

    const recentMovements = db.prepare(`
      SELECT
        m.*,
        s.name AS supplier_name,
        c.name AS customer_name,
        COUNT(i.id) AS item_count
      FROM stock_movements m
      LEFT JOIN suppliers s ON s.id = m.supplier_id
      LEFT JOIN customers c ON c.id = m.customer_id
      LEFT JOIN stock_movement_items i ON i.movement_id = m.id
      GROUP BY m.id
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT 8
    `).all();

    const topOutProducts = db.prepare(`
      SELECT
        p.id,
        p.name,
        p.sku,
        p.unit,
        SUM(i.quantity) AS total_out_qty,
        SUM(i.subtotal) AS total_out_amount
      FROM stock_movement_items i
      JOIN stock_movements m ON m.id = i.movement_id
      JOIN products p ON p.id = i.product_id
      WHERE m.type = 'OUT'
        AND date(m.created_at) >= date('now', 'localtime', ?)
      GROUP BY p.id
      ORDER BY total_out_qty DESC
      LIMIT 5
    `).all(`-${days - 1} days`);

    res.json({
      kpis: {
        ...productStats,
        monthInCount: inMonth.count,
        monthInAmount: inMonth.amount,
        monthOutCount: outMonth.count,
        monthOutAmount: outMonth.amount,
      },
      chartSeries: Array.from(seriesMap.values()),
      alerts,
      recentMovements,
      topOutProducts,
    });
  });

  return router;
}
