import React, { useEffect } from 'react';
import { View, Text, Image, Pressable, Platform, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CommonActions } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';
import { useCart } from '../context/CartContext';
import { useCommandes } from '../context/CommandesContext';
import { useMessagerie } from '../context/MessagerieContext';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { POLICE_FORTE } from '../theme/polices';
import FenetreFavoris from '../components/FenetreFavoris';
import ClocheNotifications from '../components/ClocheNotifications';
import { useNotifications } from '../context/NotificationsContext';
import SpaceSwitcher from '../components/SpaceSwitcher';
import { IconePastille, IconeProfil } from '../components/IconesOnglets';
import ClientHomeScreen from '../screens/client/ClientHomeScreen';
import CartScreen from '../screens/client/CartScreen';
import HistoryScreen from '../screens/client/HistoryScreen';
import MessagesScreen from '../screens/client/MessagesScreen';
import ProfileScreen from '../screens/client/ProfileScreen';
import FenetrePanier from '../components/FenetrePanier';

const Tab = createBottomTabNavigator();

// Couleur de fond de la barre supérieure
const COULEUR_BARRE = COLORS.fond;

// Noms de base des icônes Ionicons (l'onglet Profil affiche la photo du client, voir IconesOnglets.js)
const ICONES = { LivreurAccueil: 'home', Courses: 'bag-check', LivreurProfil: 'person', 'Tableau de bord': 'stats-chart', Catalogue: 'pricetags', Commandes: 'bag-check', Accueil: 'home', Messages: 'chatbubble-ellipses', Historique: 'receipt' };

const IMAGE_BASCULER = require('../../assets/basculer.png'); // étoile « Basculez »

// ---------- Logo FASOKA ----------
// Le projet ne contient pas encore de fichier logo dans un dossier assets : le logo officiel
// (monogramme F doré + pastille rouge, fichier fasoka-logomark.svg) est donc redessiné ici avec ses
// proportions exactes. Pour utiliser un fichier image à la place, ajouter-le dans fasoka-expo/assets/
// (ex : logo.png) et remplacer null ci-dessous par : require('../../assets/logo.png')
const LOGO_IMAGE = require('../../assets/logo.png')

// Dimensions et formes du logo officiel, en unités du fichier SVG d'origine
const LOGO_LARGEUR = 247;
const LOGO_HAUTEUR = 237;
const FORMES_F = [
  { gauche: 0, haut: 15, largeur: 58, hauteur: 222, rayon: 16 }, // montant vertical
  { gauche: 0, haut: 15, largeur: 176, hauteur: 58, rayon: 16 }, // barre du haut
  { gauche: 0, haut: 127, largeur: 136, hauteur: 54, rayon: 15 }, // barre du milieu
];
const PASTILLE = { gauche: 161, haut: 0, diametre: 86, bordure: 10 }; // pastille rouge cerclée de noir

// `couleurFond` : couleur du liseré autour de la pastille rouge (doit être celle du fond sur lequel le logo est posé)
function LogoFasoka({ hauteur = 30, couleurFond = COLORS.noir }) {
  if (LOGO_IMAGE) {
    return (
      <Image
        source={LOGO_IMAGE}
        style={{ height: hauteur, width: hauteur * (LOGO_LARGEUR / LOGO_HAUTEUR) }}
        resizeMode="contain"
      />
    );
  }

  const u = hauteur / LOGO_HAUTEUR; // échelle : unités SVG → pixels
  return (
    <View style={{ width: LOGO_LARGEUR * u, height: hauteur }}>
      {FORMES_F.map((forme, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: forme.gauche * u,
            top: forme.haut * u,
            width: forme.largeur * u,
            height: forme.hauteur * u,
            borderRadius: forme.rayon * u,
            backgroundColor: COLORS.or,
          }}
        />
      ))}
      <View
        style={{
          position: 'absolute',
          left: PASTILLE.gauche * u,
          top: PASTILLE.haut * u,
          width: PASTILLE.diametre * u,
          height: PASTILLE.diametre * u,
          borderRadius: (PASTILLE.diametre * u) / 2,
          borderWidth: PASTILLE.bordure * u,
          borderColor: couleurFond,
          backgroundColor: COLORS.rouge,
        }}
      />
    </View>
  );
}

