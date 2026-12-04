import React, { useEffect, useState } from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { ApiClient, ApiException } from '../api/apiClient';
import { useAjoutPanier } from '../context/CartContext';
import { useFavoris } from '../context/FavorisContext';
import { mesureGrille } from '../config/accueil';
import CarteProduit from './accueil/CarteProduit';
import BandeauFavoris from './BandeauFavoris';

// « Mes favoris » : les produits mis de côté, avec le cœur pour les retirer. Un produit retiré disparaît tout de suite de la liste.
export default function FavorisPage({ onFermer, onOuvrirProduit, onOuvrirBoutique }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const grille = mesureGrille(width);
  const { estFavori } = useFavoris();
  const { demanderAjout, modale: modaleAjout } = useAjoutPanier();
  const [produits, setProduits] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [dernierAjout, setDernierAjout] = useState(null);

  async function charger() {
    setErreur(null);
    try {
      setProduits(await ApiClient.get('/account/favoris'));
    } catch (e) {
      setErreur(e instanceof ApiException ? e.message : 'Impossible de charger vos favoris.');
      setProduits((p) => p || []);
    }
  }

  useEffect(() => { charger(); }, []);

  function ajouter(produit) {
    demanderAjout(produit, 1, () => {
      setDernierAjout(produit.id);
      setTimeout(() => setDernierAjout(null), 1200);
    });
  }

  const visibles = (produits || []).filter((p) => estFavori(p.id));

  return (
    <Modal visible animationType="slide" onRequestClose={onFermer}>
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.barre}>
          <TouchableOpacity onPress={onFermer} style={styles.retour} accessibilityRole="button" accessibilityLabel="Retour">
            <Ionicons name="chevron-back" size={22} color={COLORS.noir} />
            <Text style={styles.retourTexte}>Retour</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={[styles.contenu, { paddingHorizontal: grille.marge }]}>
            <Text style={styles.titre}>Mes favoris{produits ? ` (${visibles.length})` : ''}</Text>

            {erreur ? (
              <TouchableOpacity style={styles.erreur} onPress={charger} accessibilityRole="button">
                <Text style={styles.erreurTexte}>{erreur} Touchez pour réessayer.</Text>
              </TouchableOpacity>
            ) : null}

            {produits === null ? (
              <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.or} />
            ) : visibles.length === 0 ? (
              <View style={styles.vide}>
                <Ionicons name="heart-outline" size={52} color={COLORS.gris} />
                <Text style={styles.videTitre}>Aucun favori pour le moment</Text>
                <Text style={styles.videTexte}>Touchez le cœur d’un produit pour le retrouver ici, sur tous vos appareils.</Text>
                <TouchableOpacity style={styles.bouton} onPress={onFermer} accessibilityRole="button">
                  <Text style={styles.boutonTexte}>Voir les produits</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: grille.ecart }}>
                {visibles.map((p) => (
                  <CarteProduit
                    key={p.id}
                    produit={p}
                    largeur={grille.largeurCarte}
                    ajoute={dernierAjout === p.id}
                    onPress={onOuvrirProduit}
                    onAjouter={ajouter}
                    onBoutique={onOuvrirBoutique ? (produit) => onOuvrirBoutique(produit.shop_id, {
                      id: produit.shop_id, nom_boutique: produit.nom_boutique, logo_url: produit.boutique_logo, ville: produit.ville, badge_verifie: produit.badge_verifie,
                    }) : null}
                    peutContacter={false}
                  />
                ))}
              </View>
            )}
          </View>
        </ScrollView>
        {modaleAjout}
        <BandeauFavoris />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.creme },
  barre: { backgroundColor: COLORS.blanc, borderBottomWidth: 1, borderBottomColor: '#ECE9E2', paddingHorizontal: 8 },
  retour: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, alignSelf: 'flex-start' },
  retourTexte: { fontSize: 15, fontWeight: '700', color: COLORS.noir },
  contenu: { width: '100%', maxWidth: 1400, alignSelf: 'center', paddingTop: 16 },
  titre: { fontSize: 22, fontWeight: '900', color: COLORS.noir, marginBottom: 14 },
  erreur: { backgroundColor: '#FDECEA', borderRadius: 10, padding: 10, marginBottom: 12 },
  erreurTexte: { color: COLORS.rouge, fontSize: 13 },
  vide: { alignItems: 'center', paddingVertical: 50 },
  videTitre: { fontSize: 17, fontWeight: '800', color: COLORS.noir, marginTop: 12 },
  videTexte: { fontSize: 13.5, color: COLORS.gris, textAlign: 'center', marginTop: 6, maxWidth: 320, lineHeight: 19 },
  bouton: { backgroundColor: COLORS.or, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 22, marginTop: 16 },
  boutonTexte: { fontWeight: '800', color: COLORS.noir },
});
