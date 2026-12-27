const express = require('express');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { notifier, notifierStatut } = require('../services/notifications');
const { notifierChangementStatut } = require('../services/commandeNotifications');
const L = require('../services/livraisons');
const C = require('../services/collaborations');
const crypto = require('crypto');
const { envoyerEmail, emailConfigure } = require('../services/emailService');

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
    db.query(`SELECT l.id, l.actif, l.disponible, l.boutique_ok, l.candidature, l.suspendu, l.fin_par, l.fin_motif, l.fin_refusee, (l.fin_le < NOW() - INTERVAL '7 days') AS fin_expiree, l.support_jeton IS NOT NULL AS au_support, u.prenom, u.nom, u.photo_profil_url, u.telephone, u.bio, u.ville_livreur AS ville,
              u.moyen_transport, to_char(u.date_naissance, 'DD/MM/YYYY') AS date_naissance, (${L.CHARGE})::int AS en_cours
              FROM shop_drivers l JOIN users u ON u.id = l.user_id WHERE l.shop_id = $1 ORDER BY l.created_at`, [req.params.shopId]),
    db.query(`SELECT d.order_id, d.driver_id, d.partie_le, o.statut FROM deliveries d JOIN orders o ON o.id = d.order_id
              WHERE d.shop_id = $1 AND ${EN_COURS} ORDER BY d.created_at`, [req.params.shopId]),
  ]);
  const fiches = livreurs.rows.map((l) => {
    if (l.actif) return l;
    if (l.candidature) return { ...l, date_naissance: null };
    return { id: l.id, actif: false, boutique_ok: true, prenom: l.prenom, nom: l.nom, en_cours: 0 };
  });
  const r = await db.query(`SELECT recherche_livreur FROM shops WHERE id = $1`, [req.params.shopId]);
  res.json({ recherche: r.rows[0].recherche_livreur, livreurs: fiches, livraisons: livraisons.rows, max: L.MAX_LIVREURS, capacite: L.MAX_EN_COURS });
}));

router.post('/boutiques/:shopId', boutique(async (req, res) => {
  const identifiant = String(req.body.identifiant || '').trim().toLowerCase();
  if (!identifiant) return refus(res, 400, 'Saisis l’e-mail ou le téléphone du livreur.');
  const nb = await db.query(`SELECT COUNT(*)::int AS n FROM shop_drivers WHERE shop_id = $1 AND boutique_ok`, [req.params.shopId]);
  if (nb.rows[0].n >= L.MAX_LIVREURS) return refus(res, 409, `Maximum ${L.MAX_LIVREURS} livreurs.`);
  const u = await db.query(`SELECT id FROM users WHERE (lower(email) = $1 OR telephone = $1) AND supprime_le IS NULL`, [identifiant]);
  if (!u.rows[0]) return refus(res, 404, 'Aucun compte FASOKA avec cet identifiant.');
  if (u.rows[0].id === req.userId) return refus(res, 400, 'Utilise un autre compte que le tien.');
  const r = await db.query(
    `INSERT INTO shop_drivers (shop_id, user_id) VALUES ($1, $2) ON CONFLICT (shop_id, user_id) DO UPDATE SET boutique_ok = TRUE WHERE NOT shop_drivers.boutique_ok`,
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
  const r = await db.query(`DELETE FROM shop_drivers WHERE id = $1 AND shop_id = $2 AND NOT actif`, [req.params.driverId, req.params.shopId]);
  if (!r.rowCount) return refus(res, 409, 'Ce livreur collabore avec vous : envoyez une demande de fin.');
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
    db.query(`SELECT l.id, l.actif, l.disponible, l.boutique_ok, l.candidature, l.shop_id, l.suspendu, l.fin_par, l.fin_motif, l.fin_refusee, (l.fin_le < NOW() - INTERVAL '7 days') AS fin_expiree, l.support_jeton IS NOT NULL AS au_support, s.nom_boutique, s.ville FROM shop_drivers l JOIN shops s ON s.id = l.shop_id
              WHERE l.user_id = $1 ORDER BY l.created_at`, [req.userId]),
    // Coordonnées du client visibles uniquement pendant la livraison
    db.query(`SELECT o.id, o.statut, o.montant_total, o.adresse_livraison, o.note_client, o.position_lat, o.position_lng, d.partie_le,
                     s.nom_boutique, s.adresse AS boutique_adresse, s.ville AS boutique_ville,
                     u.prenom, u.nom, u.telephone,
                     (SELECT string_agg(oi.quantite || ' × ' || p.nom, ', ') FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = o.id) AS articles
              FROM deliveries d JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
              JOIN shops s ON s.id = d.shop_id JOIN users u ON u.id = o.client_id
              WHERE l.user_id = $1 AND l.actif AND NOT l.suspendu AND ${EN_COURS} ORDER BY d.created_at`, [req.userId]),
    db.query(`SELECT COUNT(*)::int AS n FROM deliveries d JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
              WHERE l.user_id = $1 AND o.statut = 'livree'`, [req.userId]),
  ]);
  const moi = await db.query(`SELECT est_livreur FROM users WHERE id = $1`, [req.userId]);
  res.json({ est_livreur: moi.rows[0].est_livreur || boutiques.rows.length > 0, boutiques: boutiques.rows, livraisons: enCours.rows, livrees: faites.rows[0].n });
}));

