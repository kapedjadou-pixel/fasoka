import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiClient } from '../api/apiClient';
import { useNotifications } from '../context/NotificationsContext';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';
import { useSpace } from '../context/SpaceContext';

/**
 * Bouton d'en-tête permettant de basculer entre l'espace client et l'espace boutique.
 * `onSelectClient` et `onSelectBoutique` sont fournis par l'écran parent pour piloter la navigation racine.
 */
export default function SpaceSwitcher({ onSelectClient, onSelectBoutique, declencheur }) {
  const { aUneBoutique } = useSpace();
  const [ouvert, setOuvert] = useState(false);
  const { ouvrir } = useNotifications();
  const [livreur, setLivreur] = useState(false);
  // L'option n'apparaît que si une boutique t'a ajouté comme livreur
  useEffect(() => {
    if (ouvert) ApiClient.get('/livraisons/moi').then((r) => setLivreur(r.boutiques.length > 0)).catch(() => {});
  }, [ouvert]);

  return (
    <>
      {declencheur ? (
        declencheur(() => setOuvert(true))
      ) : (
        <TouchableOpacity onPress={() => setOuvert(true)} style={{ paddingHorizontal: 8 }}>
          <Ionicons name="swap-horizontal" size={24} color={COLORS.or} />
        </TouchableOpacity>
      )}

      <Modal visible={ouvert} transparent animationType="fade" onRequestClose={() => setOuvert(false)}>
        <TouchableOpacity style={[styles.fond, declencheur && styles.fondBas]} activeOpacity={1} onPress={() => setOuvert(false)}>
          <View style={styles.menu}>
            <TouchableOpacity style={styles.option} onPress={() => { setOuvert(false); onSelectClient(); }}>
              <Ionicons name="person-outline" size={18} color={COLORS.noir} />
              <Text style={styles.optionTexte}>Espace Client</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.option} onPress={() => { setOuvert(false); onSelectBoutique(); }}>
              <Ionicons name={aUneBoutique ? 'storefront-outline' : 'add-circle-outline'} size={18} color={COLORS.noir} />
              <Text style={styles.optionTexte}>{aUneBoutique ? 'Espace Boutique' : 'Créer ma boutique'}</Text>
            </TouchableOpacity>
            {livreur ? (
              <TouchableOpacity style={styles.option} onPress={() => { setOuvert(false); ouvrir({ cote: 'livreur' }); }}>
                <Ionicons name="bicycle-outline" size={18} color={COLORS.noir} />
                <Text style={styles.optionTexte}>Espace Livreur</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.3)', justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 60, paddingRight: 12 },
  fondBas: { justifyContent: 'flex-end', alignItems: 'center', paddingRight: 0, paddingBottom: 100 },
  menu: { ...OMBRE, backgroundColor: 'white', borderRadius: 10, overflow: 'hidden', minWidth: 190 },
  option: { paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#eee', flexDirection: 'row', alignItems: 'center' },
  optionTexte: { fontSize: 14, color: COLORS.noir, marginLeft: 10 },
});
