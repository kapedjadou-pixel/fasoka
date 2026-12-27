import React, { useEffect, useRef, useState } from 'react';
import {
  Modal, View, Text, Image, ScrollView, TouchableOpacity, Pressable, Platform, StyleSheet, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';
import { miniature } from './messagerie/formatage';

const NIVEAUX = [1, 1.5, 2, 3];

// Visionneuse des photos d'un produit, plein écran : zoom ×1 / ×1,5 / ×2 / ×3 (boutons + et −, ou double clic),
// déplacement dans l'image zoomée, flèches et vignettes pour changer de photo.
// Sur ordinateur : ← → changent de photo, + et − zooment, Échap ferme.
export default function VisionneusePhotos({ photos, indexInitial = 0, onFermer }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(Math.min(indexInitial, Math.max(0, photos.length - 1)));
  const [niveau, setNiveau] = useState(0);
  const dernierToucher = useRef(0);
  const defilementH = useRef(null);
  const defilementV = useRef(null);

  const zoom = NIVEAUX[niveau];
  const plusieurs = photos.length > 1;
  const largeurZone = width;
  const hauteurZone = Math.max(220, height - insets.top - insets.bottom - 60 - 64 - (plusieurs ? 84 : 0));

  function aller(i) {
    setIndex((i + photos.length) % photos.length);
    setNiveau(0);
  }
  const plus = () => setNiveau((n) => Math.min(NIVEAUX.length - 1, n + 1));
  const moins = () => setNiveau((n) => Math.max(0, n - 1));

  // Raccourcis clavier (ordinateur)
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const surTouche = (e) => {
      if (e.key === 'Escape') onFermer();
      else if (e.key === 'ArrowLeft' && plusieurs) aller(index - 1);
      else if (e.key === 'ArrowRight' && plusieurs) aller(index + 1);
      else if (e.key === '+' || e.key === '=') plus();
      else if (e.key === '-') moins();
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [index, plusieurs]);

  // Quand on zoome, on se place au centre de l'image
  useEffect(() => {
    const minuteur = setTimeout(() => {
      const x = niveau === 0 ? 0 : (largeurZone * zoom - largeurZone) / 2;
      const y = niveau === 0 ? 0 : (hauteurZone * zoom - hauteurZone) / 2;
      if (defilementH.current) defilementH.current.scrollTo({ x, animated: false });
      if (defilementV.current) defilementV.current.scrollTo({ y, animated: false });
    }, 30);
    return () => clearTimeout(minuteur);
  }, [niveau]);

  function surToucher() {
    const maintenant = Date.now();
    if (maintenant - dernierToucher.current < 320) {
      setNiveau((n) => (n === 0 ? 2 : 0)); // double clic : ×2, puis retour à ×1
      dernierToucher.current = 0;
    } else {
      dernierToucher.current = maintenant;
    }
  }

  return (
    <Modal visible animationType="fade" onRequestClose={onFermer}>
      <View style={[styles.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.barre}>
          <Text style={styles.compteur}>{plusieurs ? `${index + 1} / ${photos.length}` : 'Photo'}</Text>
          <TouchableOpacity onPress={onFermer} style={styles.fermer} accessibilityRole="button" accessibilityLabel="Fermer les photos">
            <Ionicons name="close" size={26} color={COLORS.blanc} />
          </TouchableOpacity>
        </View>

        <View style={{ width: largeurZone, height: hauteurZone }}>
          <ScrollView
            ref={defilementV}
            style={{ width: largeurZone, height: hauteurZone }}
            contentContainerStyle={{ height: hauteurZone * zoom }}
            scrollEnabled={niveau > 0}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            <ScrollView
              ref={defilementH}
              horizontal
              scrollEnabled={niveau > 0}
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ width: largeurZone * zoom }}
            >
              <Pressable onPress={surToucher} style={{ width: largeurZone * zoom, height: hauteurZone * zoom }} accessibilityLabel="Photo du produit : double clic pour zoomer">
                <Image source={{ uri: miniature(photos[index], 1600) }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
              </Pressable>
            </ScrollView>
          </ScrollView>

          {plusieurs ? (
            <>
              <TouchableOpacity onPress={() => aller(index - 1)} style={[styles.fleche, { left: 10 }]} accessibilityRole="button" accessibilityLabel="Photo précédente">
                <Ionicons name="chevron-back" size={24} color={COLORS.noir} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => aller(index + 1)} style={[styles.fleche, { right: 10 }]} accessibilityRole="button" accessibilityLabel="Photo suivante">
                <Ionicons name="chevron-forward" size={24} color={COLORS.noir} />
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        {plusieurs ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.vignettes} contentContainerStyle={{ paddingHorizontal: 12, alignItems: 'center' }}>
            {photos.map((url, i) => (
              <TouchableOpacity key={url + i} onPress={() => aller(i)} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`}>
                <Image source={{ uri: miniature(url, 160) }} style={[styles.vignette, i === index && styles.vignetteActive]} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.zoom}>
          <TouchableOpacity onPress={moins} disabled={niveau === 0} style={[styles.boutonZoom, niveau === 0 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="Dézoomer">
            <Ionicons name="remove" size={22} color={COLORS.noir} />
          </TouchableOpacity>
          <Text style={styles.niveau}>×{String(zoom).replace('.', ',')}</Text>
          <TouchableOpacity onPress={plus} disabled={niveau === NIVEAUX.length - 1} style={[styles.boutonZoom, niveau === NIVEAUX.length - 1 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="Zoomer">
            <Ionicons name="add" size={22} color={COLORS.noir} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0E2A6E' },
  barre: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  compteur: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '700' },
  fermer: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  fleche: { position: 'absolute', top: '45%', width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  vignettes: { height: 84, flexGrow: 0 },
  vignette: { width: 60, height: 60, borderRadius: 8, marginRight: 8, borderWidth: 2, borderColor: 'transparent', backgroundColor: '#0E2A6E' },
  vignetteActive: { borderColor: COLORS.or },
  zoom: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  boutonZoom: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.or, alignItems: 'center', justifyContent: 'center' },
  niveau: { color: COLORS.blanc, fontSize: 15, fontWeight: '800', minWidth: 52, textAlign: 'center' },
});
