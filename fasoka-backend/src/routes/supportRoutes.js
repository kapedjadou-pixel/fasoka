const express = require('express');
const db = require('../config/database');
const L = require('../services/livraisons');
const C = require('../services/collaborations');

// Page de décision ouverte depuis l'email du support (lien secret à usage unique)
const router = express.Router();
const html = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (res, corps) => res.set('Cache-Control', 'no-store').send(
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Support FASOKA</title>
   <body style="font-family:sans-serif;max-width:480px;margin:32px auto;padding:0 16px;color:#0E2A6E">${corps}`);

async function trouver(jeton) {
  await L.preparer();
  const r = await db.query(`SELECT id FROM shop_drivers WHERE support_jeton = $1`, [C.empreinte(jeton)]);
  return r.rows[0] && C.lien(r.rows[0].id);
}
const PERIME = '<h2>Demande déjà traitée ou lien invalide.</h2>';

// L'affichage ne décide rien (les messageries ouvrent parfois les liens toutes seules)
router.get('/:jeton', async (req, res, next) => {
  try {
    const l = await trouver(req.params.jeton);
    if (!l) return page(res, PERIME);
    page(res, `<h2>Fin de collaboration</h2><p>${html(l.nom_boutique)} et ${html(l.prenom)}</p><p>Demandée par : ${html(l.fin_par)}</p>
      <p>Motif : ${html(l.fin_motif)}</p><p>Courses en cours : ${l.en_cours} (réattribuées si vous acceptez)</p>
      <form method="post" action="?d=accepter"><button style="padding:12px 24px">Accepter</button></form><br>
      <form method="post" action="?d=refuser"><button style="padding:12px 24px">Refuser</button></form>`);
  } catch (e) { next(e); }
});

router.post('/:jeton', async (req, res, next) => {
  try {
    const l = await trouver(req.params.jeton);
    if (!l || !['accepter', 'refuser'].includes(req.query.d)) return page(res, PERIME);
    const oui = req.query.d === 'accepter';
    if (oui) await C.terminer(l);
    else {
      await db.query(`UPDATE shop_drivers SET ${C.EFFACER_FIN} WHERE id = $1`, [l.id]);
      await L.attribuer(l.shop_id);
    }
    for (const cote of ['livreur', 'boutique']) {
      C.prevenir(l, cote, 'Candidature : décision du support', oui ? 'La fin de collaboration est validée.' : 'La demande de fin est refusée.');
    }
    page(res, `<h2>Décision enregistrée : ${oui ? 'acceptée' : 'refusée'}.</h2>`);
  } catch (e) { next(e); }
});

module.exports = router;
