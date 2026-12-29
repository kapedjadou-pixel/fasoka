const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const { chargerConversation, estAutorise, peutEcrire, enregistrerMessage } = require('../controllers/messagerieController');
const { envoyerEmail, emailConfigure } = require('../services/emailService');
const { notifierAvis } = require('../services/notifications');
const { preparer } = require('../services/comptes');

const router = express.Router();
const route = (fn) => async (req, res, next) => {
  try { await preparer(); await fn(req, res); } catch (e) { next(e); }
};
const refus = (res, code, error) => res.status(code).json({ error });

async function conversationDe(req) {
  const cote = req.body.cote || req.query.cote;
  if (!['client', 'boutique'].includes(cote)) return null;
  const c = await chargerConversation(req.params.id, req.userId);
  return c && estAutorise(c, cote) ? { c, cote } : null;
}

// ---- Messagerie
router.post('/conversations/:id/masquer', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  if (!x) return refus(res, 404, 'Conversation introuvable.');
  await db.query(
    `UPDATE conversations SET ${x.cote}_masque = COALESCE((SELECT MAX(id) FROM messages WHERE conversation_id = $1), 0),
     ${x.cote}_dernier_lu = COALESCE((SELECT MAX(id) FROM messages WHERE conversation_id = $1), 0) WHERE id = $1`,
    [x.c.id]
  );
  res.json({ ok: true });
}));

router.post('/conversations/:id/messages/:messageId/supprimer', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  if (!x || !/^\d+$/.test(req.params.messageId)) return refus(res, 404, 'Message introuvable.');
  const valeurs = [req.params.messageId, x.c.id];
  if (!req.body.pour_tous) {
    await db.query(`UPDATE messages SET masque_${x.cote} = TRUE WHERE id = $1 AND conversation_id = $2`, valeurs);
    return res.json({ ok: true });
  }
  const maj = await db.query(
    `UPDATE messages SET supprime = TRUE, reactions = '{}', type = 'texte', contenu = 'Message supprimé', piece_jointe_url = NULL, nom_fichier = NULL
     WHERE id = $1 AND conversation_id = $2 AND expediteur = $3`,
    [...valeurs, x.cote]
  );
  if (!maj.rowCount) return refus(res, 403, 'Seul l’expéditeur peut supprimer ce message pour tous.');
  await db.query(`DELETE FROM notifications WHERE type = 'message' AND NOT lu AND cible->>'id' = $1`, [x.c.id]).catch(() => {});
  await db.query(`UPDATE messages SET reponse_extrait = 'Message supprimé' WHERE reponse_a = $1 AND conversation_id = $2`, valeurs);
  res.json({ ok: true });
}));

const idMessage = (v) => /^\d{1,18}$/.test(String(v));

router.post('/conversations/:id/messages/:messageId/modifier', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  const contenu = String(req.body.contenu || '').trim().slice(0, 2000);
  if (!x || !idMessage(req.params.messageId) || !contenu) return refus(res, 400, 'Modification impossible.');
  if (!(await peutEcrire(x.c))) return refus(res, 403, 'Discussion fermée.');
  const r = await db.query(
    `UPDATE messages SET contenu = $4, modifie_le = NOW(), maj_le = NOW()
     WHERE id = $1 AND conversation_id = $2 AND expediteur = $3 AND type = 'texte' AND NOT supprime AND NOT transfere
       AND created_at > NOW() - INTERVAL '15 minutes'`,
    [req.params.messageId, x.c.id, x.cote, contenu]
  );
  if (!r.rowCount) return refus(res, 403, 'Un message se modifie pendant 15 minutes après l’envoi.');
  res.json({ ok: true });
}));

