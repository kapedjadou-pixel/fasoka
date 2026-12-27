import React from 'react';
import { Modal, Text, Pressable, StyleSheet } from 'react-native';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

// Fenêtre centrée proposant des actions ; `actions` : [{ libelle, danger, onPress }]
export default function MenuActions({ visible, titre, actions, onFermer }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onFermer}>
      <Pressable style={styles.fond} onPress={onFermer}>
        <Pressable style={styles.boite} onPress={() => {}}>
          <Text style={styles.titre}>{titre}</Text>
          {actions.map((a) => (
            <Pressable key={a.libelle} style={[styles.bouton, a.danger && styles.danger]} onPress={() => { onFermer(); a.onPress(); }} accessibilityRole="button">
              <Text style={[styles.texte, a.danger && { color: COLORS.blanc }]}>{a.libelle}</Text>
            </Pressable>
          ))}
          <Pressable style={styles.annuler} onPress={onFermer} accessibilityRole="button">
            <Text style={styles.texte}>Annuler</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  boite: { ...OMBRE, width: '100%', maxWidth: 340, backgroundColor: COLORS.blanc, borderRadius: 22, padding: 18, gap: 10 },
  titre: { fontSize: 16, fontWeight: '900', color: COLORS.marine, textAlign: 'center', marginBottom: 6 },
  bouton: { borderRadius: 14, paddingVertical: 13, alignItems: 'center', backgroundColor: COLORS.fond },
  danger: { backgroundColor: COLORS.rouge },
  annuler: { paddingVertical: 10, alignItems: 'center' },
  texte: { fontSize: 14.5, fontWeight: '800', color: COLORS.marine },
});
