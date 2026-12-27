import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput } from 'react-native';
import { ApiClient, ApiException } from '../../api/apiClient';
import useActualisation from '../../hooks/useActualisation';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../../components/messagerie/Avatar';
import useEcrire from '../../hooks/useEcrire';
import { ActionsCollaboration } from '../../components/Collaboration';
import { Bouton, styles, fcfa } from './commun';

export default function AccueilLivreur() {
  const { user } = useAuth();
  const [moi, setMoi] = useState({ boutiques: [] });
  const [tableau, setTableau] = useState(null);
  const [ville, setVille] = useState('');
  const [recherche, setRecherche] = useState([]);
  const [message, setMessage] = useState(null);
  const ecrire = useEcrire('livreur', setMessage);
  const erreur = (e) => setMessage(e instanceof ApiException ? e.message : 'Connexion impossible.');

  const charger = useCallback(() => Promise.all([ApiClient.get('/livraisons/moi'), ApiClient.get('/livraisons/moi/tableau')])
    .then(([m, t]) => { setMoi(m); setTableau(t); setMessage(null); }).catch(erreur), []);
  useActualisation(charger, 20000, true);
  useEffect(() => {
    ApiClient.get('/livraisons/recherche', { ville }).then(setRecherche).catch(() => {});
  }, [ville, moi.boutiques.length]);
  const postuler = (shopId) => ApiClient.post('/livraisons/candidatures', { shop_id: shopId }).then(charger).catch(erreur);

  const agir = (id, corps) => ApiClient.post(`/livraisons/moi/boutiques/${id}`, corps).then(charger).catch(erreur);
  const actives = moi.boutiques.filter((b) => b.actif);
  const disponible = actives.some((b) => b.disponible);
  const stats = tableau?.stats || {};

  return (
    <ScrollView style={{ backgroundColor: styles.champ.backgroundColor }} contentContainerStyle={styles.contenu}>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <View style={styles.carte}>
        <View style={styles.rang}>
          <Avatar uri={user?.photo_profil_url} nom={user?.prenom} taille={54} />
          <Text style={styles.chiffre}>Bonjour {user?.prenom}</Text>
        </View>
        {actives.length ? (
          <Bouton libelle={disponible ? 'Disponible' : 'Indisponible'} icone={disponible ? 'checkmark-circle' : 'pause-circle'} fort={disponible}
            onPress={async () => { for (const b of actives) await agir(b.id, { disponible: !disponible }); }} />
        ) : null}
      </View>

      <Text style={styles.section}>Mes livraisons</Text>
      {[[['Aujourd’hui', stats.jour], ['Semaine', stats.semaine]], [['Mois', stats.mois], ['Total', stats.total]], [['En cours', stats.en_cours]]].map((rangee) => (
        <View key={rangee[0][0]} style={styles.rang}>
          {rangee.map(([titre, n]) => (
            <View key={titre} style={[styles.carte, styles.tuile]}>
              <Text style={styles.chiffre}>{n ?? '–'}</Text>
              <Text style={styles.texte}>{titre}</Text>
            </View>
          ))}
        </View>
      ))}

      {tableau?.boutiques.length ? <Text style={styles.section}>Argent à la livraison</Text> : null}
      {tableau?.boutiques.map((b) => (
        <View key={b.nom_boutique} style={styles.carte}>
          <Text style={styles.titre}>{b.nom_boutique}</Text>
          <Text style={styles.texte}>Encaissé aujourd’hui : {fcfa(b.encaisse_jour)}</Text>
          <Text style={styles.texte}>À encaisser (courses en cours) : {fcfa(b.a_encaisser)}</Text>
        </View>
      ))}

      <Text style={styles.section}>Mes boutiques</Text>
      {moi.boutiques.length === 0 ? <Text style={styles.texte}>Aucune boutique pour le moment.</Text> : null}
      {moi.boutiques.map((b) => (
        <View key={b.id} style={styles.carte}>
          <Text style={styles.titre}>{b.nom_boutique}{b.ville ? ` · ${b.ville}` : ''}</Text>
          {b.actif ? <ActionsCollaboration lien={b} cote="livreur" onFait={charger} /> : null}
          {!b.actif && b.candidature ? (
            <>
              <Text style={styles.texte}>{b.boutique_ok ? 'Candidature acceptée : confirmez pour commencer.' : 'Candidature envoyée, en attente.'}</Text>
              {b.boutique_ok ? <Bouton libelle="Confirmer" fort onPress={() => agir(b.id, { accepter: true })} /> : null}
              <Bouton libelle="Écrire à la boutique" icone="chatbubble-ellipses" onPress={() => ecrire({ shop_id: b.shop_id })} />
              <Bouton libelle="Retirer ma candidature" onPress={() => agir(b.id, { accepter: false })} />
            </>
          ) : b.actif ? (
            <Bouton libelle="Écrire à la boutique" icone="chatbubble-ellipses" onPress={() => ecrire({ shop_id: b.shop_id })} />
          ) : (
            <>
              <Text style={styles.texte}>Cette boutique vous invite à livrer ses commandes.</Text>
              <Bouton libelle="Accepter" fort onPress={() => agir(b.id, { accepter: true })} />
              <Bouton libelle="Refuser" onPress={() => agir(b.id, { accepter: false })} />
            </>
          )}
        </View>
      ))}

      <Text style={styles.section}>Boutiques qui recherchent un livreur</Text>
      <TextInput style={[styles.champ, { backgroundColor: '#FFFFFF' }]} value={ville} onChangeText={setVille} placeholder="Filtrer par ville" />
      {recherche.length === 0 ? <Text style={styles.texte}>Aucune boutique trouvée.</Text> : null}
      {recherche.map((s) => (
        <View key={s.id} style={styles.carte}>
          <View style={styles.rang}>
            <Avatar uri={s.logo_url} nom={s.nom_boutique} taille={40} />
            <Text style={styles.titre}>{s.nom_boutique}{s.ville ? ` · ${s.ville}` : ''}</Text>
          </View>
          <Bouton libelle="Envoyer ma candidature" fort onPress={() => postuler(s.id)} />
        </View>
      ))}
    </ScrollView>
  );
}
