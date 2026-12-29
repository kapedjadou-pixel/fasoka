import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { COLORS } from '../../theme/colors';
import { dureeLisible } from './formatage';
import Ondes, { NB_BARRES } from './Ondes';

// Lecteur d'un message vocal : bouton lecture / pause, barre de progression et durée.
// `duree` (en secondes) est celle enregistrée avec le message : elle sert tant que le lecteur ne connaît pas la sienne.
let vitesseChoisie = 1; // conservée jusqu'à la fermeture de l'application
const VITESSES = [1, 1.5, 2];

export default function LecteurAudio({ uri, duree, ondes }) {
  const [vitesse, setVitesse] = useState(vitesseChoisie);
  const largeur = useRef(0);
  // Anciens vocaux : barres uniformes
  const niveaux = ondes ? ondes.split('').map(Number) : Array(NB_BARRES).fill(3);

  async function changerVitesse() {
    const suivante = VITESSES[(VITESSES.indexOf(vitesse) + 1) % VITESSES.length];
    vitesseChoisie = suivante;
    setVitesse(suivante);
    if (son.current) await son.current.setRateAsync(suivante, true).catch(() => {});
  }

  async function deplacer(x) {
    if (!son.current || !largeur.current || !total) return basculer();
    await son.current.setPositionAsync(Math.max(0, Math.min(1, x / largeur.current)) * total).catch(() => {});
  }

  const son = useRef(null);
  const [lecture, setLecture] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [position, setPosition] = useState(0); // millisecondes
  const [total, setTotal] = useState((duree || 0) * 1000);
  const [erreur, setErreur] = useState(false);

  // Libère le son quand le message n'est plus affiché
  useEffect(
    () => () => {
      if (son.current) son.current.unloadAsync().catch(() => {});
    },
    []
  );

  function surStatut(statut) {
    if (!statut.isLoaded) return;
    setPosition(statut.positionMillis || 0);
    if (statut.durationMillis && Number.isFinite(statut.durationMillis)) setTotal(statut.durationMillis);
    setLecture(Boolean(statut.isPlaying));
    if (statut.didJustFinish) {
      setLecture(false);
      setPosition(0);
      if (son.current) son.current.setPositionAsync(0).catch(() => {});
    }
  }

  async function basculer() {
    try {
      setErreur(false);
      if (!son.current) {
        setChargement(true);
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
        const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true, rate: vitesseChoisie, shouldCorrectPitch: true }, surStatut);
        setVitesse(vitesseChoisie);
        son.current = sound;
        setChargement(false);
        return;
      }
      const statut = await son.current.getStatusAsync();
      if (statut.isLoaded && statut.isPlaying) await son.current.pauseAsync();
      else {
        await son.current.setRateAsync(vitesseChoisie, true).catch(() => {});
        setVitesse(vitesseChoisie);
        await son.current.playAsync();
      }
    } catch (e) {
      setChargement(false);
      setErreur(true);
    }
  }

  const progression = total > 0 ? Math.min(1, position / total) : 0;
  const affichee = lecture || position > 0 ? position / 1000 : total / 1000;

  return (
    <View style={styles.ligne}>
      <TouchableOpacity
        onPress={basculer}
        style={styles.bouton}
        accessibilityRole="button"
        accessibilityLabel={lecture ? 'Mettre en pause le message vocal' : 'Écouter le message vocal'}
      >
        {chargement ? (
          <ActivityIndicator size="small" color={COLORS.blanc} />
        ) : (
          <Ionicons name={lecture ? 'pause' : 'play'} size={18} color={COLORS.blanc} style={!lecture && { marginLeft: 2 }} />
        )}
      </TouchableOpacity>
      <View style={styles.centre}>
        <Pressable
          onLayout={(e) => { largeur.current = e.nativeEvent.layout.width; }}
          onPress={(e) => deplacer(e.nativeEvent.locationX ?? e.nativeEvent.offsetX)}
          accessibilityLabel="Avancer ou reculer dans le message vocal"
        >
          <View pointerEvents="none"><Ondes niveaux={niveaux} progression={progression} /></View>
        </Pressable>
        <Text style={styles.duree}>{erreur ? 'Lecture impossible' : dureeLisible(affichee)}</Text>
      </View>
      <TouchableOpacity onPress={changerVitesse} style={styles.vitesse} accessibilityRole="button" accessibilityLabel={`Vitesse ${vitesse}`}>
        <Text style={styles.vitesseTexte}>×{String(vitesse).replace('.', ',')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', minWidth: 240 },
  vitesse: { marginLeft: 8, backgroundColor: 'rgba(14,42,110,0.12)', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 },
  vitesseTexte: { fontSize: 11.5, fontWeight: '900', color: COLORS.marine },
  bouton: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.noir, alignItems: 'center', justifyContent: 'center' },
  centre: { flex: 1, marginLeft: 10 },
  duree: { fontSize: 11.5, color: 'rgba(14,42,110,0.6)', marginTop: 4 },
});
