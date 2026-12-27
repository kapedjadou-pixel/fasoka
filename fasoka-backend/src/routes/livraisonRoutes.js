const express = require('express');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { notifier, notifierStatut } = require('../services/notifications');
const { notifierChangementStatut } = require('../services/commandeNotifications');
const L = require('../services/livraisons');

const router = express.Router();
const uuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v || '');
const route = (fn) => async (req, res, next) => {
  try {
    if (Object.values(req.params).some((v) => !uuid(v))) return res.status(404).json({ error: 'Introuvable.' });
    await L.preparer();
    await fn(req, res);
  } catch (e) { next(e); }
};
const refus = (res, code, error) => res.status(code).json({ error });
const EN_COURS = `o.statut NOT IN ('livree', 'annulee')`;

// Seul le propriétaire gère ses livreurs
const proprietaire = route(async (req, res) => {
  const r = await db.query(`SELECT 1 FROM shops WHERE id = $1 AND owner_id = $2`, [req.params.shopId, req.userId]);
  if (!r.rowCount) return refus(res, 403, 'Réservé au propriétaire de la boutique.');
  req.suite();
});
const boutique = (fn) => [requireAuth, (req, res, next) => { req.suite = () => route(fn)(req, res, next); proprietaire(req, res, next); }];

// ---- Boutique
router.get('/boutiques/:shopId', boutique(async (req, res) => {
  const [livreurs, livraisons] = await Promise.all([
    db.query(`SELECT l.id, l.actif, l.disponible, u.prenom, u.nom, (${L.CHARGE})::int AS en_cours
              FROM shop_drivers l JOIN users u ON u.id = l.user_id WHERE l.shop_id = $1 ORDER BY l.created_at`, [req.params.shopId]),
    db.query(`SELECT d.order_id, d.driver_id, d.partie_le, o.statut FROM deliveries d JOIN orders o ON o.id = d.order_id
              WHERE d.shop_id = $1 AND ${EN_COURS} ORDER BY d.created_at`, [req.params.shopId]),
  ]);
  res.json({ livreurs: livreurs.rows, livraisons: livraisons.rows, max: L.MAX_LIVREURS, capacite: L.MAX_EN_COURS });
}));

router.post('/boutiques/:shopId', boutique(async (req, res) => {
  const identifiant = String(req.body.identifiant || '').trim().toLowerCase();
  if (!identifiant) return refus(res, 400, 'Saisis l’e-mail ou le téléphone du livreur.');
  const nb = await db.query(`SELECT COUNT(*)::int AS n FROM shop_drivers WHERE shop_id = $1`, [req.params.shopId]);
  if (nb.rows[0].n >= L.MAX_LIVREURS) return refus(res, 409, `Maximum ${L.MAX_LIVREURS} livreurs.`);
  const u = await db.query(`SELECT id FROM users WHERE (lower(email) = $1 OR telephone = $1) AND supprime_le IS NULL`, [identifiant]);
  if (!u.rows[0]) return refus(res, 404, 'Aucun compte FASOKA avec cet identifiant.');
  if (u.rows[0].id === req.userId) return refus(res, 400, 'Utilise un autre compte que le tien.');
  const r = await db.query(
    `INSERT INTO shop_drivers (shop_id, user_id) VALUES ($1, $2) ON CONFLICT (shop_id, user_id) DO NOTHING`,
    [req.params.shopId, u.rows[0].id]
  );
  if (!r.rowCount) return refus(res, 409, 'Ce livreur est déjà ajouté.');
  const s = await db.query(`SELECT nom_boutique FROM shops WHERE id = $1`, [req.params.shopId]);
  notifier([u.rows[0].id], {
    type: 'livraison', cote: 'livreur', titre: 'Invitation livreur',
    texte: `${s.rows[0].nom_boutique} vous propose de livrer ses commandes.`, cible: { id: req.params.shopId },
  });
  res.status(201).json({ ok: true });
}));

router.delete('/boutiques/:shopId/:driverId', boutique(async (req, res) => {
  await db.query(`DELETE FROM shop_drivers WHERE id = $1 AND shop_id = $2`, [req.params.driverId, req.params.shopId]);
  await L.attribuer(req.params.shopId);
  res.json({ ok: true });
}));

