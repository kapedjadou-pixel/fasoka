import React, { useEffect, useState } from 'react';
import { Modal, View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { ApiClient } from '../../api/apiClient';
import BoutiquePage from '../BoutiquePage';
import ProductDetail from '../ProductDetail';
import Avatar from './Avatar';
import { COLORS } from '../../theme/colors';

export default function ProfilInterlocuteur({ conversation, cote, onFermer }) {
  const [profil, setProfil] = useState(null);
  const [produit, setProduit] = useState(null);

  useEffect(() => {
    ApiClient.get(`/gestion/conversations/${conversation.id}/profil`, { cote }).then(setProfil).catch(onFermer);
  }, []);

  if (cote === 'client' && profil) {
    return produit ? (
      <ProductDetail key={produit.id} produit={produit} onFermer={() => setProduit(null)} onContacter={onFermer}
        onVoirPanier={onFermer} onOuvrirAutre={setProduit} onOuvrirBoutique={() => setProduit(null)} />
    ) : (
      <BoutiquePage boutiqueId={profil.shop_id} onFermer={onFermer} onOuvrirProduit={setProduit} onContacter={onFermer} />
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFermer}>
      <Pressable style={styles.fond} onPress={onFermer}>
        <View style={styles.boite}>
          {!profil ? <ActivityIndicator color={COLORS.jaune} /> : (
            <>
              <Avatar uri={profil.photo_profil_url} nom={conversation.titre} taille={88} />
              <Text style={styles.nom}>{profil.prenom} {profil.nom}</Text>
              {profil.ville ? <Text style={styles.info}>{profil.ville}</Text> : null}
              <Text style={styles.info}>Inscrit le {new Date(profil.created_at).toLocaleDateString('fr-FR')}</Text>
            </>
          )}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  boite: { width: '100%', maxWidth: 320, backgroundColor: COLORS.blanc, borderRadius: 22, padding: 24, alignItems: 'center', gap: 6 },
  nom: { fontSize: 18, fontWeight: '900', color: COLORS.marine, marginTop: 8 },
  info: { fontSize: 13, color: COLORS.gris },
});
