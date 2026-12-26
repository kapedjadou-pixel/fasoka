import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { ApiClient, ApiException } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import MenuActions from './MenuActions';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

export default function SuppressionCompte() {
  const { deconnexion } = useAuth();
  const [secret, setSecret] = useState('');
  const [parCode, setParCode] = useState(false);
  const [choix, setChoix] = useState(null); // 'desactiver' | 'supprimer'
  const [message, setMessage] = useState(null);

  const erreur = (e) => setMessage(e instanceof ApiException ? e.message : 'Action impossible. Vérifie ta connexion.');

  async function recevoirCode() {
    try {
      await ApiClient.post('/gestion/compte/code', {});
      setParCode(true); setSecret(''); setMessage('Code envoyé par e-mail.');
    } catch (e) { erreur(e); }
  }

  async function executer(action) {
    try {
      await ApiClient.post(`/gestion/compte/${action}`, parCode ? { code: secret.trim() } : { mot_de_passe: secret });
      await deconnexion();
    } catch (e) { erreur(e); }
  }

  const demander = (action) => (secret ? setChoix(action) : setMessage('Saisis d’abord ton mot de passe ou le code reçu.'));
  const suppression = choix === 'supprimer';

  return (
    <View style={styles.carte}>
      <Text style={styles.titre}>Désactiver ou supprimer mon compte</Text>
      <TextInput style={styles.champ} value={secret} onChangeText={setSecret} secureTextEntry={!parCode}
        keyboardType={parCode ? 'number-pad' : 'default'} placeholder={parCode ? 'Code reçu par e-mail' : 'Mot de passe'} placeholderTextColor={COLORS.gris} />
      <TouchableOpacity onPress={recevoirCode}><Text style={styles.lien}>Compte Google ? Recevoir un code par e-mail</Text></TouchableOpacity>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <TouchableOpacity style={styles.bouton} onPress={() => demander('desactiver')}><Text style={styles.texte}>Désactiver temporairement</Text></TouchableOpacity>
      <TouchableOpacity style={[styles.bouton, styles.danger]} onPress={() => demander('supprimer')}><Text style={[styles.texte, { color: COLORS.blanc }]}>Supprimer définitivement</Text></TouchableOpacity>

      <MenuActions
        visible={Boolean(choix)}
        titre={suppression ? 'Supprimer définitivement ? Cette action est irréversible.' : 'Désactiver ? Tout revient à ta prochaine connexion.'}
        actions={[{ libelle: suppression ? 'Supprimer mon compte' : 'Désactiver mon compte', danger: true, onPress: () => executer(choix) }]}
        onFermer={() => setChoix(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { ...OMBRE, backgroundColor: COLORS.blanc, borderRadius: 18, padding: 16, marginTop: 24, gap: 10 },
  titre: { fontSize: 15, fontWeight: '900', color: COLORS.marine },
  champ: { backgroundColor: COLORS.fond, borderRadius: 12, padding: 12, color: COLORS.noir },
  lien: { fontSize: 12.5, fontWeight: '700', color: COLORS.orange },
  message: { fontSize: 13, color: COLORS.noirClair },
  bouton: { borderRadius: 14, paddingVertical: 13, alignItems: 'center', backgroundColor: COLORS.fond },
  danger: { backgroundColor: COLORS.rouge },
  texte: { fontSize: 14, fontWeight: '800', color: COLORS.marine },
});
