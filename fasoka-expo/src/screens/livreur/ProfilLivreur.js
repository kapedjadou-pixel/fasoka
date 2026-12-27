import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ApiClient, ApiException } from '../../api/apiClient';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../../components/messagerie/Avatar';
import ChampDate from '../../components/ChampDate';
import { SuppressionEspace } from '../../components/Collaboration';
import { COLORS } from '../../theme/colors';
import { Bouton, styles } from './commun';

const TRANSPORTS = [['moto', 'Moto'], ['velo', 'Vélo'], ['voiture', 'Voiture']];
const CHAMPS = [['prenom', 'Prénom'], ['nom', 'Nom'], ['telephone', 'Téléphone'], ['ville', 'Ville'], ['bio', 'Bio']];

// `onCree` : présent à l'inscription (« Devenir livreur »)
export default function ProfilLivreur({ onCree, onSupprime }) {
  const { user, mettreAJourUtilisateur } = useAuth();
  const [p, setP] = useState(null);
  const [message, setMessage] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const erreur = (e) => setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.');
  const changer = (cle, v) => setP((avant) => ({ ...avant, [cle]: v }));

  useEffect(() => { ApiClient.get('/livraisons/moi/profil').then(setP).catch(erreur); }, []);

  async function photo() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return setMessage('Autorisez l’accès aux photos.');
      const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] });
      if (r.canceled) return;
      await mettreAJourUtilisateur(await ApiClient.uploadImage('/account/avatar', r.assets[0]));
      setMessage('Photo mise à jour.');
    } catch (e) { erreur(e); }
  }

  async function enregistrer() {
    setEnvoi(true);
    setMessage(null);
    try {
      const compte = await ApiClient.patch('/account/profile', { prenom: p.prenom, nom: p.nom, telephone: p.telephone || '' });
      await mettreAJourUtilisateur(compte);
      setP(await ApiClient.patch('/livraisons/moi/profil', p));
      if (onCree) {
        await ApiClient.post('/livraisons/devenir', {});
        return onCree();
      }
      setMessage('Profil enregistré.');
    } catch (e) { erreur(e); } finally { setEnvoi(false); }
  }

  return (
    <ScrollView style={{ backgroundColor: COLORS.fond }} contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled">
      <Pressable style={{ alignItems: 'center', gap: 6 }} onPress={photo} accessibilityRole="button">
        <Avatar uri={user?.photo_profil_url} nom={user?.prenom} taille={96} />
        <Text style={styles.titre}>Changer la photo</Text>
      </Pressable>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {p ? (
        <View style={styles.carte}>
          {CHAMPS.map(([cle, libelle]) => (
            <View key={cle} style={{ gap: 4 }}>
              <Text style={styles.titre}>{libelle}</Text>
              <TextInput style={styles.champ} value={p[cle] || ''} onChangeText={(v) => changer(cle, v)} multiline={cle === 'bio'}
                maxLength={cle === 'bio' ? 300 : 80} keyboardType={cle === 'telephone' ? 'phone-pad' : 'default'} />
            </View>
          ))}
          <ChampDate libelle="Date de naissance" valeur={p.date_naissance || ''} onChange={(v) => changer('date_naissance', v)} max={new Date().toISOString().slice(0, 10)} />
          <Text style={styles.titre}>Moyen de transport</Text>
          <View style={styles.rang}>
            {TRANSPORTS.map(([cle, libelle]) => <Bouton key={cle} libelle={libelle} fort={p.moyen_transport === cle} onPress={() => changer('moyen_transport', cle)} />)}
          </View>
          <Bouton libelle={envoi ? 'Enregistrement…' : onCree ? 'Créer mon espace livreur' : 'Enregistrer'} fort inactif={envoi} onPress={enregistrer} />
        </View>
      ) : null}
      {!onCree && onSupprime ? <SuppressionEspace chemin="/gestion/livreur/supprimer" libelle="Supprimer mon espace livreur" onSupprime={onSupprime} /> : null}
    </ScrollView>
  );
}
