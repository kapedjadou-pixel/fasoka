import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../theme/colors';
import { useFavoris } from '../context/FavorisContext';

// Petit message en bas de l'écran quand une modification de favori échoue (par exemple : limite de 200 atteinte)
export default function BandeauFavoris() {
  const { message, effacerMessage } = useFavoris();
  if (!message) return null;
  return (
    <TouchableOpacity style={styles.bandeau} onPress={effacerMessage} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.texte}>{message}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    position: 'absolute', left: 16, right: 16, bottom: 110, zIndex: 50, alignSelf: 'center', maxWidth: 520,
    backgroundColor: COLORS.noir, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16,
  },
  texte: { color: COLORS.blanc, fontSize: 13.5, lineHeight: 19, textAlign: 'center' },
});
