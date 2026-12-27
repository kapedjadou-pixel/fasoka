import React, { useState } from 'react';
import { View, Text, Image, Modal, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { ApiClient } from '../api/apiClient';
import { useFavoris } from '../context/FavorisContext';
import { useAjoutPanier } from '../context/CartContext';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

export default function FenetreFavoris() {
  const navigation = useNavigation();
  const { nombre, estFavori, basculer } = useFavoris();
  const { demanderAjout, modale } = useAjoutPanier();
  const [visible, setVisible] = useState(false);
  const [produits, setProduits] = useState(null);
  const [ajoute, setAjoute] = useState(null);
  const fermer = () => setVisible(false);

  function ouvrir() {
    setVisible(true);
    ApiClient.get('/account/favoris').then(setProduits).catch(() => setProduits((p) => p || []));
  }

  const liste = (produits || []).filter((p) => estFavori(p.id));
  const photo = (p) => p.image_principale || p.image_url || p.images?.[0]?.url || p.images?.[0]?.image_url || (typeof p.images?.[0] === 'string' ? p.images[0] : null);

  return (
    <>
      <Pressable style={styles.entete} onPress={ouvrir} accessibilityRole="button" accessibilityLabel={`Mes favoris, ${nombre}`}>
        {nombre > 0 ? <Ionicons name="heart" size={26} color={COLORS.rouge} /> : <MaterialCommunityIcons name="heart-plus-outline" size={27} color={COLORS.noirClair} />}
        {nombre > 0 ? <View style={styles.badge}><Text style={styles.badgeTexte}>{nombre > 99 ? '99+' : nombre}</Text></View> : null}
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={fermer}>
        <Pressable style={styles.fond} onPress={fermer}>
          <Pressable style={styles.fenetre} onPress={() => {}}>
            <Text style={styles.titre}>Mes favoris</Text>
            <ScrollView>
              {produits === null ? <ActivityIndicator style={{ margin: 24 }} color={COLORS.jaune} /> : null}
              {produits !== null && liste.length === 0 ? <Text style={styles.vide}>Aucun favori pour le moment.</Text> : null}
              {liste.map((p) => (
                <Pressable key={p.id} style={styles.ligne} onPress={() => { fermer(); navigation.navigate('Accueil', { produit: p, cle: Date.now() }); }}>
                  {photo(p) ? <Image source={{ uri: photo(p) }} style={styles.photo} /> : <View style={styles.photo} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nom} numberOfLines={1}>{p.nom}</Text>
                    <Text style={styles.prix}>{Number(p.prix).toLocaleString('fr-FR')} F CFA</Text>
                    <Text style={styles.info} numberOfLines={1}>{Number(p.stock_quantite) === 0 ? 'Rupture de stock' : p.nom_boutique}</Text>
                  </View>
                  {Number(p.stock_quantite) !== 0 ? (
                    <Pressable hitSlop={8} accessibilityLabel={`Ajouter ${p.nom} au panier`} onPress={() => demanderAjout(p, 1, () => setAjoute(p.id))}>
                      <Ionicons name={ajoute === p.id ? 'checkmark-circle' : 'cart'} size={24} color={COLORS.marine} />
                    </Pressable>
                  ) : null}
                  <Pressable hitSlop={8} accessibilityLabel={`Retirer ${p.nom} des favoris`} onPress={() => basculer(p)}>
                    <Ionicons name="heart-dislike" size={22} color={COLORS.rouge} />
                  </Pressable>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
        {modale}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  entete: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: COLORS.rouge, alignItems: 'center', justifyContent: 'center' },
  badgeTexte: { color: 'white', fontSize: 10, fontWeight: '800' },
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.35)', alignItems: 'flex-end', paddingTop: 70, paddingHorizontal: 12 },
  fenetre: { ...OMBRE, width: '100%', maxWidth: 380, maxHeight: '75%', backgroundColor: COLORS.blanc, borderRadius: 20, overflow: 'hidden' },
  titre: { fontSize: 17, fontWeight: '900', color: COLORS.marine, padding: 16 },
  vide: { textAlign: 'center', color: COLORS.gris, padding: 24 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.fond },
  photo: { width: 56, height: 56, borderRadius: 12, backgroundColor: COLORS.fond },
  nom: { fontSize: 13.5, fontWeight: '800', color: COLORS.marine },
  prix: { fontSize: 13.5, fontWeight: '900', color: COLORS.noir, marginTop: 2 },
  info: { fontSize: 11.5, color: COLORS.gris, marginTop: 2 },
});
