import React, { useEffect } from 'react';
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
        <Tab.Screen name="LivreurProfil" component={ProfilLivreur} options={{ tabBarLabel: 'Profil' }} />
      </Tab.Navigator>
    </>
  );
}
