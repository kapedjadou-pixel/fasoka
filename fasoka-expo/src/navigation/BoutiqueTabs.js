import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { COLORS } from '../theme/colors';
import { useSpace } from '../context/SpaceContext';
import { useMessagerie } from '../context/MessagerieContext';
import ClocheNotifications from '../components/ClocheNotifications';
import { BarreOnglets } from './ClientTabs';
import BoutiqueDashboardScreen from '../screens/boutique/BoutiqueDashboardScreen';
import CatalogScreen from '../screens/boutique/CatalogScreen';
import OrdersScreen from '../screens/boutique/OrdersScreen';
import BoutiqueMessagesScreen from '../screens/boutique/BoutiqueMessagesScreen';
import ProductEditScreen from '../screens/boutique/ProductEditScreen';

const Tab = createBottomTabNavigator();
const CatalogStack = createNativeStackNavigator();


// Le catalogue a besoin de sa propre pile de navigation pour pouvoir ouvrir l'écran de modification d'un produit
function CatalogStackScreen() {
  return (
    <CatalogStack.Navigator>
      <CatalogStack.Screen name="CatalogueListe" component={CatalogScreen} options={{ headerShown: false }} />
      <CatalogStack.Screen
        name="ProductEdit"
        component={ProductEditScreen}
        options={{ title: 'Produit', headerStyle: { backgroundColor: COLORS.marine }, headerTintColor: 'white' }}
      />
    </CatalogStack.Navigator>
  );
}

export default function BoutiqueTabs({ onSelectClient }) {
  const { maBoutique } = useSpace();
  const { nonLusBoutique } = useMessagerie();
  const nonLus = maBoutique ? nonLusBoutique(maBoutique.id) : 0;

  return (
    <Tab.Navigator
      // Même barre que l'espace client ; l'étoile « Basculez » remplace les flèches de l'en-tête
      tabBar={(props) => <BarreOnglets {...props} onSelectClient={onSelectClient} onSelectBoutique={() => {}} />}
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.marine },
        headerTintColor: COLORS.blanc,
        headerRight: () => <ClocheNotifications couleur={COLORS.blanc} />,
        headerTitle: maBoutique?.nom_boutique || 'Ma Boutique',
      }}
    >
      <Tab.Screen name="Tableau de bord" component={BoutiqueDashboardScreen} options={{ tabBarLabel: 'Tableau' }} />
      <Tab.Screen name="Catalogue" component={CatalogStackScreen} options={{ headerShown: false }} />
      <Tab.Screen name="Commandes" component={OrdersScreen} />
      <Tab.Screen
        name="Messages"
        component={BoutiqueMessagesScreen}
        options={{ tabBarBadge: nonLus > 0 ? nonLus : undefined }}
      />
    </Tab.Navigator>
  );
}
