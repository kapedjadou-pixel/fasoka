import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { BarreOnglets } from '../../navigation/ClientTabs';
import ClocheNotifications from '../../components/ClocheNotifications';
import { useNotifications } from '../../context/NotificationsContext';
import { COLORS } from '../../theme/colors';
import AccueilLivreur from './AccueilLivreur';
import CoursesLivreur from './CoursesLivreur';
import ProfilLivreur from './ProfilLivreur';

const Tab = createBottomTabNavigator();

function MessagesBientot() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: COLORS.fond }}>
      <Text style={{ color: COLORS.marine, fontWeight: '800', textAlign: 'center' }}>La messagerie du livreur arrive dans la prochaine mise à jour.</Text>
    </View>
  );
}

export default function EspaceLivreurScreen({ onSelectClient, onSelectBoutique }) {
  const { cible, consommer } = useNotifications();
  // Arrivée par le menu « Basculez » : rien d'autre à ouvrir
  useEffect(() => { if (cible?.cote === 'livreur' && !cible.type) consommer(); }, [cible]);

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
        <Tab.Screen name="Messages" component={MessagesBientot} />
        <Tab.Screen name="Courses" component={CoursesLivreur} options={{ tabBarLabel: 'Commandes' }} />
        <Tab.Screen name="LivreurProfil" component={ProfilLivreur} options={{ tabBarLabel: 'Profil' }} />
      </Tab.Navigator>
    </>
  );
}
