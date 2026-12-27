import React, { useState } from 'react';
import { View, Text, Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MenuActions from './MenuActions';
import { useNotifications } from '../context/NotificationsContext';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

const ICONES = { message: 'chatbubble-ellipses', commande: 'bag-check', paiement: 'card', livraison: 'bicycle' };

export default function ClocheNotifications({ couleur = '#9A9A9A' }) {
  const { notifications, archivees = [], non_lues, charger, ouvrir, toutLire, gerer } = useNotifications();
  const [onglet, setOnglet] = useState('recues'); // 'recues' | 'archivees'
  const [selection, setSelection] = useState([]); // appui long, puis simples clics
  const [confirmer, setConfirmer] = useState(false);
  const [erreur, setErreur] = useState(null);
  const liste = onglet === 'recues' ? notifications : archivees;
  const enSelection = selection.length > 0;
  const basculer = (id) => setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function agir(action) {
    const ids = selection;
    setSelection([]);
    setErreur(null);
    try {
      await gerer(ids, action);
    } catch (e) {
      setErreur('Action impossible. Vérifiez votre connexion.');
    }
  }
  const [visible, setVisible] = useState(false);
  const fermer = () => { setVisible(false); setSelection([]); setErreur(null); };

  return (
    <>
      <Pressable style={styles.bouton} onPress={() => { charger(); setVisible(true); }} accessibilityRole="button" accessibilityLabel={`Notifications, ${non_lues} non lues`}>
        <Ionicons name="notifications" size={26} color={couleur} />
        {non_lues > 0 ? (
          <View style={styles.badge}><Text style={styles.badgeTexte}>{non_lues > 99 ? '99+' : non_lues}</Text></View>
        ) : null}
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => (enSelection ? setSelection([]) : fermer())}>
        <Pressable style={styles.fond} onPress={fermer}>
          <Pressable style={styles.fenetre} onPress={() => {}}>
            {enSelection ? (
              <View style={styles.barre}>
                <Pressable hitSlop={10} onPress={() => setSelection([])} accessibilityLabel="Annuler la sélection"><Ionicons name="close" size={22} color={COLORS.blanc} /></Pressable>
                <Text style={styles.nombre}>{selection.length}</Text>
                <Pressable hitSlop={8} onPress={() => setSelection(liste.map((n) => n.id))}><Text style={styles.action}>Tout sélectionner</Text></Pressable>
                <Pressable hitSlop={10} onPress={() => agir(onglet === 'recues' ? 'archiver' : 'desarchiver')} accessibilityLabel={onglet === 'recues' ? 'Archiver' : 'Désarchiver'}>
                  <Ionicons name={onglet === 'recues' ? 'archive' : 'arrow-undo'} size={22} color={COLORS.blanc} />
                </Pressable>
                <Pressable hitSlop={10} onPress={() => setConfirmer(true)} accessibilityLabel="Supprimer"><Ionicons name="trash" size={21} color={COLORS.blanc} /></Pressable>
              </View>
            ) : (
              <View style={styles.tete}>
                <Text style={styles.titre}>Notifications</Text>
                {non_lues > 0 ? <Pressable onPress={toutLire} hitSlop={8}><Text style={styles.lien}>Tout marquer comme lu</Text></Pressable> : null}
              </View>
            )}
            <View style={styles.onglets}>
              {[['recues', 'Reçues'], ['archivees', 'Archivées']].map(([cle, libelle]) => (
                <Pressable key={cle} style={[styles.onglet, onglet === cle && styles.ongletActif]} onPress={() => { setOnglet(cle); setSelection([]); }}>
                  <Text style={styles.ligneTitre}>{libelle}</Text>
                </Pressable>
              ))}
            </View>
            {erreur ? <Text style={styles.vide}>{erreur}</Text> : null}
            <ScrollView>
              {liste.length === 0 ? <Text style={styles.vide}>{onglet === 'recues' ? 'Aucune notification pour le moment.' : 'Aucune notification archivée.'}</Text> : null}
              {liste.map((n) => (
                <Pressable key={n.id} style={[styles.ligne, !n.lu && styles.nonLue, selection.includes(n.id) && styles.choisie]}
                  onLongPress={() => basculer(n.id)}
                  onPress={() => { if (enSelection) { basculer(n.id); return; } fermer(); ouvrir(n); }}>
                  <View style={styles.icone}><Ionicons name={selection.includes(n.id) ? 'checkmark' : ICONES[n.type] || 'notifications'} size={18} color={COLORS.jaune} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ligneTitre}>{n.titre}{n.cote === 'boutique' ? ' · Ma boutique' : ''}</Text>
                    <Text style={styles.texte} numberOfLines={2}>{n.texte}</Text>
                    <Text style={styles.date}>{new Date(n.created_at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
        <MenuActions
          visible={confirmer}
          titre={`Supprimer définitivement ${selection.length > 1 ? `ces ${selection.length} notifications` : 'cette notification'} ?`}
          actions={[{ libelle: 'Supprimer', danger: true, onPress: () => agir('supprimer') }]}
          onFermer={() => setConfirmer(false)}
        />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  barre: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.marine, padding: 16 },
  nombre: { flex: 1, color: COLORS.blanc, fontWeight: '900', fontSize: 15 },
  action: { color: COLORS.jaune, fontWeight: '800', fontSize: 12.5 },
  onglets: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  onglet: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 12, backgroundColor: COLORS.fond },
  ongletActif: { backgroundColor: COLORS.jaune },
  choisie: { backgroundColor: 'rgba(14,42,110,0.14)' },
  bouton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: COLORS.rouge, alignItems: 'center', justifyContent: 'center' },
  badgeTexte: { color: 'white', fontSize: 10, fontWeight: '800' },
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.35)', alignItems: 'flex-end', paddingTop: 70, paddingHorizontal: 12 },
  fenetre: { ...OMBRE, width: '100%', maxWidth: 380, maxHeight: '75%', backgroundColor: COLORS.blanc, borderRadius: 20, overflow: 'hidden' },
  tete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  titre: { fontSize: 17, fontWeight: '900', color: COLORS.marine },
  lien: { fontSize: 12.5, fontWeight: '700', color: COLORS.orange },
  vide: { textAlign: 'center', color: COLORS.gris, padding: 24 },
  ligne: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  nonLue: { backgroundColor: 'rgba(255,184,0,0.14)' },
  icone: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.marine, alignItems: 'center', justifyContent: 'center' },
  ligneTitre: { fontSize: 13.5, fontWeight: '800', color: COLORS.marine },
  texte: { fontSize: 13, color: COLORS.noirClair, marginTop: 2 },
  date: { fontSize: 11, color: COLORS.gris, marginTop: 4 },
});