// Titre de la barre supérieure : logo + nom de l'application
function TitreMarque() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityRole="header" accessibilityLabel="FASOKA">
      <LogoFasoka hauteur={34} couleurFond={COULEUR_BARRE} />
      <Text numberOfLines={1} style={{ color: COLORS.marine, fontSize: 24, fontFamily: POLICE_FORTE, marginLeft: 8 }}>
        FASOKA
      </Text>
    </View>
  );
}

// ---------- Barre d'onglets inférieure ----------
// Barre personnalisée branchée sur le navigateur existant (même routes, même écrans) : elle reçoit l'état réel
// de la navigation (`state.index`) et reproduit le comportement standard des onglets :
// événement « tabPress » (utilisé par l'écran d'accueil), navigation vers l'écran, appui long.
export function BarreOnglets({ state, descriptors, navigation, insets, onSelectClient, onSelectBoutique }) {
  const { achatDirect, setAchatDirect, setPanierOuvert } = useCart();
  useEffect(() => {
    if (!achatDirect || !state.routeNames.includes('Panier')) return;
    setPanierOuvert(false);
    navigation.navigate('Panier', { direct: achatDirect, boutique: undefined, produit: undefined });
    setAchatDirect(null);
  }, [achatDirect]);

  // Clic sur une notification : on ouvre le bon onglet (la racine a déjà choisi le bon espace)
  const { cible, consommer } = useNotifications();
  const espace = state.routeNames.includes('LivreurAccueil') ? 'livreur' : state.routeNames.includes('Accueil') ? 'client' : 'boutique';
  useEffect(() => {
    if (!cible || cible.cote !== espace) return;
    if (espace === 'livreur') {
      if (cible.type === 'message') {
        navigation.navigate('Messages', { ouvrirConversation: { conversation: cible.cible, cle: cible.cle } });
      } else {
        navigation.navigate(/^(Invitation|Candidature)/.test(cible.titre || '') ? 'LivreurAccueil' : 'Courses');
      }
    } else if (cible.type === 'message') {
      navigation.navigate('Messages', { ouvrirConversation: { conversation: cible.cible, cle: cible.cle } });
    } else if (cible.type === 'livraison') {
      navigation.navigate('Tableau de bord');
    } else {
      navigation.navigate(espace === 'client' ? 'Historique' : 'Commandes', { ouvrir: cible.cible.id, cle: cible.cle });
    }
    consommer();
  }, [cible]);

  // Le panier s'ouvre depuis l'en-tête : il n'apparaît pas dans la barre
  const elements = state.routes.map((route, index) => {
        if (route.name === 'Panier') return null;
        const { options } = descriptors[route.key];
        const focused = state.index === index; // l'onglet actif est celui réellement affiché
        const libelle =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title !== undefined
              ? options.title
              : route.name;
        const badge = options.tabBarBadge; // compteur du panier (valeur réelle, définie dans ClientTabs)

        const surAppui = () => {
          const evenement = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !evenement.defaultPrevented) {
            navigation.dispatch({
              ...CommonActions.navigate({ name: route.name, merge: true }),
              target: state.key,
            });
          }
        };
        const surAppuiLong = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole={Platform.select({ ios: 'button', default: 'tab' })}
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={
              options.tabBarAccessibilityLabel || libelle + ', onglet ' + (index + 1) + ' sur ' + state.routes.length
            }
            testID={options.tabBarTestID}
            onPress={surAppui}
            onLongPress={surAppuiLong}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.zoneIcone}>
              {route.name === 'Profil' || route.name === 'LivreurProfil' ? (
                <IconeProfil focused={focused} />
              ) : (
                <IconePastille nom={ICONES[route.name]} focused={focused} />
              )}
              {badge != null ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeTexte}>{typeof badge === 'number' && badge > 99 ? '99+' : badge}</Text>
                </View>
              ) : null}
            </View>
            <Text
              numberOfLines={1}
              style={[styles.libelle, { opacity: focused ? 1 : 0.8 }]}
            >
              {libelle}
            </Text>
          </Pressable>
        );
  });

  // « Basculez » (espace client / boutique), placé au centre : après Accueil et Messages
  elements.splice(
    2,
    0,
    <SpaceSwitcher
      key="basculer"
      onSelectClient={onSelectClient || (() => {})}
      onSelectBoutique={onSelectBoutique}
      declencheur={(ouvrir) => (
        <Pressable
          onPress={ouvrir}
          accessibilityRole="button"
          accessibilityLabel="Basculer entre espace client et boutique"
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
        >
          <View style={styles.zoneIcone}>
            <Image source={IMAGE_BASCULER} style={styles.etoile} />
          </View>
          <Text numberOfLines={1} style={styles.libelle}>Basculez</Text>
        </Pressable>
      )}
    />
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.barre,
        {
          paddingBottom: Math.max(insets.bottom, 8), // zone de sécurité du téléphone
          paddingLeft: Math.max(insets.left, 22),
          paddingRight: Math.max(insets.right, 22),
        },
      ]}
    >
      <View style={styles.capsule} />
      {elements}
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingTop: 4 },
  capsule: { ...OMBRE, position: 'absolute', left: 16, right: 16, top: 16, height: 56, borderRadius: 28, backgroundColor: COLORS.jaune },
  item: { flex: 1, alignItems: 'center', minHeight: 68, zIndex: 1, elevation: 11 },
  zoneIcone: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  etoile: { width: 58, height: 58 },
  libelle: { fontSize: 10, fontWeight: '800', color: COLORS.marine, marginTop: 2 },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: COLORS.rouge,
    borderWidth: 1.5,
    borderColor: COLORS.blanc,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTexte: { color: 'white', fontSize: 10, fontWeight: '800', lineHeight: 12 },
});

