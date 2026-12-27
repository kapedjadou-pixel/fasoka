import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiClient, ApiException } from '../api/apiClient';
import Avatar from './messagerie/Avatar';
import useEcrire from '../hooks/useEcrire';
import { ActionsCollaboration } from './Collaboration';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

// Dans « Ma boutique » : livreurs et livraisons en cours
export function GestionLivreurs({ shopId }) {
  const [d, setD] = useState(null);
  const [identifiant, setIdentifiant] = useState('');
  const [message, setMessage] = useState(null);
  const ecrire = useEcrire('boutique', setMessage);

  const charger = useCallback(() => ApiClient.get(`/livraisons/boutiques/${shopId}`).then(setD).catch(() => {}), [shopId]);
  useEffect(() => { charger(); }, [charger]);

  const [zone, setZone] = useState('equipe'); // carte où afficher l'erreur
  async function faire(action, ou = 'equipe') {
    setMessage(null);
    setZone(ou);
    try { await action(); } catch (e) { setMessage(e instanceof ApiException ? e.message : 'Action impossible.'); }
    charger();
  }

  if (!d) return <Text style={styles.texte}>Chargement… (page réservée au propriétaire de la boutique)</Text>;
  const actifs = d.livreurs.filter((l) => l.actif && !l.suspendu);

  const demandes = d.livreurs.filter((l) => !l.boutique_ok);
  const equipe = d.livreurs.filter((l) => l.boutique_ok);
  const erreur = (ou) => (message && zone === ou ? <Text style={[styles.texte, { color: COLORS.rouge }]}>{message}</Text> : null);
  const fiche = (l) => (
        <View key={l.id} style={styles.ligne}>
          <Avatar uri={l.photo_profil_url} nom={l.prenom} taille={44} />
          <View style={{ flex: 1 }}>
            <Text style={styles.nom}>{l.prenom} {l.nom}</Text>
            {l.actif || l.candidature ? <Text style={styles.texte}>{[l.telephone, l.moyen_transport, l.ville, l.date_naissance].filter(Boolean).join(' · ')}</Text> : null}
            {l.bio ? <Text style={styles.texte}>{l.bio}</Text> : null}
            <Text style={styles.texte}>{l.actif ? `${l.en_cours}/${d.capacite} commandes · ${l.disponible ? 'disponible' : 'indisponible'}` : !l.boutique_ok ? 'Candidature reçue' : l.candidature ? 'Acceptée, en attente de sa confirmation' : 'Invitation en attente'}</Text>
            {!l.boutique_ok ? (
              <>
                <Text style={styles.texte}>Rencontrez le candidat et vérifiez son identité avant d’accepter.</Text>
                <Pressable style={styles.bouton} onPress={() => faire(() => ApiClient.post(`/livraisons/boutiques/${shopId}/candidatures/${l.id}`, { accepter: true }), 'demandes')}>
                  <Text style={styles.nom}>Accepter</Text>
                </Pressable>
              </>
            ) : null}
          </View>
          {l.actif || l.candidature ? (
            <Pressable hitSlop={10} accessibilityLabel={`Écrire à ${l.prenom}`} onPress={() => ecrire({ shop_id: shopId, driver_id: l.id })}>
              <Ionicons name="chatbubble-ellipses" size={21} color={COLORS.marine} />
            </Pressable>
          ) : null}
          {!l.actif ? <Pressable hitSlop={10} accessibilityLabel={`Retirer ${l.prenom}`} onPress={() => faire(() => ApiClient.delete(`/livraisons/boutiques/${shopId}/${l.id}`), l.boutique_ok ? 'equipe' : 'demandes')}>
            <Ionicons name="person-remove" size={20} color={COLORS.rouge} />
          </Pressable> : null}
        </View>
  );

  return (
    <>
      {/* 1. Candidatures reçues */}
      <View style={styles.carte}>
        <Text style={styles.titre}>Demandes des livreurs ({demandes.length})</Text>
        <View style={styles.ligne}>
          <Text style={[styles.nom, { flex: 1 }]}>Je recherche un livreur</Text>
          <Switch value={d.recherche} onValueChange={(v) => faire(() => ApiClient.patch(`/livraisons/boutiques/${shopId}`, { recherche: v }), 'demandes')} />
        </View>
        {demandes.length === 0 ? <Text style={styles.texte}>Aucune demande pour le moment.</Text> : demandes.map(fiche)}
        {erreur('demandes')}
      </View>

      {/* 2. Équipe et livraisons */}
      <View style={styles.carte}>
        <Text style={styles.titre}>Mes livreurs ({equipe.length}/{d.max})</Text>
        {equipe.length === 0 ? <Text style={styles.texte}>Aucun livreur pour le moment.</Text> : equipe.map(fiche)}
        {d.livreurs.filter((l) => l.actif).map((l) => (
          <View key={`fin-${l.id}`} style={{ gap: 6 }}>
            <Text style={styles.nom}>Collaboration avec {l.prenom}</Text>
            <ActionsCollaboration lien={l} cote="boutique" onFait={charger} />
          </View>
        ))}
        {erreur('equipe')}
        {d.livraisons.length ? <Text style={styles.titre}>Livraisons en cours</Text> : null}
        {d.livraisons.map((l) => (
          <View key={l.order_id} style={{ gap: 6 }}>
            <Text style={styles.texte}>N° {String(l.order_id).slice(0, 8).toUpperCase()} · {l.partie_le ? 'en route' : l.driver_id ? 'attribuée' : 'en attente d’un livreur'}</Text>
            <View style={styles.puces}>
              {actifs.map((a) => (
                <Pressable key={a.id} style={[styles.puce, a.id === l.driver_id && { backgroundColor: COLORS.jaune }]} disabled={a.id === l.driver_id}
                  onPress={() => faire(() => ApiClient.post(`/livraisons/boutiques/${shopId}/commandes/${l.order_id}`, { driver_id: a.id }))}>
                  <Text style={styles.texte}>{a.prenom}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </View>

      {/* 3. Invitation directe */}
      {equipe.length < d.max ? (
        <View style={styles.carte}>
          <Text style={styles.titre}>Inviter un livreur</Text>
          <TextInput style={styles.champ} value={identifiant} onChangeText={setIdentifiant} autoCapitalize="none" placeholder="E-mail ou téléphone du livreur" placeholderTextColor={COLORS.gris} />
          <Pressable style={styles.bouton} onPress={() => faire(async () => { await ApiClient.post(`/livraisons/boutiques/${shopId}`, { identifiant }); setIdentifiant(''); }, 'invitation')}>
            <Text style={styles.nom}>Inviter ce livreur</Text>
          </Pressable>
          {erreur('invitation')}
        </View>
      ) : null}
    </>
  );
}

// Dans le détail d'une commande à livrer
export function SuiviLivraison({ orderId, cote, statut }) {
  const [l, setL] = useState(null);
  const [erreur, setErreur] = useState(null);
  const ecrire = useEcrire(cote, setErreur);
  useEffect(() => {
    ApiClient.get(`/livraisons/commandes/${orderId}`, { cote }).then((r) => setL(r.livraison)).catch(() => {});
  }, [orderId, cote, statut]);
  if (!l) return null;
  return (
    <View style={styles.carte}>
      <Text style={styles.titre}>{l.en_route ? 'Colis en route' : 'Livraison'}</Text>
      {l.livreur ? <Avatar uri={l.photo} nom={l.livreur} taille={48} /> : null}
      {l.transport || l.bio ? <Text style={styles.texte}>{[l.transport, l.bio].filter(Boolean).join(' · ')}</Text> : null}
      <Text style={styles.texte}>{l.livreur ? `Livreur : ${l.livreur}${l.telephone ? ` · ${l.telephone}` : ''}` : 'En attente d’un livreur.'}</Text>
      {cote === 'client' && l.code && l.livreur ? (
        <Pressable style={styles.bouton} onPress={() => ecrire({ order_id: orderId })}><Text style={styles.nom}>Écrire au livreur</Text></Pressable>
      ) : null}
      {erreur ? <Text style={styles.texte}>{erreur}</Text> : null}
      {l.code ? (
        <>
          <Text style={styles.code}>{l.code}</Text>
          <Text style={styles.texte}>Donnez ce code au livreur seulement après avoir reçu votre colis.</Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { ...OMBRE, backgroundColor: COLORS.blanc, borderRadius: 18, padding: 16, marginVertical: 10, gap: 10 },
  titre: { fontSize: 15, fontWeight: '900', color: COLORS.marine },
  nom: { fontSize: 13.5, fontWeight: '800', color: COLORS.marine },
  texte: { fontSize: 13, color: COLORS.noirClair },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  champ: { backgroundColor: COLORS.fond, borderRadius: 12, padding: 12, color: COLORS.marine },
  bouton: { backgroundColor: COLORS.jaune, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: { backgroundColor: COLORS.fond, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  code: { fontSize: 34, fontWeight: '900', letterSpacing: 10, color: COLORS.marine, textAlign: 'center' },
});
