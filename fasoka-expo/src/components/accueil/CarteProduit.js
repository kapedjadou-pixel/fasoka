import React, { useState } from 'react';
import { View, Text, Image, Pressable, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { OMBRE } from '../../theme/ombre';
import { POLICE_FORTE } from '../../theme/polices';
import { fcfa } from '../dashboard/format';
import { miniature } from '../messagerie/formatage';
import { SEUIL_POPULAIRE, JOURS_NOUVEAU } from '../../config/accueil';
import { useFavoris } from '../../context/FavorisContext';

const VERT = '#1E9E4A';

// Carte produit de l'accueil : photo carrée allégée, badges (Nouveau, Populaire, Rupture), nom, prix en F CFA,
// boutique (vérifiée ou non) et ville, disponibilité, bouton d'ajout au panier. Les badges viennent des données réelles.
export default function CarteProduit({ produit, largeur, onPress, onAjouter, onContacter, onBoutique, ajoute, peutContacter = true }) {
  const [survol, setSurvol] = useState(false);
  const { estFavori, basculer } = useFavoris();
  const favori = estFavori(produit.id);
  const stock = Number(produit.stock_quantite) || 0;
  const rupture = stock <= 0;
  const faible = !rupture && stock <= 5;
  const photos = (produit.images || []).filter((i) => typeof i === 'string');
  const nouveau = produit.created_at && Date.now() - new Date(produit.created_at).getTime() < JOURS_NOUVEAU * 86400000;
  const populaire = Number(produit.ventes_30j) >= SEUIL_POPULAIRE;
  const couleurStock = rupture ? COLORS.gris : faible ? COLORS.rouge : VERT;

  return (
    <Pressable
      onPress={() => onPress(produit)}
      onHoverIn={() => setSurvol(true)}
      onHoverOut={() => setSurvol(false)}
      style={[styles.carte, { width: largeur }, survol && styles.carteSurvol]}
      accessibilityRole="button"
      accessibilityLabel={`Voir ${produit.nom}, ${fcfa(produit.prix)}${rupture ? ', rupture de stock' : ''}`}
    >
      <View style={styles.zonePhoto}>
        {photos[0] ? (
          <Image source={{ uri: miniature(photos[0], 420) }} style={[styles.photo, rupture && { opacity: 0.45 }]} resizeMode="cover" />
        ) : (
          <View style={styles.sansPhoto}><Ionicons name="cube-outline" size={34} color={COLORS.gris} /></View>
        )}

        <View style={styles.badges}>
          {nouveau ? <Text style={[styles.badge, { backgroundColor: COLORS.rouge, color: COLORS.blanc }]}>Nouveau</Text> : null}
          {populaire ? <Text style={[styles.badge, { backgroundColor: COLORS.noir, color: COLORS.or }]}>Populaire</Text> : null}
          {rupture ? <Text style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.92)', color: COLORS.gris }]}>Rupture</Text> : null}
        </View>

        <TouchableOpacity
          style={styles.coeur}
          onPress={() => basculer(produit)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityState={{ selected: favori }}
          accessibilityLabel={favori ? `Retirer ${produit.nom} des favoris` : `Ajouter ${produit.nom} aux favoris`}
        >
          <Ionicons name={favori ? 'heart' : 'heart-outline'} size={19} color={favori ? COLORS.rouge : COLORS.noir} />
        </TouchableOpacity>

        {photos.length > 1 ? (
          <View style={styles.nombrePhotos}>
            <Ionicons name="images-outline" size={11} color={COLORS.blanc} />
            <Text style={styles.nombrePhotosTexte}>{photos.length}</Text>
          </View>
        ) : null}

      </View>

      <View style={styles.corps}>
        <Text numberOfLines={2} style={styles.nom}>{produit.nom}</Text>
        <View style={styles.ligneBoutique}>
          <TouchableOpacity style={{ flexShrink: 1 }} disabled={!onBoutique || !produit.nom_boutique} onPress={() => onBoutique(produit)} accessibilityRole="link" accessibilityLabel={`Voir la boutique ${produit.nom_boutique || ''}`}>
            <Text numberOfLines={1} style={styles.boutique}>{produit.nom_boutique || 'Boutique'}</Text>
          </TouchableOpacity>
          {produit.badge_verifie ? <Ionicons name="checkmark-circle" size={13} color="#2563EB" /> : null}
        </View>
        <Text style={styles.prix}>{fcfa(produit.prix)}</Text>
        {produit.ville ? (
          <View style={styles.ligneVille}>
            <Ionicons name="location-outline" size={12} color={COLORS.gris} />
            <Text numberOfLines={1} style={styles.ville}>{produit.ville}</Text>
          </View>
        ) : null}
        <View style={styles.ligneStock}>
          <View style={[styles.point, { backgroundColor: couleurStock }]} />
          <Text style={[styles.stock, { color: couleurStock }]}>
            {rupture ? 'Rupture de stock' : faible ? `Plus que ${stock}` : 'En stock'}
          </Text>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity onPress={() => onPress(produit)} hitSlop={8} accessibilityRole="button">
            <Text style={styles.voir}>Voir</Text>
          </TouchableOpacity>
          {peutContacter && onContacter ? (
            <TouchableOpacity onPress={() => onContacter(produit)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Écrire à ${produit.nom_boutique || 'la boutique'}`}>
              <Ionicons name="chatbubble-ellipses-outline" size={17} color={COLORS.marine} />
            </TouchableOpacity>
          ) : null}
          <View style={{ flex: 1 }} />
          {!rupture ? (
            <TouchableOpacity
              style={[styles.ajout, ajoute && { backgroundColor: VERT }]}
              onPress={() => onAjouter(produit)}
              accessibilityRole="button"
              accessibilityLabel={`Ajouter ${produit.nom} au panier`}
            >
              <Ionicons name={ajoute ? 'checkmark' : 'add'} size={22} color={ajoute ? COLORS.blanc : COLORS.marine} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: { ...OMBRE, backgroundColor: COLORS.blanc, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.blanc },
  carteSurvol: { borderColor: COLORS.or, shadowColor: '#0E2A6E', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  ligneVille: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  ville: { fontSize: 11, color: COLORS.gris, flexShrink: 1 },
  ligneStock: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  point: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  zonePhoto: { aspectRatio: 1, margin: 6, borderRadius: 12, overflow: 'hidden', backgroundColor: COLORS.creme },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 },
  voir: { fontSize: 12, fontWeight: '800', color: COLORS.orange },
  photo: { width: '100%', height: '100%' },
  sansPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badges: { position: 'absolute', left: 8, top: 8, gap: 4, alignItems: 'flex-start' },
  badge: { fontSize: 10.5, fontWeight: '800', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  coeur: { position: 'absolute', right: 8, top: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center', elevation: 2 },
  nombrePhotos: { position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(14,42,110,0.55)', borderRadius: 9, paddingHorizontal: 7, paddingVertical: 3 },
  nombrePhotosTexte: { color: COLORS.blanc, fontSize: 10.5, fontWeight: '700', marginLeft: 3 },
  ajout: { width: 36, height: 40, borderRadius: 18, backgroundColor: COLORS.jaune, alignItems: 'center', justifyContent: 'center' },
  corps: { flexGrow: 1, paddingHorizontal: 10, paddingVertical: 8 },
  nom: { fontSize: 13, fontWeight: '800', color: COLORS.marine, lineHeight: 17 },
  prix: { fontSize: 19, fontFamily: POLICE_FORTE, color: COLORS.marine, marginTop: 'auto', paddingTop: 14 },
  ligneBoutique: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  boutique: { fontSize: 11.5, color: COLORS.gris },
  stock: { fontSize: 11.5, fontWeight: '700' },
});
