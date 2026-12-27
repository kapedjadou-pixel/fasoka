import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Linking, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { ApiClient, ApiException } from '../../api/apiClient';
import useActualisation from '../../hooks/useActualisation';
import { useNotifications } from '../../context/NotificationsContext';
import ClocheNotifications from '../../components/ClocheNotifications';
import SpaceSwitcher from '../../components/SpaceSwitcher';
import { COLORS } from '../../theme/colors';
import { OMBRE } from '../../theme/ombre';

function Bouton({ libelle, icone, onPress, fort, inactif }) {
  return (
    <Pressable style={[styles.bouton, fort && styles.boutonFort, inactif && { opacity: 0.5 }]} onPress={onPress} disabled={inactif} accessibilityRole="button">
      {icone ? <Ionicons name={icone} size={17} color={COLORS.marine} /> : null}
      <Text style={styles.boutonTexte}>{libelle}</Text>
    </Pressable>
  );
}

export default function EspaceLivreurScreen({ onSelectClient, onSelectBoutique }) {
  const [donnees, setDonnees] = useState({ boutiques: [], livraisons: [], livrees: 0 });
  const [codes, setCodes] = useState({});
  const [message, setMessage] = useState(null);
  const { cible, consommer } = useNotifications();

  useEffect(() => { if (cible?.cote === 'livreur') consommer(); }, [cible]);

  const charger = useCallback(() => ApiClient.get('/livraisons/moi').then(setDonnees)
    .catch((e) => setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.')), []);
  useActualisation(charger, 15000, true);

  async function agir(chemin, corps) {
    setMessage(null);
    try {
      await ApiClient.post(`/livraisons/moi/${chemin}`, corps);
    } catch (e) {
      setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.');
    }
    charger();
  }

  const itineraire = (adresse) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`);

  return (
    <SafeAreaView style={styles.page} edges={['top']}>
      <StatusBar style="light" backgroundColor={COLORS.marine} />
      <View style={styles.entete}>
        <Text style={styles.titreEntete}>Espace Livreur</Text>
        <ClocheNotifications couleur={COLORS.blanc} />
        <SpaceSwitcher onSelectClient={onSelectClient} onSelectBoutique={onSelectBoutique} />
      </View>
      <ScrollView style={{ backgroundColor: COLORS.fond }} contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
        {message ? <Text style={styles.message}>{message}</Text> : null}

        {donnees.boutiques.map((b) => (
          <View key={b.id} style={styles.carte}>
            <Text style={styles.titre}>{b.nom_boutique}</Text>
            {b.actif ? (
              <Bouton libelle={b.disponible ? 'Disponible' : 'Indisponible'} icone={b.disponible ? 'checkmark-circle' : 'pause-circle'} fort={b.disponible}
                onPress={() => agir(`boutiques/${b.id}`, { disponible: !b.disponible })} />
            ) : (
              <>
                <Text style={styles.texte}>Cette boutique vous invite à livrer ses commandes.</Text>
                <Bouton libelle="Accepter" fort onPress={() => agir(`boutiques/${b.id}`, { accepter: true })} />
                <Bouton libelle="Refuser" onPress={() => agir(`boutiques/${b.id}`, { accepter: false })} />
              </>
            )}
          </View>
        ))}

        <Text style={styles.section}>En cours : {donnees.livraisons.length} · Livrées : {donnees.livrees}</Text>
        {donnees.livraisons.length === 0 ? <Text style={styles.texte}>Aucune livraison pour le moment.</Text> : null}

        {donnees.livraisons.map((l) => (
          <View key={l.id} style={styles.carte}>
            <Text style={styles.titre}>N° {String(l.id).slice(0, 8).toUpperCase()} · {Number(l.montant_total).toLocaleString('fr-FR')} F CFA à encaisser</Text>
            <Text style={styles.texte}>{l.articles}</Text>
            <Text style={styles.texte}>Retrait : {[l.nom_boutique, l.boutique_adresse, l.boutique_ville].filter(Boolean).join(', ')}</Text>
            <Text style={styles.texte}>Client : {l.prenom} {l.nom}</Text>
            <Text style={styles.texte}>Adresse : {l.adresse_livraison}</Text>
            {l.note_client ? <Text style={styles.texte}>Note : {l.note_client}</Text> : null}
            <View style={styles.rangee}>
              <Bouton libelle="Itinéraire" icone="navigate" onPress={() => itineraire(l.position_lat != null ? `${l.position_lat},${l.position_lng}` : l.adresse_livraison)} />
              {l.telephone ? <Bouton libelle="Appeler" icone="call" onPress={() => Linking.openURL(`tel:${l.telephone}`)} /> : null}
            </View>
            {l.partie_le ? (
              <>
                <TextInput style={styles.champ} value={codes[l.id] || ''} onChangeText={(t) => setCodes({ ...codes, [l.id]: t })}
                  keyboardType="number-pad" maxLength={4} placeholder="Code à 4 chiffres du client" placeholderTextColor={COLORS.gris} />
                <Bouton libelle="Valider la livraison" fort inactif={(codes[l.id] || '').length !== 4} onPress={() => agir(`${l.id}/valider`, { code: codes[l.id] })} />
              </>
            ) : (
              <Bouton libelle={l.statut === 'prete' ? 'Je suis en route' : 'Colis en préparation'} fort inactif={l.statut !== 'prete'} onPress={() => agir(`${l.id}/depart`, {})} />
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.marine },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8 },
  titreEntete: { flex: 1, color: COLORS.blanc, fontSize: 19, fontWeight: '900' },
  contenu: { padding: 16, gap: 14, paddingBottom: 60, width: '100%', maxWidth: 600, alignSelf: 'center' },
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
