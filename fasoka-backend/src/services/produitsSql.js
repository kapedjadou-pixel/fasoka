// Requête commune pour lire des produits « prêts à afficher » : produit + boutique (nom, ville, badge, logo)
// + photos dans l'ordre choisi par la boutique + ventes des 30 derniers jours (commandes livrées).
// Utilisée par l'accueil, les favoris et les produits similaires : elle se complète par un WHERE, un GROUPE_PRODUIT
// et un ORDER BY.
const SELECT_PRODUIT = `
  SELECT p.*, s.nom_boutique, s.ville, s.badge_verifie, s.logo_url AS boutique_logo,
         COALESCE(json_agg(pi.image_url ORDER BY pi.ordre, pi.id) FILTER (WHERE pi.image_url IS NOT NULL), '[]') AS images,
         v.ventes_30j
  FROM products p
  JOIN shops s ON s.id = p.shop_id
  LEFT JOIN product_images pi ON pi.product_id = p.id
  LEFT JOIN LATERAL (
    SELECT COALESCE(SUM(oi.quantite), 0)::int AS ventes_30j
    FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE oi.product_id = p.id AND o.statut = 'livree' AND o.updated_at > NOW() - INTERVAL '30 days'
  ) v ON TRUE`;

const GROUPE_PRODUIT = 'GROUP BY p.id, s.id, v.ventes_30j';

module.exports = { SELECT_PRODUIT, GROUPE_PRODUIT };
