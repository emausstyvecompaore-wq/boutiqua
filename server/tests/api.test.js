import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import http from 'node:http';
import { initDb } from '../src/db.js';
import { createApp } from '../src/app.js';

function request(app, method, url, { token, body } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = {};

    const payload = body !== undefined ? JSON.stringify(body) : null;
    if (payload) {
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(payload));
    }
    if (token) {
      req.headers.authorization = `Bearer ${token}`;
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const outStream = new PassThrough();
    outStream.on('data', (chunk) => chunks.push(chunk));
    res.assignSocket(outStream);

    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const headerEnd = raw.indexOf('\r\n\r\n');
      const bodyStr = headerEnd >= 0 ? raw.slice(headerEnd + 4) : raw;
      let parsed = null;
      try {
        parsed = bodyStr ? JSON.parse(bodyStr) : null;
      } catch {
        parsed = bodyStr;
      }
      resolve({ status: res.statusCode, body: parsed });
    });

    res.on('error', reject);
    app(req, res);

    if (payload) {
      req.push(payload);
    }
    req.push(null);
  });
}

describe('API Gestion de Stock', () => {
  let db;
  let app;
  let token;

  before(() => {
    db = initDb(':memory:', { seed: false });
    app = createApp(db);
  });

  after(() => {
    db.close();
  });

  it('refuse les routes protégées sans jeton et permet la connexion admin', async () => {
    const unauth = await request(app, 'GET', '/api/products');
    assert.equal(unauth.status, 401);

    const badLogin = await request(app, 'POST', '/api/auth/login', {
      body: { username: 'admin', password: 'wrong' },
    });
    assert.equal(badLogin.status, 401);

    const okLogin = await request(app, 'POST', '/api/auth/login', {
      body: { username: 'admin', password: 'admin123' },
    });
    assert.equal(okLogin.status, 200);
    assert.ok(okLogin.body.token);
    token = okLogin.body.token;
  });

  it('crée un produit avec stock initial et génère une entrée associée', async () => {
    const catRes = await request(app, 'POST', '/api/categories', {
      token,
      body: { name: 'Boissons', color: '#0284c7' },
    });
    assert.equal(catRes.status, 201);

    const prodRes = await request(app, 'POST', '/api/products', {
      token,
      body: {
        name: 'Eau Minérale 1.5L',
        category_id: catRes.body.category.id,
        unit: 'Pack',
        purchase_price: 2000,
        sale_price: 2500,
        min_stock_alert: 5,
        initial_stock: 10,
      },
    });
    assert.equal(prodRes.status, 201);
    assert.equal(prodRes.body.product.stock_qty, 10);
    assert.ok(prodRes.body.product.sku);
    assert.ok(prodRes.body.product.barcode);

    const lookup = await request(
      app,
      'GET',
      `/api/products/lookup/${encodeURIComponent(prodRes.body.product.barcode)}`,
      { token },
    );
    assert.equal(lookup.status, 200);
    assert.equal(lookup.body.product.id, prodRes.body.product.id);
  });

  it('gère les entrées et sorties transactionnelles et bloque les sorties supérieures au stock', async () => {
    const prodsRes = await request(app, 'GET', '/api/products', { token });
    const product = prodsRes.body.products[0];

    const supRes = await request(app, 'POST', '/api/suppliers', {
      token,
      body: { name: 'Fournisseur Test', phone: '70000001' },
    });
    assert.equal(supRes.status, 201);

    const custRes = await request(app, 'POST', '/api/customers', {
      token,
      body: { name: 'Client Test', phone: '70000002' },
    });
    assert.equal(custRes.status, 201);

    // Entrée +5 => stock passe de 10 à 15
    const inRes = await request(app, 'POST', '/api/movements', {
      token,
      body: {
        type: 'IN',
        reason: 'Achat fournisseur',
        supplier_id: supRes.body.item.id,
        items: [{ product_id: product.id, quantity: 5, unit_price: 2000 }],
      },
    });
    assert.equal(inRes.status, 201);
    assert.equal(inRes.body.movement.total_amount, 10000);

    // Sortie excessive (20 > 15) => doit échouer et laisser stock à 15
    const badOut = await request(app, 'POST', '/api/movements', {
      token,
      body: {
        type: 'OUT',
        reason: 'Vente',
        customer_id: custRes.body.item.id,
        items: [{ product_id: product.id, quantity: 20, unit_price: 2500 }],
      },
    });
    assert.equal(badOut.status, 400);

    // Sortie valide (12 <= 15) => stock passe à 3 (<= min_stock_alert 5 => alerte)
    const okOut = await request(app, 'POST', '/api/movements', {
      token,
      body: {
        type: 'OUT',
        reason: 'Vente',
        customer_id: custRes.body.item.id,
        items: [{ product_id: product.id, quantity: 12, unit_price: 2500 }],
      },
    });
    assert.equal(okOut.status, 201);
    assert.equal(okOut.body.movement.total_amount, 30000);

    const dashRes = await request(app, 'GET', '/api/dashboard?days=30', { token });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.body.kpis.totalUnits, 3);
    assert.equal(dashRes.body.kpis.lowStockCount, 1);
    assert.equal(dashRes.body.alerts.length, 1);
    assert.equal(dashRes.body.topOutProducts.length, 1);

    // Un produit mouvementé ne peut pas être supprimé (intégrité historique)
    const delRes = await request(app, 'DELETE', `/api/products/${product.id}`, { token });
    assert.equal(delRes.status, 409);
  });

  it('lit et met à jour les paramètres boutique et sert le frontend compilé', async () => {
    const getSet = await request(app, 'GET', '/api/settings', { token });
    assert.equal(getSet.status, 200);
    assert.equal(getSet.body.settings.currency, 'FCFA');

    const updSet = await request(app, 'PUT', '/api/settings', {
      token,
      body: {
        shop_name: 'Boutique Test',
        shop_phone: '+226 70 99 88 77',
        currency: 'FCFA',
        default_min_stock: 10,
      },
    });
    assert.equal(updSet.status, 200);
    assert.equal(updSet.body.settings.shop_name, 'Boutique Test');

    const indexRes = await request(app, 'GET', '/');
    assert.equal(indexRes.status, 200);
    assert.match(String(indexRes.body), /<!doctype html>/i);
  });
});
