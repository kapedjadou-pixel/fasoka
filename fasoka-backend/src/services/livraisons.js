const crypto = require('crypto');
const db = require('../config/database');
const { notifier, vendeurs } = require('./notifications');

const MAX_LIVREURS = 5;
const MAX_EN_COURS = 7;
// Une livraison occupe une place tant que sa commande n'est ni livrée ni annulée
const CHARGE = `SELECT COUNT(*) FROM deliveries d JOIN orders o ON o.id = d.order_id
  WHERE d.driver_id = l.id AND o.statut NOT IN ('livree', 'annulee')`;

let pret = null;
function preparer() {
  if (!pret) {
    pret = db.query(`
      CREATE TABLE IF NOT EXISTS shop_drivers (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        actif BOOLEAN NOT NULL DEFAULT FALSE,
        disponible BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE (shop_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS deliveries (
        order_id UUID PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
        shop_id UUID NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        driver_id UUID REFERENCES shop_drivers(id) ON DELETE SET NULL,
        code VARCHAR(4) NOT NULL,
        essais INTEGER NOT NULL DEFAULT 0,
        partie_le TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      );
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS position_lat DOUBLE PRECISION;
      ALTER TABLE orders ADD COLUMN IF NOT EXISTS position_lng DOUBLE PRECISION;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS ville_livreur VARCHAR(80);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS date_naissance DATE;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS moyen_transport VARCHAR(10);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS est_livreur BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE shops ADD COLUMN IF NOT EXISTS recherche_livreur BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS boutique_ok BOOLEAN NOT NULL DEFAULT TRUE;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS candidature BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS suspendu BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS fin_par VARCHAR(10);
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS fin_motif TEXT;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS fin_le TIMESTAMP;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS fin_refusee BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE shop_drivers ADD COLUMN IF NOT EXISTS support_jeton VARCHAR(64);
      ALTER TABLE shops ADD COLUMN IF NOT EXISTS supprimee_le TIMESTAMP;`).catch((e) => { pret = null; throw e; });
  }
  return pret;
}

const numero = (id) => String(id).slice(0, 8).toUpperCase();

// Distribue les livraisons en attente : le premier livreur jusqu'à 7, puis le suivant
async function attribuer(shopId) {
  await preparer();
  const client = await db.pool.connect();
  const attribuees = [];
  try {
    await client.query('BEGIN');
    // Une seule attribution à la fois par boutique
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [String(shopId)]);
    const attente = await client.query(
      `SELECT d.order_id FROM deliveries d JOIN orders o ON o.id = d.order_id
       WHERE d.shop_id = $1 AND d.driver_id IS NULL AND o.statut NOT IN ('livree', 'annulee') ORDER BY d.created_at`,
      [shopId]
    );
    for (const { order_id: orderId } of attente.rows) {
      const libre = await client.query(
        `SELECT l.id, l.user_id FROM shop_drivers l
         WHERE l.shop_id = $1 AND l.actif AND l.disponible AND NOT l.suspendu AND l.fin_par IS NULL AND (${CHARGE}) < ${MAX_EN_COURS}
         ORDER BY l.created_at LIMIT 1`,
        [shopId]
      );
      if (!libre.rows[0]) break;
      await client.query(`UPDATE deliveries SET driver_id = $1, partie_le = NULL WHERE order_id = $2`, [libre.rows[0].id, orderId]);
      attribuees.push({ orderId, userId: libre.rows[0].user_id });
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  for (const a of attribuees) {
    await notifier([a.userId], {
      type: 'livraison', cote: 'livreur', titre: 'Nouvelle livraison',
      texte: `La commande n° ${numero(a.orderId)} vous est attribuée.`, cible: { id: a.orderId },
    });
  }
}

// Appelé après chaque changement de statut ; ne fait jamais échouer la commande
async function suivreStatut(orderId, statut) {
  try {
    await preparer();
    const { rows } = await db.query(`SELECT shop_id, mode_livraison FROM orders WHERE id = $1`, [orderId]);
    const c = rows[0];
    if (!c || c.mode_livraison !== 'livraison_vendeur') return;
    if (statut === 'confirmee') {
      await db.query(
        `INSERT INTO deliveries (order_id, shop_id, code) VALUES ($1, $2, $3) ON CONFLICT (order_id) DO NOTHING`,
        [orderId, c.shop_id, String(crypto.randomInt(0, 10000)).padStart(4, '0')]
      );
    }
    if (['confirmee', 'livree', 'annulee'].includes(statut)) await attribuer(c.shop_id);
    if (statut === 'prete' || statut === 'annulee') {
      const d = await db.query(
        `SELECT l.user_id FROM deliveries d JOIN shop_drivers l ON l.id = d.driver_id WHERE d.order_id = $1`, [orderId]);
      if (d.rows[0]) {
        await notifier([d.rows[0].user_id], {
          type: 'livraison', cote: 'livreur', titre: statut === 'prete' ? 'Colis prêt' : 'Livraison annulée',
          texte: `Commande n° ${numero(orderId)} ${statut === 'prete' ? 'à récupérer à la boutique.' : 'annulée.'}`, cible: { id: orderId },
        });
      }
    }
  } catch (e) {
    console.error('Livraison non traitée :', e.message);
  }
}

module.exports = { preparer, attribuer, suivreStatut, vendeurs, numero, CHARGE, MAX_LIVREURS, MAX_EN_COURS };
