import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

export default function BarreSelection({ nombre, onAnnuler, onSupprimer }) {
  return (
    <View style={styles.barre}>
      <Pressable onPress={onAnnuler} hitSlop={12} accessibilityLabel="Annuler la sélection"><Ionicons name="close" size={24} color={COLORS.blanc} /></Pressable>
      <Text style={styles.texte}>{nombre} sélectionné{nombre > 1 ? 's' : ''}</Text>
      <Pressable onPress={onSupprimer} hitSlop={12} accessibilityLabel="Supprimer la sélection"><Ionicons name="trash" size={22} color={COLORS.blanc} /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: COLORS.marine, paddingHorizontal: 16, paddingVertical: 14 },
  texte: { flex: 1, color: COLORS.blanc, fontSize: 15, fontWeight: '800' },
});
