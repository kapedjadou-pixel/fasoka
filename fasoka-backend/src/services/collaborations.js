const crypto = require('crypto');
const db = require('../config/database');
const L = require('./livraisons');
const { notifier } = require('./notifications');

const empreinte = (j) => crypto.createHash('sha256').update(String(j)).digest('hex');
const EFFACER_FIN = `fin_par = NULL, fin_motif = NULL, fin_le = NULL, fin_refusee = FALSE, support_jeton = NULL`;

async function lien(id) {
  const r = await db.query(
    `SELECT l.*, s.owner_id, s.nom_boutique, u.prenom, (${L.CHARGE})::int AS en_cours
     FROM shop_drivers l JOIN shops s ON s.id = l.shop_id JOIN users u ON u.id = l.user_id WHERE l.id = $1`, [id]);
  return r.rows[0];
}

function prevenir(l, cote, titre, texte) {
  return notifier([cote === 'livreur' ? l.user_id : l.owner_id], { type: 'livraison', cote, titre, texte, cible: { id: l.shop_id } });
}

// Les courses d'un livreur écarté repartent vers les autres
async function liberer(driverId, shopId) {
  await db.query(
    `UPDATE deliveries d SET driver_id = NULL, partie_le = NULL, essais = 0 FROM orders o
     WHERE o.id = d.order_id AND d.driver_id = $1 AND o.statut NOT IN ('livree', 'annulee')`, [driverId]);
  await L.attribuer(shopId);
}

async function demanderFin(l, par, motif) {
  await db.query(`UPDATE shop_drivers SET fin_par = $2, fin_motif = $3, fin_le = NOW(), fin_refusee = FALSE, support_jeton = NULL WHERE id = $1`, [l.id, par, motif]);
  const vers = par === 'boutique' ? 'livreur' : 'boutique';
  await prevenir(l, vers, 'Candidature : demande de fin',
    `${par === 'boutique' ? l.nom_boutique : l.prenom} demande à mettre fin à la collaboration. Confirmez ou refusez.`);
}

async function terminer(l) {
  await liberer(l.id, l.shop_id);
  await db.query(`DELETE FROM shop_drivers WHERE id = $1`, [l.id]);
}

module.exports = { empreinte, EFFACER_FIN, lien, prevenir, liberer, demanderFin, terminer };
