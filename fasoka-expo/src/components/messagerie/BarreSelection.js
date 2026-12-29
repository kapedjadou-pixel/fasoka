import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';

// `actions` : [{ icone, libelle, onPress }] placées avant la corbeille
export default function BarreSelection({ nombre, actions = [], onAnnuler, onSupprimer }) {
  return (
    <View style={styles.barre}>
      <Pressable onPress={onAnnuler} hitSlop={10} accessibilityLabel="Annuler la sélection"><Ionicons name="close" size={24} color={COLORS.blanc} /></Pressable>
      <Text style={styles.texte}>{nombre}</Text>
      {actions.map((a) => (
        <Pressable key={a.libelle} onPress={a.onPress} hitSlop={8} accessibilityLabel={a.libelle}><Ionicons name={a.icone} size={22} color={COLORS.blanc} /></Pressable>
      ))}
      <Pressable onPress={onSupprimer} hitSlop={10} accessibilityLabel="Supprimer la sélection"><Ionicons name="trash" size={21} color={COLORS.blanc} /></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { flexDirection: 'row', alignItems: 'center', gap: 18, backgroundColor: COLORS.marine, paddingHorizontal: 14, paddingVertical: 14 },
  texte: { flex: 1, color: COLORS.blanc, fontSize: 16, fontWeight: '900' },
});
