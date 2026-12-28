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
  const lire = (archivee) => db.query(
    `SELECT id, type, cote, titre, texte, cible, lu, created_at FROM notifications WHERE user_id = $1 AND archivee = $2 ORDER BY id DESC LIMIT 50`,
    [req.userId, archivee]
  );
  const [liste, archivees, compte] = await Promise.all([
    lire(false),
    lire(true),
    db.query(`SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND NOT lu AND NOT archivee`, [req.userId]),
  ]);
  res.json({ notifications: liste.rows, archivees: archivees.rows, non_lues: compte.rows[0].n });
}));

// Archiver, désarchiver ou supprimer une sélection (uniquement ses propres notifications)
router.post('/gerer', requireAuth, route(async (req, res) => {
  const { action } = req.body;
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(String).filter((i) => /^\d{1,18}$/.test(i)).slice(0, 200);
  if (!ids.length || !['archiver', 'desarchiver', 'supprimer'].includes(action)) {
    return res.status(400).json({ error: 'Action impossible.' });
  }
  const filtre = `WHERE user_id = $1 AND id = ANY($2::bigint[])`;
  if (action === 'supprimer') await db.query(`DELETE FROM notifications ${filtre}`, [req.userId, ids]);
  else await db.query(`UPDATE notifications SET archivee = $3 ${filtre}`, [req.userId, ids, action === 'archiver']);
  res.json({ ok: true });
}));

// Élément consulté directement (discussion, commande) : ses notifications passent à « lu »
router.post('/consultees', requireAuth, route(async (req, res) => {
  const cibles = (Array.isArray(req.body.cibles) ? req.body.cibles : []).map(String).slice(0, 100);
  const types = req.body.type === 'message' ? ['message'] : ['commande', 'livraison', 'avis', 'paiement'];
  const r = await db.query(
    `UPDATE notifications SET lu = TRUE WHERE user_id = $1 AND NOT lu AND cote = $2 AND type = ANY($3) AND cible->>'id' = ANY($4)`,
    [req.userId, String(req.body.cote || ''), types, cibles]
  );
  res.json({ modifiees: r.rowCount });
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
