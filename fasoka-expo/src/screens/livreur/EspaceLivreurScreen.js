import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiClient } from '../../api/apiClient';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { BarreOnglets } from '../../navigation/ClientTabs';
import ClocheNotifications from '../../components/ClocheNotifications';
import { useNotifications } from '../../context/NotificationsContext';
import { COLORS } from '../../theme/colors';
import { useMessagerie } from '../../context/MessagerieContext';
import MessagesLivreur from './MessagesLivreur';
import AccueilLivreur from './AccueilLivreur';
import CoursesLivreur from './CoursesLivreur';
import ProfilLivreur from './ProfilLivreur';

const Tab = createBottomTabNavigator();

export default function EspaceLivreurScreen({ onSelectClient, onSelectBoutique }) {
  const { cible, consommer } = useNotifications();
  const { nonLusLivreur } = useMessagerie();
  // Arrivée par le menu « Basculez » : rien d'autre à ouvrir
  useEffect(() => { if (cible?.cote === 'livreur' && !cible.type) consommer(); }, [cible]);

  const [inscrit, setInscrit] = useState(null);
  const verifier = () => ApiClient.get('/livraisons/moi').then((r) => setInscrit(r.est_livreur)).catch(() => setInscrit(true));
  useEffect(() => { verifier(); }, []);

  if (inscrit === null) return <ActivityIndicator style={{ flex: 1, backgroundColor: COLORS.fond }} color={COLORS.jaune} />;
  if (!inscrit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.fond }}>
        <StatusBar style="dark" backgroundColor={COLORS.fond} />
        <Pressable style={{ padding: 16 }} onPress={onSelectClient} accessibilityRole="button">
          <Text style={{ fontWeight: '800', color: COLORS.marine }}>‹ Retour à l’espace client</Text>
        </Pressable>
        <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.marine, paddingHorizontal: 16 }}>Devenir livreur</Text>
        <ProfilLivreur onCree={() => setInscrit(true)} />
      </SafeAreaView>
    );
  }

  return (
    <>
      <StatusBar style="light" backgroundColor={COLORS.marine} />
      <Tab.Navigator
        tabBar={(props) => <BarreOnglets {...props} onSelectClient={onSelectClient} onSelectBoutique={onSelectBoutique} />}
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.marine },
          headerTintColor: COLORS.blanc,
          headerTitle: 'Espace Livreur',
          headerRight: () => <ClocheNotifications couleur={COLORS.blanc} />,
        }}
      >
        <Tab.Screen name="LivreurAccueil" component={AccueilLivreur} options={{ tabBarLabel: 'Accueil' }} />
        <Tab.Screen name="Messages" component={MessagesLivreur} options={{ tabBarBadge: nonLusLivreur || undefined }} />
        <Tab.Screen name="Courses" component={CoursesLivreur} options={{ tabBarLabel: 'Commandes' }} />
        <Tab.Screen name="LivreurProfil" options={{ tabBarLabel: 'Profil' }}>
          {() => <ProfilLivreur onSupprime={onSelectClient} />}
        </Tab.Screen>
      </Tab.Navigator>
    </>
  );
}
