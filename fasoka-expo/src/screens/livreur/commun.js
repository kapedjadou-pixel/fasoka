import React from 'react';
import { Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { OMBRE } from '../../theme/ombre';

export const fcfa = (n) => `${Number(n || 0).toLocaleString('fr-FR')} F CFA`;
export const numero = (id) => String(id).slice(0, 8).toUpperCase();

export function Bouton({ libelle, icone, onPress, fort, inactif }) {
  return (
    <Pressable style={[styles.bouton, fort && styles.boutonFort, inactif && { opacity: 0.5 }]} onPress={onPress} disabled={inactif} accessibilityRole="button">
      {icone ? <Ionicons name={icone} size={17} color={COLORS.marine} /> : null}
      <Text style={styles.boutonTexte}>{libelle}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.marine },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8 },
  titreEntete: { flex: 1, color: COLORS.blanc, fontSize: 19, fontWeight: '900' },
  rang: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  chiffre: { fontSize: 24, fontWeight: '900', color: COLORS.marine },
  tuile: { flex: 1, alignItems: 'center' },
  contenu: { padding: 16, gap: 14, paddingBottom: 110, width: '100%', maxWidth: 600, alignSelf: 'center' },
  carte: { ...OMBRE, backgroundColor: COLORS.blanc, borderRadius: 18, padding: 16, gap: 8 },
  titre: { fontSize: 14.5, fontWeight: '900', color: COLORS.marine },
  section: { fontSize: 15, fontWeight: '900', color: COLORS.marine },
  texte: { fontSize: 13, color: COLORS.noirClair },
  message: { color: COLORS.rouge, fontWeight: '700' },
  rangee: { flexDirection: 'row', gap: 10 },
  bouton: { flexGrow: 1, flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.fond, borderRadius: 14, paddingVertical: 12 },
  boutonFort: { backgroundColor: COLORS.jaune },
  boutonTexte: { fontSize: 14, fontWeight: '800', color: COLORS.marine },
  champ: { backgroundColor: COLORS.fond, borderRadius: 12, padding: 12, fontSize: 16, color: COLORS.marine },
});
