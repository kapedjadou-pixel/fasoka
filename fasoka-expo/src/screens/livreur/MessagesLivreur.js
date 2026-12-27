import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import ListeConversations from '../../components/messagerie/ListeConversations';
import ChatConversation from '../../components/messagerie/ChatConversation';
import useRetourEnArriere from '../../hooks/useRetourEnArriere';
import { useEspaceBarre } from '../../theme/barre';
import { COLORS } from '../../theme/colors';

export default function MessagesLivreur({ route }) {
  const espaceBarre = useEspaceBarre();
  const affiche = useIsFocused();
  const [ouverte, setOuverte] = useState(null); // { id, titre, avatar, cote }
  useRetourEnArriere(ouverte !== null, () => setOuverte(null));

  const demande = route?.params?.ouvrirConversation;
  useEffect(() => { if (demande) setOuverte(demande.conversation); }, [demande?.cle]);

  return (
    <View style={{ flex: 1, backgroundColor: ouverte ? COLORS.blanc : COLORS.fond, paddingBottom: ouverte ? espaceBarre : 0 }}>
      {ouverte ? (
        <ChatConversation key={ouverte.id} conversation={ouverte} cote={ouverte.cote} onRetour={() => setOuverte(null)} actif={affiche} />
      ) : (
        <ListeConversations cote="livreur" onOuvrir={setOuverte} actif={affiche} />
      )}
    </View>
  );
}
