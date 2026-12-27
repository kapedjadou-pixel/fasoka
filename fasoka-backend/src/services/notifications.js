const db = require('../config/database');

// Notifications enregistrées dans l'application + alertes sur le téléphone (service push d'Expo)
let pret = null;
function initialiser() {
  if (!pret) {
    pret = db.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id BIGSERIAL PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type VARCHAR(20) NOT NULL,
        cote VARCHAR(10) NOT NULL,
        titre TEXT NOT NULL,
        texte TEXT NOT NULL,
        cible JSONB NOT NULL,
        lu BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id DESC);
      ALTER TABLE notifications ADD COLUMN IF NOT EXISTS archivee BOOLEAN NOT NULL DEFAULT FALSE;
      CREATE TABLE IF NOT EXISTS push_tokens (
        token TEXT PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE
      );`).catch((e) => { pret = null; throw e; });
  }
  return pret;
}

async function pousser(userIds, n) {
  const { rows } = await db.query(`SELECT token FROM push_tokens WHERE user_id = ANY($1::uuid[])`, [userIds]);
  if (!rows.length) return;
  const reponse = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rows.map((r) => ({
      to: r.token, title: n.titre, body: n.texte, sound: 'default', priority: 'high', channelId: 'default',
      data: { type: n.type, cote: n.cote, cible: n.cible },
    }))),
  });
  const { data = [] } = await reponse.json();
  const perimes = rows.filter((r, i) => data[i]?.details?.error === 'DeviceNotRegistered').map((r) => r.token);
  if (perimes.length) await db.query(`DELETE FROM push_tokens WHERE token = ANY($1)`, [perimes]);
}

async function creer(userIds, n) {
  if (!userIds.length) return;
  await initialiser();
  // Une seule notification non lue par conversation
  if (n.type === 'message') {
    await db.query(
      `DELETE FROM notifications WHERE user_id = ANY($1::uuid[]) AND type = 'message' AND NOT lu AND cible->>'id' = $2`,
      [userIds, String(n.cible.id)]
    );
  }
  await db.query(
    `INSERT INTO notifications (user_id, type, cote, titre, texte, cible)
     SELECT unnest($1::uuid[]), $2, $3, $4, $5, $6`,
    [userIds, n.type, n.cote, n.titre, n.texte, JSON.stringify(n.cible)]
  );
  await pousser(userIds, n);
}

async function vendeurs(shopId) {
  const { rows } = await db.query(
    `SELECT owner_id AS id FROM shops WHERE id = $1
     UNION SELECT user_id FROM shop_team_members WHERE shop_id = $1 AND user_id IS NOT NULL`,
    [shopId]
  );
  return rows.map((r) => r.id);
}

// Les notifications ne doivent jamais faire échouer l'action principale
const sansBloquer = (fn) => (...args) => fn(...args).catch((e) => console.error('Notification non envoyée :', e.message));

const notifierMessage = sansBloquer(async (conversationId, expediteur, message) => {
  const { rows } = await db.query(
    `SELECT c.client_id, c.shop_id, c.genre, c.livreur_id, l.prenom AS livreur_prenom, s.nom_boutique, s.logo_url, u.prenom, u.nom
     FROM conversations c JOIN shops s ON s.id = c.shop_id JOIN users u ON u.id = c.client_id LEFT JOIN users l ON l.id = c.livreur_id WHERE c.id = $1`,
    [conversationId]
  );
  const c = rows[0];
  if (!c) return;
  const apercu = message.contenu ? message.contenu.slice(0, 120) : { image: 'Photo', audio: 'Message vocal', video: 'Vidéo' }[message.type] || 'Pièce jointe';
  const envoyer = (ids, cote, auteurLivreur, coteConversation) => creer(ids, {
    type: 'message', cote, titre: `Message de ${auteurLivreur}`, texte: apercu,
    cible: { id: conversationId, titre: auteurLivreur, avatar: null, cote: coteConversation },
  });
  if (c.genre === 'equipe') {
    return expediteur === 'client'
      ? envoyer(await vendeurs(c.shop_id), 'boutique', `${c.livreur_prenom} · Livreur`, 'boutique')
      : envoyer([c.livreur_id], 'livreur', c.nom_boutique, 'client');
  }
  if (c.genre === 'course') {
    return expediteur === 'client'
      ? envoyer([c.livreur_id], 'livreur', `${c.prenom} · Client`, 'boutique')
      : envoyer([c.client_id], 'client', `${c.livreur_prenom} · Livreur`, 'client');
  }
  const versClient = expediteur === 'boutique';
  const auteur = versClient ? c.nom_boutique : `${c.prenom} ${c.nom}`;
  const types = { image: 'Photo', audio: 'Message vocal', video: 'Vidéo' };
  await creer(versClient ? [c.client_id] : await vendeurs(c.shop_id), {
    type: 'message',
    cote: versClient ? 'client' : 'boutique',
    titre: `Message de ${auteur}`,
    texte: message.contenu ? message.contenu.slice(0, 120) : types[message.type] || 'Pièce jointe',
    cible: { id: conversationId, titre: auteur, avatar: versClient ? c.logo_url : null },
  });
});

async function commande(orderId) {
  const { rows } = await db.query(
    `SELECT o.id, o.client_id, o.shop_id, s.nom_boutique FROM orders o JOIN shops s ON s.id = o.shop_id WHERE o.id = $1`,
    [orderId]
  );
  const c = rows[0];
  return c && { ...c, numero: String(c.id).slice(0, 8).toUpperCase() };
}

const notifierNouvelleCommande = sansBloquer(async (orderId) => {
  const c = await commande(orderId);
  if (!c) return;
  await creer(await vendeurs(c.shop_id), {
    type: 'commande', cote: 'boutique', titre: 'Nouvelle commande',
    texte: `Commande n° ${c.numero} à traiter.`, cible: { id: c.id },
  });
});

const STATUTS = { confirmee: 'confirmée', en_preparation: 'en préparation', prete: 'prête', livree: 'livrée', annulee: 'annulée' };

const notifierStatut = sansBloquer(async (orderId, statut) => {
  const c = STATUTS[statut] && (await commande(orderId));
  if (!c) return;
  await creer([c.client_id], {
    type: 'commande', cote: 'client', titre: `Commande ${STATUTS[statut]}`,
    texte: `Votre commande n° ${c.numero} chez ${c.nom_boutique} est ${STATUTS[statut]}.`, cible: { id: c.id },
  });
});

// À appeler quand le paiement réel (Mixx / Flooz) sera confirmé par l'opérateur
const notifierPaiement = sansBloquer(async (orderId) => {
  const c = await commande(orderId);
  if (!c) return;
  const base = { type: 'paiement', titre: 'Paiement confirmé', texte: `Paiement reçu pour la commande n° ${c.numero}.`, cible: { id: c.id } };
  await creer([c.client_id], { ...base, cote: 'client' });
  await creer(await vendeurs(c.shop_id), { ...base, cote: 'boutique' });
});

const notifierAvis = sansBloquer(async (orderId, note) => {
  const c = await commande(orderId);
  if (!c) return;
  await creer(await vendeurs(c.shop_id), {
    type: 'avis', cote: 'boutique', titre: 'Nouvel avis client', texte: `Note ${note}/5 pour la commande n° ${c.numero}.`, cible: { id: c.id },
  });
});

const notifier = sansBloquer(creer);

module.exports = { notifier, vendeurs, notifierAvis, initialiser, notifierMessage, notifierNouvelleCommande, notifierStatut, notifierPaiement };