router.post('/boutiques/:shopId/commandes/:orderId', boutique(async (req, res) => {
  const { driver_id: driverId } = req.body;
  if (!uuid(driverId)) return refus(res, 400, 'Livreur invalide.');
  const l = await db.query(
    `SELECT l.user_id, (${L.CHARGE})::int AS en_cours FROM shop_drivers l WHERE l.id = $1 AND l.shop_id = $2 AND l.actif`,
    [driverId, req.params.shopId]
  );
  if (!l.rows[0]) return refus(res, 404, 'Livreur introuvable.');
  if (l.rows[0].en_cours >= L.MAX_EN_COURS) return refus(res, 409, 'Ce livreur a déjà 7 commandes.');
  const r = await db.query(
    `UPDATE deliveries d SET driver_id = $1, partie_le = NULL, essais = 0 FROM orders o
     WHERE o.id = d.order_id AND d.order_id = $2 AND d.shop_id = $3 AND ${EN_COURS}`,
    [driverId, req.params.orderId, req.params.shopId]
  );
  if (!r.rowCount) return refus(res, 404, 'Livraison introuvable.');
  notifier([l.rows[0].user_id], {
    type: 'livraison', cote: 'livreur', titre: 'Nouvelle livraison',
    texte: `La commande n° ${L.numero(req.params.orderId)} vous est attribuée.`, cible: { id: req.params.orderId },
  });
  res.json({ ok: true });
}));

// ---- Livreur : il n'accède qu'à ses propres livraisons
router.get('/moi', requireAuth, route(async (req, res) => {
  const [boutiques, enCours, faites] = await Promise.all([
    db.query(`SELECT l.id, l.actif, l.disponible, s.nom_boutique, s.ville FROM shop_drivers l JOIN shops s ON s.id = l.shop_id
              WHERE l.user_id = $1 ORDER BY l.created_at`, [req.userId]),
    // Coordonnées du client visibles uniquement pendant la livraison
    db.query(`SELECT o.id, o.statut, o.montant_total, o.adresse_livraison, o.note_client, o.position_lat, o.position_lng, d.partie_le,
                     s.nom_boutique, s.adresse AS boutique_adresse, s.ville AS boutique_ville,
                     u.prenom, u.nom, u.telephone,
                     (SELECT string_agg(oi.quantite || ' × ' || p.nom, ', ') FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = o.id) AS articles
              FROM deliveries d JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
              JOIN shops s ON s.id = d.shop_id JOIN users u ON u.id = o.client_id
              WHERE l.user_id = $1 AND l.actif AND ${EN_COURS} ORDER BY d.created_at`, [req.userId]),
    db.query(`SELECT COUNT(*)::int AS n FROM deliveries d JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
              WHERE l.user_id = $1 AND o.statut = 'livree'`, [req.userId]),
  ]);
  res.json({ boutiques: boutiques.rows, livraisons: enCours.rows, livrees: faites.rows[0].n });
}));

router.post('/moi/boutiques/:driverId', requireAuth, route(async (req, res) => {
  const { accepter, disponible } = req.body;
  const args = [req.params.driverId, req.userId];
  let r;
  if (accepter === false) r = await db.query(`DELETE FROM shop_drivers WHERE id = $1 AND user_id = $2 RETURNING shop_id`, args);
  else if (accepter === true) r = await db.query(`UPDATE shop_drivers SET actif = TRUE WHERE id = $1 AND user_id = $2 RETURNING shop_id`, args);
  else r = await db.query(`UPDATE shop_drivers SET disponible = $3 WHERE id = $1 AND user_id = $2 RETURNING shop_id`, [...args, Boolean(disponible)]);
  if (!r.rows[0]) return refus(res, 404, 'Introuvable.');
  await L.attribuer(r.rows[0].shop_id);
  res.json({ ok: true });
}));

async function maLivraison(req) {
  const r = await db.query(
    `SELECT d.code, d.essais, d.partie_le, d.shop_id, o.statut, o.client_id FROM deliveries d
     JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
     WHERE d.order_id = $1 AND l.user_id = $2 AND l.actif`,
    [req.params.orderId, req.userId]
  );
  return r.rows[0];
}

