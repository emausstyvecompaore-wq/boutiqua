import express from 'express';
import { hashPassword, verifyPassword } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

export function createAuthRouter(db) {
  const router = express.Router();

  router.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
    }

    const admin = db.prepare(`
      SELECT id, username, password_hash, token_secret, shop_name, shop_phone, shop_address, shop_email, currency, default_min_stock
      FROM admin_settings WHERE id = 1
    `).get();

    if (!admin || admin.username !== String(username).trim() || !verifyPassword(String(password), admin.password_hash)) {
      return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
    }

    const token = signToken({ sub: admin.id, username: admin.username }, admin.token_secret);
    return res.json({
      token,
      admin: {
        username: admin.username,
        shop_name: admin.shop_name,
        shop_phone: admin.shop_phone,
        shop_address: admin.shop_address,
        shop_email: admin.shop_email,
        currency: admin.currency,
        default_min_stock: admin.default_min_stock,
      },
    });
  });

  router.get('/me', requireAuth(db), (req, res) => {
    const admin = db.prepare(`
      SELECT username, shop_name, shop_phone, shop_address, shop_email, currency, default_min_stock
      FROM admin_settings WHERE id = 1
    `).get();
    return res.json({ admin });
  });

  router.put('/password', requireAuth(db), (req, res) => {
    const { currentPassword, newPassword, newUsername } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Mot de passe actuel et nouveau mot de passe requis.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
    }

    const admin = db.prepare('SELECT id, username, password_hash FROM admin_settings WHERE id = 1').get();
    if (!verifyPassword(String(currentPassword), admin.password_hash)) {
      return res.status(400).json({ error: 'Le mot de passe actuel est incorrect.' });
    }

    const nextUsername = newUsername ? String(newUsername).trim() : admin.username;
    if (!nextUsername) {
      return res.status(400).json({ error: "Le nom d'utilisateur ne peut pas être vide." });
    }

    db.prepare(`
      UPDATE admin_settings
      SET username = ?, password_hash = ?, updated_at = datetime('now', 'localtime')
      WHERE id = 1
    `).run(nextUsername, hashPassword(String(newPassword)));

    return res.json({ message: 'Identifiants mis à jour avec succès.', username: nextUsername });
  });

  return router;
}
