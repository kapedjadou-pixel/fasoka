const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { requireAuth, requireShopAccess } = require('../middleware/auth');
const { dashboard } = require('../controllers/dashboardController');
const {
  createShop, myShops, getShop, getShopPublic, updateShop, followShop, suiviBoutique, unfollowShop, shopStats, uploadLogo,
} = require('../controllers/shopController');

router.post('/', requireAuth, createShop);
router.get('/mine', requireAuth, myShops);
router.get('/:shopId', getShop);
// Page boutique : informations publiques seulement
router.get('/:shopId/public', getShopPublic);
router.patch('/:shopId', requireAuth, requireShopAccess, updateShop);
router.post('/:shopId/logo', requireAuth, requireShopAccess, upload.single('image'), uploadLogo);
router.post('/:shopId/follow', requireAuth, followShop);
router.delete('/:shopId/follow', requireAuth, unfollowShop);
router.get('/:shopId/suivi', requireAuth, suiviBoutique);
router.get('/:shopId/stats', requireAuth, requireShopAccess, shopStats);
// Tableau de bord par période (équipe de la boutique uniquement)
router.get('/:shopId/dashboard', requireAuth, requireShopAccess, dashboard);

module.exports = router;
