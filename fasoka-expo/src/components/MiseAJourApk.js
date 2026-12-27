import React, { useEffect, useState } from 'react';
import { View, Text, Modal, Pressable, Platform, StyleSheet } from 'react-native';
import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';

const DERNIERE = 'https://api.github.com/repos/kapedjadou-pixel/fasoka/releases/latest';

// « 1.10.0 » est plus récent que « 1.9.0 » : comparaison nombre par nombre
function plusRecente(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

export default function MiseAJourApk() {
  const [maj, setMaj] = useState(null); // { version, url }
  const [progres, setProgres] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    fetch(DERNIERE)
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => {
        const version = String(r?.tag_name || '').replace(/^v/i, '');
        const apk = r?.assets?.find((a) => a.name.endsWith('.apk'));
        const installee = Application.nativeApplicationVersion;
        if (apk && installee && plusRecente(version, installee)) setMaj({ version, url: apk.browser_download_url });
      })
      .catch(() => {});
  }, []);

  async function installer() {
    setErreur(null);
    setProgres(0);
    try {
      const fichier = `${FileSystem.cacheDirectory}fasoka-${maj.version}.apk`;
      const telechargement = FileSystem.createDownloadResumable(maj.url, fichier, {}, (p) => {
        if (p.totalBytesExpectedToWrite > 0) setProgres(p.totalBytesWritten / p.totalBytesExpectedToWrite);
      });
      const resultat = await telechargement.downloadAsync();
      if (resultat?.status !== 200) throw new Error('Téléchargement incomplet');
      const data = await FileSystem.getContentUriAsync(resultat.uri);
      // Android demande toujours à l'utilisateur de confirmer l'installation
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data, flags: 1, type: 'application/vnd.android.package-archive',
      });
    } catch (e) {
      setErreur('La mise à jour a échoué. Vérifiez votre connexion puis réessayez.');
    } finally {
      setProgres(null);
    }
  }

  if (!maj) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setMaj(null)}>
      <View style={styles.fond}>
        <View style={styles.boite}>
          <Text style={styles.titre}>Nouvelle version {maj.version}</Text>
          <Text style={styles.texte}>{erreur || 'Mettez FASOKA à jour pour profiter des nouveautés.'}</Text>
          {progres === null ? (
            <>
              <Pressable style={styles.bouton} onPress={installer} accessibilityRole="button"><Text style={styles.action}>Mettre à jour</Text></Pressable>
              <Pressable style={styles.plusTard} onPress={() => setMaj(null)} accessibilityRole="button"><Text style={styles.texte}>Plus tard</Text></Pressable>
            </>
          ) : (
            <>
              <View style={styles.piste}><View style={[styles.avance, { width: `${Math.round(progres * 100)}%` }]} /></View>
              <Text style={styles.texte}>Téléchargement… {Math.round(progres * 100)} %</Text>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  boite: { ...OMBRE, width: '100%', maxWidth: 340, backgroundColor: COLORS.blanc, borderRadius: 22, padding: 22, gap: 12 },
  titre: { fontSize: 18, fontWeight: '900', color: COLORS.marine, textAlign: 'center' },
  texte: { fontSize: 13.5, color: COLORS.gris, textAlign: 'center' },
  bouton: { backgroundColor: COLORS.jaune, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  action: { fontSize: 15, fontWeight: '900', color: COLORS.marine },
  plusTard: { paddingVertical: 6 },
  piste: { height: 8, borderRadius: 4, backgroundColor: COLORS.fond, overflow: 'hidden' },
  avance: { height: 8, backgroundColor: COLORS.jaune },
});