// Icônes de l'en-tête : favoris, panier, notifications
function ActionsEntete({ navigation }) {
  const { nombreArticles } = useCart();

  const bouton = (libelle, icone, couleur, compte, action) => (
    <Pressable onPress={action} hitSlop={6} accessibilityRole="button" accessibilityLabel={compte > 0 ? `${libelle}, ${compte}` : libelle} style={entete.bouton}>
      {icone === 'heart-plus-outline' ? <MaterialCommunityIcons name={icone} size={27} color={couleur} /> : <Ionicons name={icone} size={26} color={couleur} />}
      {compte > 0 ? (
        <View style={styles.badge}><Text style={styles.badgeTexte}>{compte > 99 ? '99+' : compte}</Text></View>
      ) : null}
    </Pressable>
  );

  return (
    <View style={entete.rangee}>
      <FenetreFavoris />
      <FenetrePanier />
      <ClocheNotifications />
    </View>
  );
}

const entete = StyleSheet.create({
  rangee: { flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  bouton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});

export default function ClientTabs({ onSelectBoutique }) {
  const { nombreArticles } = useCart();
  const { nonLusClient } = useMessagerie();
  const { misesAJour } = useCommandes();

  return (
    <>
    {/* Barre blanche : icônes de la barre d'état en sombre (retour automatique au style global en quittant l'espace client) */}
    <StatusBar style="dark" />
    <Tab.Navigator
      tabBar={(props) => <BarreOnglets {...props} onSelectBoutique={onSelectBoutique} />}
      screenOptions={({ route, navigation }) => ({
        headerStyle: { backgroundColor: COULEUR_BARRE },
        headerShadowVisible: false,
        headerTintColor: COLORS.noir,
        headerTitle: () => <TitreMarque />,
        headerTitleAlign: 'left',
        headerRight: () => <ActionsEntete navigation={navigation} />,
        // Compteurs : nombre d'articles du panier, messages non lus (valeurs réelles, affichées par la barre personnalisée)
        tabBarBadge:
          route.name === 'Panier' && nombreArticles > 0
            ? nombreArticles
            : route.name === 'Messages' && nonLusClient > 0
              ? nonLusClient
              : route.name === 'Historique' && misesAJour > 0
                ? misesAJour
                : undefined,
        tabBarAccessibilityLabel:
          route.name === 'Panier' && nombreArticles > 0
            ? 'Panier, ' + nombreArticles + (nombreArticles > 1 ? ' articles' : ' article')
            : route.name === 'Messages' && nonLusClient > 0
              ? 'Messages, ' + nonLusClient + (nonLusClient > 1 ? ' non lus' : ' non lu')
              : route.name === 'Historique' && misesAJour > 0
                ? 'Historique, ' + misesAJour + (misesAJour > 1 ? ' commandes mises à jour' : ' commande mise à jour')
                : undefined,
      })}
    >
      <Tab.Screen name="Accueil" component={ClientHomeScreen} />
      <Tab.Screen name="Messages" component={MessagesScreen} />
      <Tab.Screen name="Panier" component={CartScreen} />
      <Tab.Screen name="Historique" component={HistoryScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
    </>
  );
}