router.post('/moi/boutiques/:driverId', requireAuth, route(async (req, res) => {
  const { accepter, disponible } = req.body;
  const args = [req.params.driverId, req.userId];
  let r;
  if (accepter === false) r = await db.query(`DELETE FROM shop_drivers WHERE id = $1 AND user_id = $2 AND NOT actif RETURNING shop_id`, args);
  else if (accepter === true) r = await db.query(`UPDATE shop_drivers SET actif = TRUE WHERE id = $1 AND user_id = $2 AND boutique_ok RETURNING shop_id`, args);
  else r = await db.query(`UPDATE shop_drivers SET disponible = $3 WHERE id = $1 AND user_id = $2 RETURNING shop_id`, [...args, Boolean(disponible)]);
  if (!r.rows[0]) return refus(res, 404, 'Introuvable.');
  await L.attribuer(r.rows[0].shop_id);
  res.json({ ok: true });
}));

// ---- Tableau de bord, historique et profil du livreur
router.get('/moi/tableau', requireAuth, route(async (req, res) => {
  const base = `FROM deliveries d JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
                JOIN shops s ON s.id = d.shop_id WHERE l.user_id = $1`;
  const [stats, parBoutique, historique] = await Promise.all([
    db.query(`SELECT COUNT(*) FILTER (WHERE o.statut = 'livree' AND o.updated_at >= date_trunc('day', NOW()))::int AS jour,
                     COUNT(*) FILTER (WHERE o.statut = 'livree' AND o.updated_at >= date_trunc('week', NOW()))::int AS semaine,
                     COUNT(*) FILTER (WHERE o.statut = 'livree' AND o.updated_at >= date_trunc('month', NOW()))::int AS mois,
                     COUNT(*) FILTER (WHERE o.statut = 'livree')::int AS total,
                     COUNT(*) FILTER (WHERE ${EN_COURS})::int AS en_cours ${base}`, [req.userId]),
    db.query(`SELECT s.nom_boutique,
                     COALESCE(SUM(o.montant_total) FILTER (WHERE o.statut = 'livree' AND o.updated_at >= date_trunc('day', NOW())), 0)::float AS encaisse_jour,
                     COALESCE(SUM(o.montant_total) FILTER (WHERE ${EN_COURS}), 0)::float AS a_encaisser
              ${base} GROUP BY s.id, s.nom_boutique ORDER BY s.nom_boutique`, [req.userId]),
    // Historique : sans adresse ni téléphone du client
    db.query(`SELECT o.id, o.statut, o.montant_total, o.updated_at, s.nom_boutique ${base}
              AND o.statut IN ('livree', 'annulee') ORDER BY o.updated_at DESC LIMIT 50`, [req.userId]),
  ]);
  res.json({ stats: stats.rows[0], boutiques: parBoutique.rows, historique: historique.rows });
}));

