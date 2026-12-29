import { useEffect, useRef } from 'react';
import { Platform, BackHandler } from 'react-native';

// Sous-pages ouvertes, de la plus ancienne à la plus récente (web)
const pile = [];
let aIgnorer = 0; // retours déclenchés par l'application elle-même

if (Platform.OS === 'web') {
  window.addEventListener('popstate', () => {
    if (aIgnorer > 0) { aIgnorer -= 1; return; }
    // Le bouton Retour ne ferme que la sous-page du dessus
    const dessus = pile.pop();
    if (dessus) dessus.current();
  });
}

// Fait en sorte que le bouton Retour (navigateur ou téléphone) ferme la sous-page ouverte
// au lieu de quitter l'application.
export default function useRetourEnArriere(actif, surRetour) {
  const surRetourRef = useRef(surRetour);
  surRetourRef.current = surRetour;

  // Web : une entrée d'historique est ajoutée à l'ouverture d'une sous-page
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const position = pile.indexOf(surRetourRef);
    if (actif && position < 0) {
      window.history.pushState({ fasokaVue: true }, '');
      pile.push(surRetourRef);
    } else if (!actif && position >= 0) {
      // Sous-page fermée par un bouton de l'app : on retire l'entrée d'historique ajoutée
      pile.splice(position, 1);
      aIgnorer += 1;
      window.history.back();
    }
  }, [actif]);

  useEffect(() => () => {
    const position = pile.indexOf(surRetourRef);
    if (position >= 0) pile.splice(position, 1);
  }, []);

  // Android : le bouton Retour du téléphone ferme la sous-page
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      if (actif) {
        surRetourRef.current();
        return true;
      }
      return false;
    });
    return () => abonnement.remove();
  }, [actif]);
}
