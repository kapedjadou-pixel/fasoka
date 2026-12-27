import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { ApiClient, ApiException } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

function Bouton({ libelle, onPress, danger }) {
  return (
    <Pressable style={[styles.bouton, danger && styles.danger]} onPress={onPress} accessibilityRole="button">
      <Text style={[styles.texteBouton, danger && { color: COLORS.blanc }]}>{libelle}</Text>
    </Pressable>
  );
}

// Fin de collaboration ; `cote` : 'boutique' ou 'livreur'
export function ActionsCollaboration({ lien, cote, onFait }) {
  const [saisie, setSaisie] = useState(false);
  const [motif, setMotif] = useState('');
  const [message, setMessage] = useState(null);

  async function agir(action) {
    setMessage(null);
    try {
      await ApiClient.post(`/livraisons/liens/${lien.id}`, { action, motif });
      setSaisie(false);
      setMotif('');
      if (action === 'support') setMessage('Votre demande a été envoyée au support FASOKA.');
      onFait();
    } catch (e) {
      setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.');
    }
  }

  const champ = <TextInput style={styles.champ} value={motif} onChangeText={setMotif} placeholder="Motif" multiline maxLength={500} />;
  const recours = lien.fin_refusee || lien.fin_expiree;

  return (
    <View style={{ gap: 8 }}>
      {cote === 'boutique' ? <Bouton libelle={lien.suspendu ? 'Réactiver' : 'Suspendre immédiatement'} onPress={() => agir(lien.suspendu ? 'reactiver' : 'suspendre')} /> : null}
      {lien.suspendu && cote === 'livreur' ? <Text style={styles.texte}>Accès suspendu par la boutique.</Text> : null}
      {!lien.fin_par ? (
        saisie ? (
          <>
            {champ}
            <Bouton libelle="Envoyer la demande" danger onPress={() => agir('demander')} />
            <Bouton libelle="Annuler" onPress={() => setSaisie(false)} />
          </>
        ) : <Bouton libelle="Mettre fin à la collaboration" onPress={() => setSaisie(true)} />
      ) : lien.fin_par === cote ? (
        <>
          <Text style={styles.texte}>{lien.au_support ? 'Le support examine votre demande.' : lien.fin_refusee ? 'Demande de fin refusée.' : 'Demande de fin envoyée, en attente.'}</Text>
          {recours && !lien.au_support ? <>{champ}<Bouton libelle="Saisir le support FASOKA" danger onPress={() => agir('support')} /></> : null}
          {!lien.au_support ? <Bouton libelle="Annuler ma demande" onPress={() => agir('annuler')} /> : null}
        </>
      ) : (
        <>
          <Text style={styles.texte}>Demande de fin reçue. Motif : {lien.fin_motif}</Text>
          <Bouton libelle="Confirmer la fin" danger onPress={() => agir('accepter')} />
          {!lien.fin_refusee ? <Bouton libelle="Refuser" onPress={() => agir('refuser')} /> : <Text style={styles.texte}>Vous avez refusé.</Text>}
        </>
      )}
      {message ? <Text style={styles.texte}>{message}</Text> : null}
    </View>
  );
}

// Suppression d'une boutique ou d'un espace livreur, confirmée par mot de passe ou code email
export function SuppressionEspace({ chemin, libelle, onSupprime }) {
  const { user } = useAuth();
  const [ouvert, setOuvert] = useState(false);
  const [secret, setSecret] = useState('');
  const [parCode, setParCode] = useState(false);
  const [message, setMessage] = useState(null);
  const erreur = (e) => setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.');

  async function recevoirCode() {
    try {
      await ApiClient.post('/gestion/compte/code', {});
      setParCode(true);
      setSecret('');
      setMessage(`Code envoyé à ${user?.email || 'votre e-mail'}.`);
    } catch (e) { erreur(e); }
  }

  async function supprimer() {
    try {
      await ApiClient.post(chemin, parCode ? { code: secret.trim() } : { mot_de_passe: secret });
      onSupprime();
    } catch (e) { erreur(e); }
  }

  if (!ouvert) return <Bouton libelle={libelle} onPress={() => setOuvert(true)} />;
  return (
    <View style={{ gap: 8, marginTop: 12 }}>
      <Text style={styles.texte}>{libelle} : cette action est irréversible.</Text>
      <TextInput style={styles.champ} value={secret} onChangeText={setSecret} secureTextEntry={!parCode} placeholder={parCode ? 'Code reçu' : 'Mot de passe'} />
      <Pressable onPress={recevoirCode}><Text style={styles.texte}>Compte Google ? Recevoir un code</Text></Pressable>
      <Bouton libelle="Confirmer la suppression" danger onPress={supprimer} />
      <Bouton libelle="Annuler" onPress={() => setOuvert(false)} />
      {message ? <Text style={[styles.texte, { color: COLORS.rouge }]}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bouton: { backgroundColor: COLORS.fond, borderRadius: 14, paddingVertical: 11, alignItems: 'center' },
  danger: { backgroundColor: COLORS.rouge },
  texteBouton: { fontSize: 13.5, fontWeight: '800', color: COLORS.marine },
  texte: { fontSize: 13, color: COLORS.noirClair },
  champ: { backgroundColor: COLORS.fond, borderRadius: 12, padding: 12, color: COLORS.marine },
});