const PROFIL = `SELECT prenom, nom, telephone, photo_profil_url, bio, ville_livreur AS ville,
                to_char(date_naissance, 'YYYY-MM-DD') AS date_naissance, moyen_transport FROM users WHERE id = $1`;
const TRANSPORTS = ['moto', 'velo', 'voiture'];

router.get('/moi/profil', requireAuth, route(async (req, res) => {
  res.json((await db.query(PROFIL, [req.userId])).rows[0]);
}));

// Nom et téléphone passent par la route du compte ; ici, les champs propres au livreur
router.patch('/moi/profil', requireAuth, route(async (req, res) => {
  const texte = (v, max) => String(v || '').trim().slice(0, max) || null;
  const naissance = req.body.date_naissance || null;
  if (naissance && (!/^\d{4}-\d{2}-\d{2}$/.test(naissance) || Number.isNaN(Date.parse(naissance)) || Date.parse(naissance) > Date.now())) {
    return refus(res, 400, 'Date de naissance invalide.');
  }
  const transport = TRANSPORTS.includes(req.body.moyen_transport) ? req.body.moyen_transport : null;
  await db.query(
    `UPDATE users SET bio = $2, ville_livreur = $3, date_naissance = $4, moyen_transport = $5 WHERE id = $1`,
    [req.userId, texte(req.body.bio, 300), texte(req.body.ville, 80), naissance, transport]
  );
  res.json((await db.query(PROFIL, [req.userId])).rows[0]);
}));

// ---- Devenir livreur et candidater
router.post('/devenir', requireAuth, route(async (req, res) => {
  const u = await db.query(`SELECT prenom, nom, telephone, photo_profil_url, ville_livreur, moyen_transport FROM users WHERE id = $1`, [req.userId]);
  if (Object.values(u.rows[0]).some((v) => !v)) {
    return refus(res, 400, 'Ajoute ta photo, ton prénom, ton nom, ton téléphone, ta ville et ton moyen de transport.');
  }
  await db.query(`UPDATE users SET est_livreur = TRUE WHERE id = $1`, [req.userId]);
  res.json({ ok: true });
}));

router.get('/recherche', requireAuth, route(async (req, res) => {
  const ville = String(req.query.ville || '').trim().slice(0, 80).replace(/[%_\\]/g, '');
  const r = await db.query(
    `SELECT s.id, s.nom_boutique, s.ville, s.logo_url FROM shops s
     WHERE s.recherche_livreur AND s.owner_id <> $1 AND COALESCE(s.ville, '') ILIKE $2
       AND NOT EXISTS (SELECT 1 FROM shop_drivers l WHERE l.shop_id = s.id AND l.user_id = $1)
     ORDER BY s.nom_boutique LIMIT 30`,
    [req.userId, `%${ville}%`]
  );
  res.json(r.rows);
}));