router.post('/conversations/:id/messages/:messageId/reaction', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  const emoji = String(req.body.emoji || '').slice(0, 8);
  if (!x || !idMessage(req.params.messageId)) return refus(res, 404, 'Message introuvable.');
  // Une réaction par côté ; vide = retirée
  await db.query(
    `UPDATE messages SET reactions = CASE WHEN $4 = '' THEN reactions - $3 ELSE jsonb_set(reactions, ARRAY[$3], to_jsonb($4::text)) END, maj_le = NOW()
     WHERE id = $1 AND conversation_id = $2 AND NOT supprime`,
    [req.params.messageId, x.c.id, x.cote, emoji]
  );
  res.json({ ok: true });
}));

router.post('/conversations/:id/epingler', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  if (!x) return refus(res, 404, 'Conversation introuvable.');
  await db.query(`UPDATE conversations SET ${x.cote}_epingle = $2 WHERE id = $1`, [x.c.id, Boolean(req.body.epingle)]);
  res.json({ ok: true });
}));

router.get('/conversations/:id/recherche', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  const q = String(req.query.q || '').trim().slice(0, 80).replace(/[\\%_]/g, '\\$&');
  if (!x || q.length < 2) return res.json([]);
  const r = await db.query(
    `SELECT id, contenu, expediteur = $3 AS est_moi, created_at FROM messages
     WHERE conversation_id = $1 AND NOT supprime AND NOT masque_${x.cote} AND id > $4 AND contenu ILIKE $2 ORDER BY id DESC LIMIT 50`,
    [x.c.id, `%${q}%`, x.cote, x.c[`${x.cote}_masque`]]
  );
  res.json(r.rows);
}));

// Discussions vers lesquelles on peut transférer, dans le même espace
router.get('/conversations/:id/destinations', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  if (!x) return refus(res, 404, 'Conversation introuvable.');
  const filtre = x.cote === 'client' ? ['c.client_id = $1', req.userId]
    : x.c.genre === 'course' ? ['c.livreur_id = $1', req.userId] : [`c.genre <> 'course' AND c.shop_id = $1`, x.c.shop_id];
  const r = await db.query(
    `SELECT c.id, CASE WHEN $2 = 'boutique' THEN u.prenom ELSE CASE WHEN c.genre = 'course' THEN l.prenom ELSE s.nom_boutique END END AS titre
     FROM conversations c JOIN shops s ON s.id = c.shop_id JOIN users u ON u.id = c.client_id LEFT JOIN users l ON l.id = c.livreur_id
     WHERE ${filtre[0]} ORDER BY c.dernier_message_le DESC NULLS LAST LIMIT 30`,
    [filtre[1], x.cote]
  );
  res.json(r.rows.filter((d) => d.id !== x.c.id));
}));

router.post('/conversations/:id/transferer', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).filter(idMessage).slice(0, 20);
  const dest = await chargerConversation(req.body.vers, req.userId);
  if (!x || !dest || !estAutorise(dest, x.cote)) return refus(res, 404, 'Conversation introuvable.');
  if (!(await peutEcrire(dest))) return refus(res, 403, 'Cette discussion est fermée.');
  const sources = await db.query(
    `SELECT contenu, type, piece_jointe_url, nom_fichier, type_mime, taille_octets, duree_secondes, largeur, hauteur, ondes
     FROM messages WHERE conversation_id = $1 AND id = ANY($2::bigint[]) AND NOT supprime AND NOT masque_${x.cote} AND id > $3 ORDER BY id`,
    [x.c.id, ids, x.c[`${x.cote}_masque`]]
  );
  for (const m of sources.rows) {
    const copie = await enregistrerMessage({
      conversationId: dest.id, cote: x.cote, userId: req.userId, contenu: m.contenu,
      pieceJointe: { type: m.type, url: m.piece_jointe_url, nomFichier: m.nom_fichier, typeMime: m.type_mime,
        taille: m.taille_octets, duree: m.duree_secondes, largeur: m.largeur, hauteur: m.hauteur, ondes: m.ondes },
    });
    await db.query(`UPDATE messages SET transfere = TRUE WHERE id = $1`, [copie.id]);
  }
  res.json({ ok: true, nombre: sources.rows.length });
}));

