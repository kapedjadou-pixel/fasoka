import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import { resumer } from '../components/messagerie/Ondes';

const DUREE_MAX_SECONDES = 300; // 5 minutes

// Enregistrement d'un message vocal (micro). Un appui sur le micro démarre, puis « envoyer » termine ou « corbeille » annule.
// `surDureeMax` est appelé quand les 5 minutes sont atteintes (l'écran envoie alors le vocal automatiquement).
export default function useEnregistreurVocal({ surDureeMax } = {}) {
  const enregistrement = useRef(null);
  const [actif, setActif] = useState(false);
  const [secondes, setSecondes] = useState(0);
  const [erreur, setErreur] = useState(null);
  const mesures = useRef([]);
  const [niveaux, setNiveaux] = useState([]); // dernières barres affichées en direct
  const arretWeb = useRef(null);

  // db : volume en décibels (0 = maximum) ramené sur une échelle de 0 à 9
  const mesurer = useCallback((db) => {
    const n = Math.max(0, Math.min(9, Math.round(((db + 50) / 45) * 9)));
    mesures.current.push(n);
    setNiveaux(mesures.current.slice(-40));
  }, []);

  // Navigateur : expo-av ne donne pas le volume, on l'écoute à part (sinon barres uniformes)
  const ecouterWeb = useCallback(async () => {
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
      const contexte = new (window.AudioContext || window.webkitAudioContext)();
      const analyseur = contexte.createAnalyser();
      contexte.createMediaStreamSource(flux).connect(analyseur);
      const echantillons = new Float32Array(analyseur.fftSize);
      const minuteur = setInterval(() => {
        analyseur.getFloatTimeDomainData(echantillons);
        const moyenne = Math.sqrt(echantillons.reduce((s, v) => s + v * v, 0) / echantillons.length);
        mesurer(20 * Math.log10(moyenne || 0.00001));
      }, 100);
      arretWeb.current = () => {
        clearInterval(minuteur);
        flux.getTracks().forEach((t) => t.stop());
        contexte.close();
        arretWeb.current = null;
      };
    } catch (e) {
      // mesure impossible : le vocal est enregistré quand même
    }
  }, [mesurer]);
  const surDureeMaxRef = useRef(surDureeMax);
  surDureeMaxRef.current = surDureeMax;

  const demarrer = useCallback(async () => {
    setErreur(null);
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setErreur('Autorisez le micro pour enregistrer un message vocal.');
        return false;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        { ...Audio.RecordingOptionsPresets.HIGH_QUALITY, isMeteringEnabled: true },
        (statut) => {
          if (!statut.isRecording) return;
          setSecondes(Math.floor((statut.durationMillis || 0) / 1000));
          if (typeof statut.metering === 'number') mesurer(statut.metering);
        },
        100
      );
      enregistrement.current = recording;
      mesures.current = [];
      setNiveaux([]);
      if (Platform.OS === 'web') ecouterWeb();
      setSecondes(0);
      setActif(true);
      return true;
    } catch (e) {
      setErreur("Impossible de démarrer l'enregistrement. Vérifiez que le micro est autorisé.");
      return false;
    }
  }, []);

  // Termine l'enregistrement : { uri, duree } (secondes), ou null en cas de problème
  const terminer = useCallback(async () => {
    const rec = enregistrement.current;
    if (!rec) return null;
    enregistrement.current = null;
    setActif(false);
    arretWeb.current?.();
    try {
      const statut = await rec.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = rec.getURI();
      if (!uri) return null;
      return { uri, duree: Math.max(1, Math.round((statut.durationMillis || 0) / 1000)), ondes: resumer(mesures.current) };
    } catch (e) {
      return null;
    }
  }, []);

  const annuler = useCallback(async () => {
    const rec = enregistrement.current;
    enregistrement.current = null;
    setActif(false);
    setSecondes(0);
    arretWeb.current?.();
    if (rec) {
      try {
        await rec.stopAndUnloadAsync();
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      } catch (e) {
        // déjà arrêté
      }
    }
  }, []);

  useEffect(() => {
    if (actif && secondes >= DUREE_MAX_SECONDES && surDureeMaxRef.current) surDureeMaxRef.current();
  }, [secondes, actif]);

  // Si l'écran se ferme pendant l'enregistrement, on le coupe
  useEffect(
    () => () => {
      arretWeb.current?.();
      if (enregistrement.current) enregistrement.current.stopAndUnloadAsync().catch(() => {});
    },
    []
  );

  return { actif, secondes, niveaux, erreur, demarrer, terminer, annuler, effacerErreur: () => setErreur(null) };
}
