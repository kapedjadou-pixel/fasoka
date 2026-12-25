import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { COLORS } from '../../theme/colors';
import { useSpace } from '../../context/SpaceContext';
import useRetourEnArriere from '../../hooks/useRetourEnArriere';
import ListeConversations from '../../components/messagerie/ListeConversations';
import ChatConversation from '../../components/messagerie/ChatConversation';
import { useEspaceBarre } from '../../theme/barre';

// Onglet « Messages » de l'espace boutique : discussions avec les clients.
// Toute l'équipe de la boutique voit les mêmes discussions et peut répondre.
export default function BoutiqueMessagesScreen({ route }) {
  const espaceBarre = useEspaceBarre();
  const { maBoutique } = useSpace();
  const estAffiche = useIsFocused();
  const [ouverte, setOuverte] = useState(null); // { id, titre, avatar }

  useRetourEnArriere(ouverte !== null, () => setOuverte(null));

  // Conversation demandée depuis une notification
  const notif = route?.params?.ouvrirConversation;
  useEffect(() => {
    const d = notif;
    if (d) setOuverte(d.conversation);
  }, [notif?.cle]);

  if (ouverte) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.blanc, paddingBottom: espaceBarre }}>
        <ChatConversation
          key={ouverte.id}
          key={ouverte.id}
          conversation={ouverte}
          cote="boutique"
          onRetour={() => setOuverte(null)}
          actif={estAffiche}
        />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <Text style={styles.titre}>Messages de vos clients</Text>
      <ListeConversations
        cote="boutique"
        shopId={maBoutique ? maBoutique.id : null}
        onOuvrir={setOuverte}
        actif={estAffiche}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.creme },
  titre: { fontSize: 20, fontWeight: '800', color: COLORS.noir, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 },
});
