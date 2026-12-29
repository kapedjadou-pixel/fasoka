import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { Audio } from 'expo-av';
import { resumer } from '../components/messagerie/Ondes';
import { ecrireBrouillon } from '../components/messagerie/brouillons';

const DUREE_MAX_SECONDES = 300;
// L'enregistrement en cours survit à la fermeture de la discussion (un seul à la fois)
let vivant = null; // { rec, cle, ms, mesures, pause, arretWeb, ecoute }

// Navigateur : expo-av ne donne pas le volume, on l'écoute à part
async function ecouterWeb(v, mesurer) {
  try {
    const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
    const contexte = new (window.AudioContext || window.webkitAudioContext)();
    const analyseur = contexte.createAnalyser();
    contexte.createMediaStreamSource(flux).connect(analyseur);
    const x = new Float32Array(analyseur.fftSize);
    const minuteur = setInterval(() => {
      if (v.pause) return;
      analyseur.getFloatTimeDomainData(x);
      mesurer(20 * Math.log10(Math.sqrt(x.reduce((s, n) => s + n * n, 0) / x.length) || 0.00001));
    }, 100);
    v.arretWeb = () => { clearInterval(minuteur); flux.getTracks().forEach((t) => t.stop()); contexte.close(); };
  } catch (e) {
    // barres uniformes
  }
}

// Met le fichier à l'abri (le dossier temporaire peut être vidé par le téléphone)
async function conserver(uri) {
  if (Platform.OS === 'web') return uri;
  try {
    const FileSystem = require('expo-file-system');
    const cible = `${FileSystem.documentDirectory}vocal-${Date.now()}.m4a`;
    await FileSystem.moveAsync({ from: uri, to: cible });
    return cible;
  } catch (e) {
    return uri;
  }
}

async function arreter() {
  const v = vivant;
  if (!v) return null;
  vivant = null;
  v.arretWeb?.();
  try {
    await v.rec.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    const uri = v.rec.getURI();
    return uri ? { cle: v.cle, uri, duree: Math.max(1, Math.round(v.ms / 1000)), ondes: resumer(v.mesures) } : null;
  } catch (e) {
    return null;
  }
}

// Termine et garde en brouillon : on pourra l'écouter et l'envoyer
async function figer() {
  const r = await arreter();
  if (r) ecrireBrouillon(r.cle, { vocal: { uri: await conserver(r.uri), duree: r.duree, ondes: r.ondes } });
}

export default function useEnregistreurVocal({ cle, surDureeMax } = {}) {
  const [etat, setEtat] = useState({ actif: false, enPause: false, secondes: 0, niveaux: [] });
  const [erreur, setErreur] = useState(null);
  const surDureeMaxRef = useRef(surDureeMax);
  surDureeMaxRef.current = surDureeMax;

  const afficher = useCallback(() => {
    const v = vivant?.cle === cle ? vivant : null;
    setEtat({ actif: Boolean(v), enPause: Boolean(v?.pause), secondes: v ? Math.floor(v.ms / 1000) : 0, niveaux: v ? v.mesures.slice(-40) : [] });
  }, [cle]);

  useEffect(() => {
    if (vivant?.cle === cle) vivant.ecoute = afficher;
    afficher();
    const fond = AppState.addEventListener('change', (s) => { if (s === 'background' && vivant?.cle === cle) figer().then(afficher); });
    return () => {
      fond.remove();
      // On quitte la discussion : pause, et l'enregistrement reste disponible
      if (vivant?.cle === cle) {
        vivant.pause = true;
        vivant.ecoute = null;
        vivant.rec.pauseAsync().catch(() => {});
        ecrireBrouillon(cle, { vocal: { enCours: true, duree: Math.round(vivant.ms / 1000) } });
      }
    };
  }, [cle, afficher]);

  const demarrer = useCallback(async () => {
    setErreur(null);
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setErreur('Autorisez le micro pour enregistrer un message vocal.');
        return false;
      }
      await figer(); // un autre vocal en attente devient un brouillon terminé
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const v = { cle, ms: 0, mesures: [], pause: false, ecoute: afficher };
      const mesurer = (db) => {
        v.mesures.push(Math.max(0, Math.min(9, Math.round(((db + 50) / 45) * 9))));
        v.ecoute?.();
      };
      const { recording } = await Audio.Recording.createAsync(
        { ...Audio.RecordingOptionsPresets.HIGH_QUALITY, isMeteringEnabled: true },
        (statut) => {
          if (!statut.isRecording) return;
          v.ms = statut.durationMillis || 0;
          if (typeof statut.metering === 'number') mesurer(statut.metering);
          else v.ecoute?.();
        },
        100
      );
      v.rec = recording;
      vivant = v;
      if (Platform.OS === 'web') ecouterWeb(v, mesurer);
      afficher();
      return true;
    } catch (e) {
      setErreur("Impossible de démarrer l'enregistrement. Vérifiez que le micro est autorisé.");
      return false;
    }
  }, [cle, afficher]);

  const basculerPause = useCallback(async () => {
    if (!vivant) return;
    try {
      vivant.pause = !vivant.pause;
      await (vivant.pause ? vivant.rec.pauseAsync() : vivant.rec.startAsync());
    } catch (e) {
      setErreur('La pause n’est pas disponible sur cet appareil.');
    }
    afficher();
  }, [afficher]);

  const terminer = useCallback(async () => { const r = await arreter(); afficher(); return r; }, [afficher]);
  const annuler = useCallback(async () => { await arreter(); ecrireBrouillon(cle, { vocal: null }); afficher(); }, [cle, afficher]);
  const reecouter = useCallback(async () => { await figer(); afficher(); }, [afficher]);

  useEffect(() => {
    if (etat.actif && etat.secondes >= DUREE_MAX_SECONDES) surDureeMaxRef.current?.();
  }, [etat.secondes, etat.actif]);

  return { ...etat, erreur, demarrer, terminer, annuler, basculerPause, reecouter, effacerErreur: () => setErreur(null) };
}