// Profil de l'interlocuteur (jamais de téléphone ni d'email)
router.get('/conversations/:id/profil', requireAuth, route(async (req, res) => {
  const x = await conversationDe(req);
  if (!x) return refus(res, 404, 'Conversation introuvable.');
  const { genre } = x.c;
  if (x.cote === 'client' && genre === 'boutique') return res.json({ shop_id: x.c.shop_id });
  if (x.cote === 'client' && genre === 'equipe') return res.json({ shop_id: x.c.shop_id });
  // La personne en face : le livreur, ou le client
  const autre = (genre === 'course' && x.cote === 'client') || (genre === 'equipe' && x.cote === 'boutique') ? x.c.livreur_id : x.c.client_id;
  const u = await db.query(`SELECT prenom, nom, photo_profil_url, created_at FROM users WHERE id = $1`, [autre]);
  // La ville n'est lue que si la base la contient
  const ville = await db.query(`SELECT to_jsonb(u)->>'ville' AS ville FROM users u WHERE id = $1`, [autre]);
  res.json({ ...u.rows[0], ville: ville.rows[0]?.ville || null });
}));

// ---- Compte
async function identiteConfirmee(req) {
  const { rows } = await db.query(`SELECT mot_de_passe_hash, code_confirmation, code_expire_le, code_tentatives FROM users WHERE id = $1`, [req.userId]);
  const u = rows[0];
  if (!u) return false;
  const { mot_de_passe: mdp, code } = req.body;
  if (mdp) return bcrypt.compare(String(mdp).slice(0, 72), u.mot_de_passe_hash);
  if (!code || !u.code_confirmation || new Date(u.code_expire_le) < new Date() || u.code_tentatives >= 5) return false;
  await db.query(`UPDATE users SET code_tentatives = COALESCE(code_tentatives, 0) + 1 WHERE id = $1`, [req.userId]);
  return bcrypt.compare(String(code), u.code_confirmation);
}

router.post('/compte/code', requireAuth, route(async (req, res) => {
  const { rows } = await db.query(`SELECT email, code_envoye_le FROM users WHERE id = $1`, [req.userId]);
  if (!rows[0]?.email || !emailConfigure()) return refus(res, 503, 'Envoi de code impossible. Utilise ton mot de passe.');
  if (rows[0].code_envoye_le && Date.now() - new Date(rows[0].code_envoye_le) < 60000) return refus(res, 429, 'Patiente une minute.');
  const code = String(crypto.randomInt(100000, 1000000));
  await db.query(
    `UPDATE users SET code_confirmation = $2, code_expire_le = NOW() + INTERVAL '10 minutes', code_tentatives = 0, code_envoye_le = NOW() WHERE id = $1`,
    [req.userId, await bcrypt.hash(code, 10)]
  );
  await envoyerEmail({ to: rows[0].email, subject: 'Code de confirmation FASOKA', text: `Ton code : ${code} (valable 10 minutes).`, html: `<p>Ton code : <b>${code}</b> (valable 10 minutes).</p>` });
  res.json({ ok: true });
}));

const MES_BOUTIQUES = `SELECT id FROM shops WHERE owner_id = $1`;

// Demande automatiquement la fin des collaborations encore actives
async function demanderFins(filtre, valeur, par) {
  const C = require('../services/collaborations');
  const r = await db.query(`SELECT l.id FROM shop_drivers l JOIN shops s ON s.id = l.shop_id WHERE l.actif AND ${filtre}`, [valeur]);
  for (const { id } of r.rows) {
    const l = await C.lien(id);
    if (!l.fin_par) await C.demanderFin(l, par, par === 'boutique' ? 'Suppression de la boutique' : 'Suppression de l’espace livreur');
  }
  return r.rowCount;
}

