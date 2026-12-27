import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiClient, ApiException } from '../api/apiClient';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

function Etoiles({ note, taille = 16, onChoisir }) {
  return (
    <View style={{ flexDirection: 'row', gap: onChoisir ? 8 : 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChoisir} onPress={() => onChoisir(n)} accessibilityLabel={`${n} étoiles`}>
          <Ionicons name={n <= Math.round(note) ? 'star' : 'star-outline'} size={taille} color={COLORS.jaune} />
        </Pressable>
      ))}
    </View>
  );
}

// Dans le détail d'une commande livrée
export function NoterCommande({ orderId }) {
  const [avis, setAvis] = useState(undefined);
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    // En cas d'échec on affiche quand même le formulaire, avec le message d'erreur
    ApiClient.get(`/gestion/commandes/${orderId}/avis`).then((r) => setAvis(r.avis)).catch((e) => {
      setAvis(null);
      setErreur(e instanceof ApiException ? e.message : 'Notation indisponible : vérifie la connexion.');
    });
  }, [orderId]);

  async function envoyer() {
    try {
      const r = await ApiClient.post(`/gestion/commandes/${orderId}/avis`, { note, commentaire });
      setAvis(r.avis);
    } catch (e) {
      setErreur(e instanceof ApiException ? e.message : 'Envoi impossible.');
    }
  }

  if (avis === undefined) return null;
  return (
    <View style={styles.carte}>
      <Text style={styles.titre}>{avis ? 'Votre note' : 'Notez la boutique'}</Text>
      <Etoiles note={avis ? avis.note : note} taille={30} onChoisir={avis ? undefined : setNote} />
      {avis ? (avis.commentaire ? <Text style={styles.texte}>{avis.commentaire}</Text> : null) : (
        <>
          <TextInput style={styles.champ} value={commentaire} onChangeText={setCommentaire} maxLength={500} multiline placeholder="Commentaire (facultatif)" placeholderTextColor={COLORS.gris} />
          {erreur ? <Text style={styles.texte}>{erreur}</Text> : null}
          <Pressable style={[styles.bouton, !note && { opacity: 0.5 }]} disabled={!note} onPress={envoyer} accessibilityRole="button">
            <Text style={styles.boutonTexte}>Envoyer ma note</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

// Sur la page d'une boutique
export function AvisBoutique({ shopId }) {
  const [d, setD] = useState(null);
  const [aNoter, setANoter] = useState(null); // commande livrée pas encore notée
  useEffect(() => {
    ApiClient.get(`/gestion/boutiques/${shopId}/a-noter`).then((r) => setANoter(r.order_id)).catch(() => {});
    ApiClient.get(`/gestion/boutiques/${shopId}/avis`).then(setD).catch(() => {});
  }, [shopId]);
  if (!d) return null;
  return (
    <>
    {aNoter ? <NoterCommande orderId={aNoter} /> : null}
    <View style={styles.carte}>
      <Text style={styles.titre}>Avis clients</Text>
      {!aNoter ? <Text style={styles.texte}>La notation s’ouvre après la livraison d’une commande.</Text> : null}
      {d.nombre === 0 ? <Text style={styles.texte}>Pas encore d’avis.</Text> : (
        <View style={styles.moyenne}>
          <Text style={styles.chiffre}>{d.moyenne.toFixed(1).replace('.', ',')}</Text>
          <Etoiles note={d.moyenne} />
          <Text style={styles.texte}>({d.nombre})</Text>
        </View>
      )}
      {d.avis.map((a) => (
        <View key={a.id} style={styles.avis}>
          <View style={styles.moyenne}><Text style={styles.auteur}>{a.prenom}</Text><Etoiles note={a.note} taille={12} /></View>
          {a.commentaire ? <Text style={styles.texte}>{a.commentaire}</Text> : null}
        </View>
      ))}
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  carte: { ...OMBRE, backgroundColor: COLORS.blanc, borderRadius: 18, padding: 16, marginVertical: 12, gap: 8 },
  titre: { fontSize: 15, fontWeight: '900', color: COLORS.marine },
  texte: { fontSize: 13, color: COLORS.noirClair },
  champ: { backgroundColor: COLORS.fond, borderRadius: 12, padding: 12, minHeight: 60, color: COLORS.noir },
  bouton: { backgroundColor: COLORS.jaune, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  boutonTexte: { fontWeight: '900', color: COLORS.marine },
  moyenne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chiffre: { fontSize: 24, fontWeight: '900', color: COLORS.marine },
  avis: { borderTopWidth: 1, borderTopColor: COLORS.fond, paddingTop: 8, gap: 4 },
  auteur: { fontSize: 13, fontWeight: '800', color: COLORS.marine },
});