router.post('/candidatures', requireAuth, route(async (req, res) => {
  const { shop_id: shopId } = req.body;
  if (!uuid(shopId)) return refus(res, 404, 'Boutique introuvable.');
  const u = await db.query(`SELECT prenom, est_livreur FROM users WHERE id = $1`, [req.userId]);
  if (!u.rows[0].est_livreur) return refus(res, 403, 'Crée d’abord ton profil livreur.');
  const attente = await db.query(`SELECT COUNT(*)::int AS n FROM shop_drivers WHERE user_id = $1 AND candidature AND NOT actif`, [req.userId]);
  if (attente.rows[0].n >= 5) return refus(res, 429, 'Tu as déjà 5 candidatures en attente.');
  const s = await db.query(`SELECT owner_id FROM shops WHERE id = $1 AND recherche_livreur AND owner_id <> $2`, [shopId, req.userId]);
  if (!s.rows[0]) return refus(res, 404, 'Cette boutique ne recherche pas de livreur.');
  const r = await db.query(
    `INSERT INTO shop_drivers (shop_id, user_id, boutique_ok, candidature) VALUES ($1, $2, FALSE, TRUE) ON CONFLICT (shop_id, user_id) DO NOTHING`,
    [shopId, req.userId]
  );
  if (r.rowCount) {
    notifier([s.rows[0].owner_id], {
      type: 'livraison', cote: 'boutique', titre: 'Candidature livreur',
      texte: `${u.rows[0].prenom} souhaite livrer pour votre boutique.`, cible: { id: shopId },
    });
  }
  res.status(201).json({ ok: true });
}));

router.patch('/boutiques/:shopId', boutique(async (req, res) => {
  await db.query(`UPDATE shops SET recherche_livreur = $2 WHERE id = $1`, [req.params.shopId, Boolean(req.body.recherche)]);
  res.json({ ok: true });
}));

router.post('/boutiques/:shopId/candidatures/:driverId', boutique(async (req, res) => {
  const args = [req.params.driverId, req.params.shopId];
  let r;
  if (req.body.accepter) {
    const nb = await db.query(`SELECT COUNT(*)::int AS n FROM shop_drivers WHERE shop_id = $1 AND boutique_ok`, [req.params.shopId]);
    if (nb.rows[0].n >= L.MAX_LIVREURS) return refus(res, 409, `Maximum ${L.MAX_LIVREURS} livreurs.`);
    r = await db.query(`UPDATE shop_drivers SET boutique_ok = TRUE WHERE id = $1 AND shop_id = $2 AND NOT boutique_ok RETURNING user_id`, args);
  } else {
    r = await db.query(`DELETE FROM shop_drivers WHERE id = $1 AND shop_id = $2 AND NOT actif RETURNING user_id`, args);
  }
  if (!r.rows[0]) return refus(res, 404, 'Candidature introuvable.');
  const s = await db.query(`SELECT nom_boutique FROM shops WHERE id = $1`, [req.params.shopId]);
  notifier([r.rows[0].user_id], {
    type: 'livraison', cote: 'livreur', titre: req.body.accepter ? 'Candidature acceptée' : 'Candidature refusée',
    texte: req.body.accepter ? `${s.rows[0].nom_boutique} vous accepte. Confirmez pour commencer.` : `${s.rows[0].nom_boutique} n’a pas retenu votre candidature.`,
    cible: { id: req.params.shopId },
  });
  res.json({ ok: true });
}));