router.post('/boutiques/:shopId/supprimer', requireAuth, route(async (req, res) => {
  await require('../services/livraisons').preparer();
  const s = await db.query(`SELECT id FROM shops WHERE id::text = $1 AND owner_id = $2`, [req.params.shopId, req.userId]);
  if (!s.rows[0]) return refus(res, 403, 'Réservé au propriétaire.');
  const id = s.rows[0].id;
  if (!(await identiteConfirmee(req))) return refus(res, 403, 'Mot de passe ou code incorrect.');
  const cmd = await db.query(`SELECT COUNT(*)::int AS n FROM orders WHERE shop_id = $1 AND statut NOT IN ('livree', 'annulee')`, [id]);
  if (cmd.rows[0].n) return refus(res, 409, `${cmd.rows[0].n} commande(s) en cours : livrez-les ou annulez-les d’abord.`);
  const n = await demanderFins('l.shop_id = $1', id, 'boutique');
  if (n) return refus(res, 409, `Demande envoyée à ${n} livreur(s). Supprimez la boutique après leur accord.`);
  await db.query(`UPDATE products SET actif = FALSE, suspendu = FALSE WHERE shop_id = $1`, [id]);
  await db.query(`UPDATE shops SET nom_boutique = 'Boutique supprimée', description = NULL, logo_url = NULL, recherche_livreur = FALSE, supprimee_le = NOW() WHERE id = $1`, [id]);
  await db.query(`DELETE FROM shop_drivers WHERE shop_id = $1`, [id]);
  await db.query(`DELETE FROM shop_team_members WHERE shop_id = $1`, [id]);
  res.json({ ok: true });
}));

router.post('/livreur/supprimer', requireAuth, route(async (req, res) => {
  await require('../services/livraisons').preparer();
  if (!(await identiteConfirmee(req))) return refus(res, 403, 'Mot de passe ou code incorrect.');
  const n = await demanderFins('l.user_id = $1', req.userId, 'livreur');
  if (n) return refus(res, 409, `Demande envoyée à ${n} boutique(s). Supprimez l’espace après leur accord.`);
  await db.query(`DELETE FROM shop_drivers WHERE user_id = $1`, [req.userId]);
  await db.query(`UPDATE users SET est_livreur = FALSE, bio = NULL, ville_livreur = NULL, date_naissance = NULL, moyen_transport = NULL WHERE id = $1`, [req.userId]);
  res.json({ ok: true });
}));

router.post('/compte/desactiver', requireAuth, route(async (req, res) => {
  if (!(await identiteConfirmee(req))) return refus(res, 403, 'Mot de passe ou code incorrect.');
  await db.query(`UPDATE users SET desactive_le = NOW() WHERE id = $1`, [req.userId]);
  await db.query(`UPDATE products SET actif = FALSE, suspendu = TRUE WHERE actif AND shop_id IN (${MES_BOUTIQUES})`, [req.userId]);
  await db.query(`DELETE FROM push_tokens WHERE user_id = $1`, [req.userId]).catch(() => {});
  res.json({ ok: true });
}));

