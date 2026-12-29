import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { ApiClient } from '../../api/apiClient';
import { COLORS } from '../../theme/colors';

function Fenetre({ titre, onFermer, children }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFermer}>
      <Pressable style={styles.fond} onPress={onFermer}>
        <Pressable style={styles.boite} onPress={() => {}}>
          <Text style={styles.titre}>{titre}</Text>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Recherche({ conversationId, cote, onFermer, onChoisir }) {
  const [q, setQ] = useState('');
  const [resultats, setResultats] = useState([]);
  useEffect(() => {
    const attente = setTimeout(() => {
      ApiClient.get(`/gestion/conversations/${conversationId}/recherche`, { cote, q }).then(setResultats).catch(() => {});
    }, 300);
    return () => clearTimeout(attente);
  }, [q]);
  return (
    <Fenetre titre="Rechercher" onFermer={onFermer}>
      <TextInput style={styles.champ} value={q} onChangeText={setQ} autoFocus placeholder="Mot à rechercher" />
      <ScrollView keyboardShouldPersistTaps="handled">
        {q.trim().length > 1 && !resultats.length ? <Text style={styles.info}>Aucun résultat.</Text> : null}
        {resultats.map((r) => (
          <Pressable key={r.id} style={styles.ligne} onPress={() => onChoisir(Number(r.id))}>
            <Text style={styles.info}>{r.est_moi ? 'Vous' : 'Reçu'} · {new Date(r.created_at).toLocaleDateString('fr-FR')}</Text>
            <Text style={styles.texte}>{r.contenu}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Fenetre>
  );
}

export function Transfert({ conversationId, cote, onFermer, onChoisir }) {
  const [liste, setListe] = useState(null);
  useEffect(() => {
    ApiClient.get(`/gestion/conversations/${conversationId}/destinations`, { cote }).then(setListe).catch(() => setListe([]));
  }, []);
  return (
    <Fenetre titre="Transférer à" onFermer={onFermer}>
      <ScrollView>
        {liste && !liste.length ? <Text style={styles.info}>Aucune autre discussion.</Text> : null}
        {(liste || []).map((d) => (
          <Pressable key={d.id} style={styles.ligne} onPress={() => onChoisir(d.id)}><Text style={styles.texte}>{d.titre}</Text></Pressable>
        ))}
      </ScrollView>
    </Fenetre>
  );
}

const styles = StyleSheet.create({
  fond: { flex: 1, backgroundColor: 'rgba(14,42,110,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  boite: { width: '100%', maxWidth: 360, maxHeight: '70%', backgroundColor: COLORS.blanc, borderRadius: 20, padding: 16, gap: 8 },
  titre: { fontSize: 16, fontWeight: '900', color: COLORS.marine },
  champ: { backgroundColor: COLORS.fond, borderRadius: 12, padding: 12, color: COLORS.marine },
  ligne: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.fond },
  texte: { fontSize: 14, color: COLORS.marine },
  info: { fontSize: 11.5, color: COLORS.gris },
});
