const express = require('express');
const router = express.Router();
const { requireAuth, requireShopAccess, requireProductShopAccess } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  createProduct, listShopProducts, getProduct, categories, feed, accueil, suggestions, villes, similaires, updateProduct, stockAlerts, deleteProduct,
} = require('../controllers/productController');
const { ajouterFavori, retirerFavori } = require('../controllers/favorisController');
const {
  uploadProductImage, replaceProductImage, deleteProductImage, reorderProductImages,
} = require('../controllers/imageController');

router.get('/feed', feed);
router.get('/categories', categories);
router.get('/accueil', accueil);
router.get('/suggestions', suggestions);
router.get('/villes', villes);
// Produits de la même catégorie, et favoris (connexion obligatoire pour les favoris)
router.get('/:productId/similaires', similaires);
router.post('/:productId/favori', requireAuth, ajouterFavori);
router.delete('/:productId/favori', requireAuth, retirerFavori);
router.get('/shop/:shopId', listShopProducts);
router.post('/shop/:shopId', requireAuth, requireShopAccess, createProduct);
router.get('/shop/:shopId/alertes-stock', requireAuth, requireShopAccess, stockAlerts);
router.get('/:productId', getProduct);
// Modifier / désactiver un produit : réservé à l'équipe de la boutique qui le possède
router.patch('/:productId', requireAuth, requireProductShopAccess, updateProduct);
router.delete('/:productId', requireAuth, requireProductShopAccess, deleteProduct);

// Photos produit (champ multipart attendu : "image")
router.post('/:productId/images', requireAuth, upload.single('image'), uploadProductImage);
router.patch('/:productId/images/reorder', requireAuth, reorderProductImages);
// Remplacer une photo (même place, nouvelle image)
router.put('/:productId/images/:imageId', requireAuth, upload.single('image'), replaceProductImage);
router.delete('/:productId/images/:imageId', requireAuth, deleteProductImage);

module.exports = router;
