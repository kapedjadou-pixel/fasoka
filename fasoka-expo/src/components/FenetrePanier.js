import React from 'react';
import { View, Text, Image, Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCart } from '../context/CartContext';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

const fcfa = (n) => `${Number(n).toLocaleString('fr-FR')} F CFA`;

export default function FenetrePanier() {
  const navigation = useNavigation();
  const { items, changerQuantite, supprimer, nombreArticles, panierOuvert, setPanierOuvert } = useCart();
  const fermer = () => setPanierOuvert(false);
  const groupes = [...new Set(items.map((i) => i.product.shop_id))].map((id) => ({ id, lignes: items.filter((i) => i.product.shop_id === id) }));

  function acheter(boutique, produit) {
    fermer();
    navigation.navigate('Panier', { boutique, produit, direct: undefined });
  }

  return (
    <>
      <Pressable style={styles.entete} onPress={() => setPanierOuvert(true)} accessibilityRole="button" accessibilityLabel={`Panier, ${nombreArticles}`}>
        <Ionicons name="cart" size={26} color="#4F5BD5" />
        {nombreArticles > 0 ? <View style={styles.badge}><Text style={styles.badgeTexte}>{nombreArticles > 99 ? '99+' : nombreArticles}</Text></View> : null}
      </Pressable>

      <Modal visible={panierOuvert} transparent animationType="fade" onRequestClose={fermer}>
        <Pressable style={styles.fond} onPress={fermer}>
          <Pressable style={styles.fenetre} onPress={() => {}}>
            <Text style={styles.titre}>Mon panier</Text>
            <ScrollView>
              {items.length === 0 ? <Text style={styles.vide}>Votre panier est vide.</Text> : null}
              {groupes.map((g) => (
                <View key={g.id}>
                  <Text style={styles.boutique}>{g.lignes[0].product.nom_boutique || 'Boutique'}</Text>
                  {g.lignes.map(({ product: p, qte }) => {
                    const photo = p.image_principale || p.image_url || (typeof p.images?.[0] === 'string' ? p.images[0] : p.images?.[0]?.url);
                    return (
                      <View key={p.id} style={styles.ligne}>
                        {photo ? <Image source={{ uri: photo }} style={styles.photo} /> : <View style={styles.photo} />}
                        <View style={{ flex: 1 }}>
                          <Text style={styles.nom} numberOfLines={1}>{p.nom}</Text>
                          <Text style={styles.prix}>{fcfa(p.prix * qte)}</Text>
                          <View style={styles.quantite}>
                            <Pressable hitSlop={8} accessibilityLabel="Diminuer" onPress={() => changerQuantite(p.id, qte - 1)}><Ionicons name="remove-circle-outline" size={22} color={COLORS.marine} /></Pressable>
                            <Text style={styles.nom}>{qte}</Text>
                            <Pressable hitSlop={8} accessibilityLabel="Augmenter" onPress={() => changerQuantite(p.id, qte + 1)}><Ionicons name="add-circle-outline" size={22} color={COLORS.marine} /></Pressable>
                            <Pressable hitSlop={8} accessibilityLabel={`Retirer ${p.nom}`} onPress={() => supprimer(p.id)}><Ionicons name="trash-outline" size={19} color={COLORS.rouge} /></Pressable>
                          </View>
                        </View>
                        <Pressable style={styles.acheter} onPress={() => acheter(g.id, p.id)} accessibilityRole="button"><Text style={styles.acheterTexte}>Acheter</Text></Pressable>
                      </View>
                    );
                  })}
                  {g.lignes.length > 1 ? (
                    <Pressable style={styles.tout} onPress={() => acheter(g.id)} accessibilityRole="button">
                      <Text style={styles.toutTexte}>Tout commander · {fcfa(g.lignes.reduce((s, i) => s + i.product.prix * i.qte, 0))}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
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
  boutique: { backgroundColor: COLORS.fond, paddingHorizontal: 16, paddingVertical: 6, fontSize: 12, fontWeight: '900', color: COLORS.marine, textTransform: 'uppercase' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  photo: { width: 56, height: 56, borderRadius: 12, backgroundColor: COLORS.fond },
  nom: { fontSize: 13.5, fontWeight: '800', color: COLORS.marine },
  prix: { fontSize: 13.5, fontWeight: '900', color: COLORS.noir, marginTop: 2 },
  quantite: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  acheter: { backgroundColor: COLORS.jaune, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  acheterTexte: { fontSize: 13, fontWeight: '900', color: COLORS.marine },
  tout: { margin: 12, backgroundColor: COLORS.marine, borderRadius: 14, paddingVertical: 11, alignItems: 'center' },
  toutTexte: { color: COLORS.blanc, fontWeight: '800', fontSize: 13.5 },
});
