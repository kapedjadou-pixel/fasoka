import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useFonts, LeagueSpartan_700Bold, LeagueSpartan_800ExtraBold } from '@expo-google-fonts/league-spartan';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { SpaceProvider, useSpace } from './src/context/SpaceContext';
import { CartProvider } from './src/context/CartContext';
import { FavorisProvider } from './src/context/FavorisContext';
import { ApiClient } from './src/api/apiClient';

import LoginScreen from './src/screens/auth/LoginScreen';
import SignupScreen from './src/screens/auth/SignupScreen';
import ConditionsScreen from './src/screens/auth/ConditionsScreen';
import { MessagerieProvider } from './src/context/MessagerieContext';
import { CommandesProvider } from './src/context/CommandesContext';
import { NotificationsProvider, useNotifications } from './src/context/NotificationsContext';
import EspaceLivreurScreen from './src/screens/livreur/EspaceLivreurScreen';
import MiseAJourApk from './src/components/MiseAJourApk';
import EcranChargement from './src/components/EcranChargement';
import BandeauMiseAJour from './src/components/BandeauMiseAJour';
import ShopCreationScreen from './src/screens/boutique/ShopCreationScreen';
import ClientTabs from './src/navigation/ClientTabs';
import BoutiqueTabs from './src/navigation/BoutiqueTabs';
import { COLORS } from './src/theme/colors';

const AuthStack = createNativeStackNavigator();

function EcranAuth() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Signup" component={SignupScreen} options={{ headerShown: true, title: 'Créer un compte' }} />
    </AuthStack.Navigator>
  );
}

// Racine de navigation : bascule entre connexion / espace client / création boutique / espace boutique.
function RacineApp() {
  const { user, chargementSession } = useAuth();
  const { cible } = useNotifications();
  const { aUneBoutique, setMaBoutique } = useSpace();
  const [espaceActif, setEspaceActif] = useState('client'); // 'client' | 'creation-boutique' | 'boutique'

  // Après connexion (ou restauration de session), on retrouve la boutique existante de l'utilisateur
  useEffect(() => {
    if (user && !aUneBoutique) {
      ApiClient.get('/shops/mine')
        .then((boutiques) => {
          if (boutiques && boutiques.length > 0) {
            setMaBoutique(boutiques[0]);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  // Une notification peut concerner l'autre espace : on bascule
  useEffect(() => {
    if (cible?.cote === 'client') setEspaceActif('client');
    if (cible?.cote === 'livreur') setEspaceActif('livreur');
    if (cible?.cote === 'boutique' && aUneBoutique) setEspaceActif('boutique');
  }, [cible?.cle, aUneBoutique]);

  // Pendant qu'on cherche une session enregistrée, on affiche un écran d'attente
  // (sinon l'écran de connexion clignoterait à chaque actualisation de la page)
  if (chargementSession) {
    return <EcranChargement />;
  }

  if (!user) return <EcranAuth />;

  // Comptes existants : il faut accepter la politique de confidentialité et les conditions d'utilisation pour continuer
  if (user.conditions_acceptees_le === null) return <ConditionsScreen />;

  if (espaceActif === 'livreur') {
    return (
      <EspaceLivreurScreen
        onSelectClient={() => setEspaceActif('client')}
        onSelectBoutique={() => setEspaceActif(aUneBoutique ? 'boutique' : 'creation-boutique')}
      />
    );
  }

  if (espaceActif === 'creation-boutique') {
    return <ShopCreationScreen onCree={() => setEspaceActif('boutique')} />;
  }

  if (espaceActif === 'boutique' && aUneBoutique) {
    return <BoutiqueTabs onSelectClient={() => setEspaceActif('client')} />;
  }

  return (
    <ClientTabs
      onSelectBoutique={() => setEspaceActif(aUneBoutique ? 'boutique' : 'creation-boutique')}
    />
  );
}

export default function App() {
  // Police des titres (en cas d'échec de chargement, la police du téléphone est utilisée)
  const [policesPretes, erreurPolices] = useFonts({ LeagueSpartan_700Bold, LeagueSpartan_800ExtraBold });
  if (!policesPretes && !erreurPolices) return <EcranChargement />;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <SpaceProvider>
        <NotificationsProvider>
          <CartProvider>
            <FavorisProvider>
            <MessagerieProvider>
              <CommandesProvider>
              <NavigationContainer>
                <StatusBar style="light" backgroundColor={COLORS.noir} />
                <BandeauMiseAJour />
                <MiseAJourApk />
                <RacineApp />
              </NavigationContainer>
              </CommandesProvider>
            </MessagerieProvider>
            </FavorisProvider>
          </CartProvider>
        </NotificationsProvider>
        </SpaceProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