router.post('/compte/supprimer', requireAuth, route(async (req, res) => {
  if (!(await identiteConfirmee(req))) return refus(res, 403, 'Mot de passe ou code incorrect.');
  const enCours = await db.query(
    `SELECT 1 FROM orders WHERE statut NOT IN ('livree', 'annulee') AND (client_id = $1 OR shop_id IN (${MES_BOUTIQUES})) LIMIT 1`,
    [req.userId]
  );
  if (enCours.rowCount) return refus(res, 409, 'Une commande est encore en cours. Termine-la ou annule-la avant de supprimer ton compte.');

  await require('../services/livraisons').preparer();
  const liens = await db.query(`SELECT 1 FROM shop_drivers WHERE actif AND (user_id = $1 OR shop_id IN (${MES_BOUTIQUES})) LIMIT 1`, [req.userId]);
  if (liens.rowCount) return refus(res, 409, 'Mets d’abord fin à tes collaborations boutique-livreur.');

  const secret = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  await require('../services/livraisons').preparer();
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE products SET actif = FALSE, suspendu = FALSE WHERE shop_id IN (${MES_BOUTIQUES})`, [req.userId]);
    await client.query(`UPDATE shops SET nom_boutique = 'Boutique supprimée', description = NULL, logo_url = NULL WHERE owner_id = $1`, [req.userId]);
    await client.query(`UPDATE orders SET adresse_livraison = NULL, note_client = NULL, position_lat = NULL, position_lng = NULL WHERE client_id = $1`, [req.userId]);
    for (const table of ['favorites', 'shop_team_members', 'shop_drivers']) await client.query(`DELETE FROM ${table} WHERE user_id = $1`, [req.userId]);
    await client.query(
      `UPDATE users SET nom = 'supprimé', prenom = 'Compte', email = 'supprime-' || id || '@compte.invalid', telephone = NULL, photo_profil_url = NULL,
       google_id = NULL, bio = NULL, ville_livreur = NULL, date_naissance = NULL, moyen_transport = NULL, est_livreur = FALSE, code_confirmation = NULL, mot_de_passe_hash = $2, supprime_le = NOW() WHERE id = $1`,
      [req.userId, secret]
    );
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  await db.query(`DELETE FROM push_tokens WHERE user_id = $1`, [req.userId]).catch(() => {});
  await db.query(`DELETE FROM notifications WHERE user_id = $1`, [req.userId]).catch(() => {});
  res.json({ ok: true });
}));

// ---- Notes des boutiques : une note par commande livrée
router.get('/commandes/:id/avis', requireAuth, route(async (req, res) => {
  const r = await db.query(`SELECT note, commentaire FROM reviews WHERE order_id::text = $1 AND client_id = $2`, [req.params.id, req.userId]);
  res.json({ avis: r.rows[0] || null });
}));

router.post('/commandes/:id/avis', requireAuth, route(async (req, res) => {
  const note = Number(req.body.note);
  if (!Number.isInteger(note) || note < 1 || note > 5) return refus(res, 400, 'Choisis une note de 1 à 5 étoiles.');
  const o = await db.query(`SELECT id, shop_id FROM orders WHERE id::text = $1 AND client_id = $2 AND statut = 'livree'`, [req.params.id, req.userId]);
  if (!o.rows[0]) return refus(res, 403, 'La note est possible après la livraison.');
  const commentaire = String(req.body.commentaire || '').trim().slice(0, 500) || null;
  const r = await db.query(
    `INSERT INTO reviews (shop_id, client_id, order_id, note, commentaire)
     SELECT $1, $2, $3, $4, $5 WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE order_id = $3)`,
    [o.rows[0].shop_id, req.userId, o.rows[0].id, note, commentaire]
  );
  if (!r.rowCount) return refus(res, 409, 'Tu as déjà noté cette commande.');
  notifierAvis(o.rows[0].id, note);
  res.status(201).json({ avis: { note, commentaire } });
}));

router.get('/boutiques/:id/a-noter', requireAuth, route(async (req, res) => {
  const r = await db.query(
    `SELECT o.id FROM orders o WHERE o.shop_id::text = $1 AND o.client_id = $2 AND o.statut = 'livree'
     AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_id = o.id) ORDER BY o.created_at DESC LIMIT 1`,
    [req.params.id, req.userId]
  );
  res.json({ order_id: r.rows[0]?.id || null });
}));

router.get('/boutiques/:id/avis', route(async (req, res) => {
  const filtre = `FROM reviews r JOIN users u ON u.id = r.client_id WHERE r.shop_id::text = $1`;
  const [total, liste] = await Promise.all([
    db.query(`SELECT COALESCE(AVG(r.note), 0)::float AS moyenne, COUNT(*)::int AS nombre ${filtre}`, [req.params.id]),
    db.query(`SELECT r.id, r.note, r.commentaire, r.created_at, u.prenom ${filtre} ORDER BY r.created_at DESC LIMIT 10`, [req.params.id]),
  ]);
  res.json({ ...total.rows[0], avis: liste.rows });
}));

module.exports = router;
