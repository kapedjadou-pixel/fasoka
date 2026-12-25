const express = require('express');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { initialiser } = require('../services/notifications');

const router = express.Router();
const route = (fn) => async (req, res, next) => {
  try { await initialiser(); await fn(req, res); } catch (e) { next(e); }
};
const jetonValide = (t) => typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t);

router.get('/', requireAuth, route(async (req, res) => {
  const [liste, compte] = await Promise.all([
    db.query(`SELECT id, type, cote, titre, texte, cible, lu, created_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 50`, [req.userId]),
    db.query(`SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND NOT lu`, [req.userId]),
  ]);
  res.json({ notifications: liste.rows, non_lues: compte.rows[0].n });
}));

router.post('/lues', requireAuth, route(async (req, res) => {
  const id = /^\d+$/.test(String(req.body.id || '')) ? req.body.id : null;
  await db.query(`UPDATE notifications SET lu = TRUE WHERE user_id = $1 AND ($2::bigint IS NULL OR id = $2)`, [req.userId, id]);
  res.json({ ok: true });
}));

router.post('/appareil', requireAuth, route(async (req, res) => {
  if (!jetonValide(req.body.token)) return res.status(400).json({ error: 'Appareil invalide.' });
  await db.query(
    `INSERT INTO push_tokens (token, user_id) VALUES ($1, $2) ON CONFLICT (token) DO UPDATE SET user_id = $2`,
    [req.body.token, req.userId]
  );
  res.json({ ok: true });
}));

// Déconnexion : le jeton du téléphone (connu de lui seul) suffit pour le retirer
router.post('/appareil/retirer', route(async (req, res) => {
  if (jetonValide(req.body.token)) await db.query(`DELETE FROM push_tokens WHERE token = $1`, [req.body.token]);
  res.json({ ok: true });
}));

module.exports = router;
