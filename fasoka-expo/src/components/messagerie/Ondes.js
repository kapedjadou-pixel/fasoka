import React from 'react';
import { View } from 'react-native';
import { COLORS } from '../../theme/colors';

export const NB_BARRES = 40;

// Résume les mesures (0 à 9) en un nombre fixe de barres
export function resumer(mesures) {
  if (!mesures.length) return null;
  return Array.from({ length: NB_BARRES }, (_, i) => {
    const debut = Math.floor((i * mesures.length) / NB_BARRES);
    const fin = Math.max(debut + 1, Math.floor(((i + 1) * mesures.length) / NB_BARRES));
    return Math.max(...mesures.slice(debut, fin));
  }).join('');
}

// `niveaux` : tableau de 0 à 9 ; `progression` : part déjà écoutée
export default function Ondes({ niveaux, progression = 1, hauteur = 28 }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: hauteur, overflow: 'hidden' }}>
      {niveaux.map((n, i) => (
        <View key={i} style={{ width: 2.5, borderRadius: 2, height: 3 + (n / 9) * (hauteur - 3), backgroundColor: i / niveaux.length < progression ? COLORS.marine : 'rgba(14,42,110,0.25)' }} />
      ))}
    </View>
  );
}