// ---- Fin de collaboration : une demande d'un côté, la réponse de l'autre
router.post('/liens/:driverId', requireAuth, route(async (req, res) => {
  const l = await C.lien(req.params.driverId);
  const cote = l && (l.owner_id === req.userId ? 'boutique' : l.user_id === req.userId ? 'livreur' : null);
  if (!cote || !l.actif) return refus(res, 404, 'Collaboration introuvable.');
  const autre = cote === 'boutique' ? 'livreur' : 'boutique';
  const motif = String(req.body.motif || '').trim().slice(0, 500);
  const { action } = req.body;

  if (action === 'suspendre' || action === 'reactiver') {
    if (cote !== 'boutique') return refus(res, 403, 'Réservé à la boutique.');
    await db.query(`UPDATE shop_drivers SET suspendu = $2 WHERE id = $1`, [l.id, action === 'suspendre']);
    if (action === 'suspendre') await C.liberer(l.id, l.shop_id); else await L.attribuer(l.shop_id);
    C.prevenir(l, 'livreur', 'Candidature : collaboration', `${l.nom_boutique} a ${action === 'suspendre' ? 'suspendu' : 'rétabli'} votre accès.`);
  } else if (action === 'demander') {
    if (l.fin_par) return refus(res, 409, 'Une demande est déjà en cours.');
    if (!motif) return refus(res, 400, 'Indique le motif.');
    await C.demanderFin(l, cote, motif);
  } else if (action === 'annuler' && l.fin_par === cote && !l.support_jeton) {
    await db.query(`UPDATE shop_drivers SET ${C.EFFACER_FIN} WHERE id = $1`, [l.id]);
    await L.attribuer(l.shop_id);
  } else if (action === 'refuser' && l.fin_par === autre) {
    await db.query(`UPDATE shop_drivers SET fin_refusee = TRUE WHERE id = $1`, [l.id]);
    C.prevenir(l, autre, 'Candidature : collaboration', 'Votre demande de fin a été refusée. Vous pouvez saisir le support.');
  } else if (action === 'accepter' && l.fin_par === autre) {
    if (l.en_cours > 0) return refus(res, 409, 'Des courses sont encore en cours : terminez-les ou réattribuez-les.');
    await C.terminer(l);
    C.prevenir(l, autre, 'Candidature : collaboration', 'La fin de collaboration est confirmée.');
  } else if (action === 'support' && l.fin_par === cote) {
    const attente = l.fin_refusee || Date.now() - new Date(l.fin_le) > 7 * 86400000;
    if (!attente) return refus(res, 409, 'Attends une réponse (7 jours) avant de saisir le support.');
    if (l.support_jeton) return refus(res, 409, 'Le support a déjà été saisi.');
    if (!process.env.SUPPORT_EMAIL || !emailConfigure()) return refus(res, 503, 'Le support est momentanément indisponible.');
    const jeton = crypto.randomBytes(32).toString('hex');
    // Adresse fixée par le serveur (jamais par la requête), pour que le lien ne puisse pas être détourné
    const lienPage = `${process.env.RENDER_EXTERNAL_URL || 'https://fasoka-backend.onrender.com'}/api/support/${jeton}`;
    const texte = `Demande de fin de collaboration\nBoutique : ${l.nom_boutique}\nLivreur : ${l.prenom}\nDemandée par : ${cote}\n`
      + `Motif : ${l.fin_motif}\nComplément : ${motif || '-'}\nRefusée : ${l.fin_refusee ? 'oui' : 'sans réponse'}\nCourses en cours : ${l.en_cours}\n\nDécider : ${lienPage}`;
    const html = `<pre>${texte.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre><p><a href="${lienPage}">Ouvrir la page de décision</a></p>`;
    await envoyerEmail({ to: process.env.SUPPORT_EMAIL, subject: 'FASOKA : demande au support', text: texte, html });
    await db.query(`UPDATE shop_drivers SET support_jeton = $2 WHERE id = $1`, [l.id, C.empreinte(jeton)]);
  } else {
    return refus(res, 409, 'Action impossible.');
  }
  res.json({ ok: true });
}));

async function maLivraison(req) {
  const r = await db.query(
    `SELECT d.code, d.essais, d.partie_le, d.shop_id, o.statut, o.client_id FROM deliveries d
     JOIN shop_drivers l ON l.id = d.driver_id JOIN orders o ON o.id = d.order_id
     WHERE d.order_id = $1 AND l.user_id = $2 AND l.actif AND NOT l.suspendu`,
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
    `SELECT d.code, d.partie_le, o.statut, o.client_id = $2 AS est_client, u.prenom, u.telephone, u.photo_profil_url, u.bio, u.moyen_transport,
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
    photo: d.photo_profil_url, bio: d.bio, transport: d.moyen_transport,
    telephone: fini ? null : d.telephone,
    en_route: Boolean(d.partie_le) && !fini,
    code: d.est_client && !fini && req.query.cote === 'client' ? d.code : null,
  } });
}));

module.exports = router;
