const db = require('../config/database');
const { isUuid } = require('../middleware/auth');
const { SELECT_PRODUIT, GROUPE_PRODUIT } = require('../services/produitsSql');

// Produits favoris d'un compte (table « favorites »). Seuls les produits encore en vente sont renvoyés.
const MAX_FAVORIS = 200;

// GET /api/account/favoris - Produits favoris, du plus récent au plus ancien (même forme que l'accueil)
async function listerFavoris(req, res, next) {
  try {
    const result = await db.query(
      `${SELECT_PRODUIT}
       WHERE p.actif = TRUE AND p.id IN (SELECT product_id FROM favorites WHERE user_id = $1)
       ${GROUPE_PRODUIT}
       ORDER BY (SELECT f.created_at FROM favorites f WHERE f.user_id = $1 AND f.product_id = p.id) DESC
       LIMIT ${MAX_FAVORIS}`,
      [req.userId]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
}

// GET /api/account/favoris/ids - Seulement les identifiants (pour afficher les cœurs rapidement)
async function idsFavoris(req, res, next) {
  try {
    const result = await db.query(
      `SELECT f.product_id FROM favorites f JOIN products p ON p.id = f.product_id
       WHERE f.user_id = $1 AND p.actif = TRUE
       ORDER BY f.created_at DESC LIMIT ${MAX_FAVORIS}`,
      [req.userId]
    );
    res.json(result.rows.map((r) => r.product_id));
  } catch (err) {
    next(err);
  }
}

// POST /api/products/:productId/favori - Ajoute un favori (produit en vente obligatoire, 200 favoris au maximum)
async function ajouterFavori(req, res, next) {
  try {
    const { productId } = req.params;
    if (!isUuid(productId)) return res.status(404).json({ error: 'Produit introuvable.' });

    const produit = await db.query(`SELECT 1 FROM products WHERE id = $1 AND actif = TRUE`, [productId]);
    if (produit.rows.length === 0) return res.status(404).json({ error: 'Produit introuvable.' });

    const deja = await db.query(`SELECT 1 FROM favorites WHERE user_id = $1 AND product_id = $2`, [req.userId, productId]);
    if (deja.rows.length === 0) {
      const compte = await db.query(`SELECT COUNT(*)::int AS nombre FROM favorites WHERE user_id = $1`, [req.userId]);
      if (compte.rows[0].nombre >= MAX_FAVORIS) {
        return res.status(400).json({ error: `Vous avez atteint la limite de ${MAX_FAVORIS} favoris. Retirez-en un pour en ajouter un autre.` });
      }
      await db.query(
        `INSERT INTO favorites (user_id, product_id) VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO NOTHING`,
        [req.userId, productId]
      );
    }
    res.json({ favori: true });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/products/:productId/favori - Retire un favori
async function retirerFavori(req, res, next) {
  try {
    const { productId } = req.params;
    if (!isUuid(productId)) return res.status(404).json({ error: 'Produit introuvable.' });
    await db.query(`DELETE FROM favorites WHERE user_id = $1 AND product_id = $2`, [req.userId, productId]);
    res.json({ favori: false });
  } catch (err) {
    next(err);
  }
}

module.exports = { listerFavoris, idsFavoris, ajouterFavori, retirerFavori };
