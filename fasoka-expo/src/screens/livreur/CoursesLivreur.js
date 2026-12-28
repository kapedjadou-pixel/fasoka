import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, ScrollView, Linking } from 'react-native';
import { ApiClient, ApiException } from '../../api/apiClient';
import useActualisation from '../../hooks/useActualisation';
import useEcrire from '../../hooks/useEcrire';
import { useIsFocused } from '@react-navigation/native';
import { useNotifications } from '../../context/NotificationsContext';
import { COLORS } from '../../theme/colors';
import { Bouton, styles, fcfa, numero } from './commun';

const ONGLETS = [['encours', 'En cours'], ['livree', 'Livrées'], ['annulee', 'Annulées']];

export default function CoursesLivreur() {
  const [onglet, setOnglet] = useState('encours');
  const [donnees, setDonnees] = useState({ livraisons: [] });
  const [historique, setHistorique] = useState([]);
  const [codes, setCodes] = useState({});
  const [message, setMessage] = useState(null);
  const ecrire = useEcrire('livreur', setMessage);

  const charger = useCallback(() => Promise.all([ApiClient.get('/livraisons/moi'), ApiClient.get('/livraisons/moi/tableau')])
    .then(([m, t]) => { setDonnees(m); setHistorique(t.historique); })
    .catch((e) => setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.')), []);
  useActualisation(charger, 15000, true);
  // Courses affichées à l'écran : leurs notifications sont lues
  const { consulter } = useNotifications();
  const affiche = useIsFocused();
  useEffect(() => { if (affiche) consulter('commande', 'livreur', donnees.livraisons.map((l) => l.id)); }, [affiche, donnees]);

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
  const passees = historique.filter((h) => h.statut === onglet);

  return (
    <ScrollView style={{ backgroundColor: COLORS.fond }} contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
      <View style={styles.rang}>
        {ONGLETS.map(([cle, libelle]) => <Bouton key={cle} libelle={libelle} fort={onglet === cle} onPress={() => setOnglet(cle)} />)}
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {onglet === 'encours' ? (
        <>
          {donnees.livraisons.length === 0 ? <Text style={styles.texte}>Aucune livraison en cours.</Text> : null}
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
            <Bouton libelle="Écrire au client" icone="chatbubble-ellipses" onPress={() => ecrire({ order_id: l.id })} />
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
        </>
      ) : (
        <>
          {passees.length === 0 ? <Text style={styles.texte}>Rien à afficher.</Text> : null}
          {passees.map((h) => (
            <View key={h.id} style={styles.carte}>
              <Text style={styles.titre}>N° {numero(h.id)} · {fcfa(h.montant_total)}</Text>
              <Text style={styles.texte}>{h.nom_boutique} · {new Date(h.updated_at).toLocaleDateString('fr-FR')}</Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