router.post('/moi/:orderId/depart', requireAuth, route(async (req, res) => {
  const d = await maLivraison(req);
  if (!d) return refus(res, 404, 'Livraison introuvable.');
  if (d.statut !== 'prete') return refus(res, 409, 'La boutique n’a pas encore marqué le colis « prêt ».');
  await db.query(`UPDATE deliveries SET partie_le = NOW() WHERE order_id = $1`, [req.params.orderId]);
  const n = L.numero(req.params.orderId);
  notifier([d.client_id], { type: 'commande', cote: 'client', titre: 'Colis en route', texte: `Commande n° ${n} : préparez votre code de réception.`, cible: { id: req.params.orderId } });
  notifier(await L.vendeurs(d.shop_id), { type: 'commande', cote: 'boutique', titre: 'Colis en route', texte: `Le livreur est parti avec la commande n° ${n}.`, cible: { id: req.params.orderId } });
  res.json({ ok: true });
}));

router.post('/moi/:orderId/valider', requireAuth, route(async (req, res) => {
  const d = await maLivraison(req);
  if (!d) return refus(res, 404, 'Livraison introuvable.');
  if (d.statut !== 'prete' || !d.partie_le) return refus(res, 409, 'Indique d’abord que tu es en route.');
  // Le compteur d'essais est incrémenté avant la comparaison : pas de devinette en rafale
  const essai = await db.query(`UPDATE deliveries SET essais = essais + 1 WHERE order_id = $1 AND essais < 5`, [req.params.orderId]);
  if (!essai.rowCount) return refus(res, 429, 'Trop d’essais. La boutique doit confirmer la livraison.');
  if (String(req.body.code || '').trim() !== d.code) return refus(res, 403, 'Code incorrect.');

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const maj = await client.query(`UPDATE orders SET statut = 'livree', updated_at = NOW() WHERE id = $1 AND statut = 'prete'`, [req.params.orderId]);
    if (!maj.rowCount) { await client.query('ROLLBACK'); return refus(res, 409, 'Commande déjà traitée.'); }
    await client.query(`INSERT INTO order_status_history (order_id, statut) VALUES ($1, 'livree')`, [req.params.orderId]);
    await client.query(`UPDATE shops SET nombre_ventes = nombre_ventes + 1 WHERE id = $1`, [d.shop_id]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  res.json({ ok: true });
  notifierStatut(req.params.orderId, 'livree');
  notifier(await L.vendeurs(d.shop_id), { type: 'commande', cote: 'boutique', titre: 'Commande livrée', texte: `Commande n° ${L.numero(req.params.orderId)} remise au client.`, cible: { id: req.params.orderId } });
  notifierChangementStatut(req.params.orderId, 'livree').catch(() => {});
  L.attribuer(d.shop_id).catch(() => {});
}));

// Suivi dans le détail d'une commande : le code n'est montré qu'au client
router.get('/commandes/:orderId', requireAuth, route(async (req, res) => {
  const r = await db.query(
    `SELECT d.code, d.partie_le, o.statut, o.client_id = $2 AS est_client, u.prenom, u.telephone,
            (s.owner_id = $2 OR EXISTS (SELECT 1 FROM shop_team_members t WHERE t.shop_id = s.id AND t.user_id = $2)) AS est_boutique
     FROM deliveries d JOIN orders o ON o.id = d.order_id JOIN shops s ON s.id = d.shop_id
     LEFT JOIN shop_drivers l ON l.id = d.driver_id LEFT JOIN users u ON u.id = l.user_id
     WHERE d.order_id = $1`,
    [req.params.orderId, req.userId]
  );
  const d = r.rows[0];
  if (!d || (!d.est_client && !d.est_boutique)) return res.json({ livraison: null });
  const fini = ['livree', 'annulee'].includes(d.statut);
  res.json({ livraison: {
    livreur: d.prenom || null,
    telephone: fini ? null : d.telephone,
    en_route: Boolean(d.partie_le) && !fini,
    code: d.est_client && !fini && req.query.cote === 'client' ? d.code : null,
  } });
}));

module.exports = router;
