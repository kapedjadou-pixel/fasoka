const db = require('../config/database');

let pret = null;
function preparer() {
  if (!pret) {
    pret = db.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS desactive_le TIMESTAMP;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS supprime_le TIMESTAMP;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS suspendu BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE reviews ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES orders(id);
      ALTER TABLE reviews ADD COLUMN IF NOT EXISTS commentaire TEXT;
    `).catch((e) => { pret = null; throw e; });
  }
  return pret;
}

// Une nouvelle connexion réactive un compte désactivé et remet ses produits en vente
async function reactiver(userId) {
  await preparer();
  const r = await db.query(`UPDATE users SET desactive_le = NULL WHERE id = $1 AND desactive_le IS NOT NULL`, [userId]);
  if (r.rowCount) {
    await db.query(`UPDATE products SET actif = TRUE, suspendu = FALSE WHERE suspendu AND shop_id IN (SELECT id FROM shops WHERE owner_id = $1)`, [userId]);
  }
}

async function estSupprime(userId) {
  await preparer();
  const r = await db.query(`SELECT 1 FROM users WHERE id = $1 AND supprime_le IS NOT NULL`, [userId]);
  return r.rowCount > 0;
}

module.exports = { preparer, reactiver, estSupprime };
