import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Brouillons (texte et vocal) par utilisateur et par discussion, conservés après fermeture
const CLE = 'brouillons';
let tout = {};
const abonnes = new Set();
const pret = AsyncStorage.getItem(CLE).then((v) => {
  const garde = JSON.parse(v || '{}');
  // Application fermée pendant un enregistrement non arrêté : il est perdu, on retire sa mention
  Object.keys(garde).forEach((k) => {
    if (garde[k].vocal?.enCours) delete garde[k].vocal;
    if (!garde[k].texte && !garde[k].vocal) delete garde[k];
  });
  tout = { ...garde, ...tout }; abonnes.forEach((f) => f()); }).catch(() => {});

function publier() {
  abonnes.forEach((f) => f());
  pret.then(() => AsyncStorage.setItem(CLE, JSON.stringify(tout))).catch(() => {});
}

export function ecrireBrouillon(cle, champs) {
  const b = { ...tout[cle], ...champs };
  if (!b.texte && !b.vocal) delete tout[cle];
  else tout[cle] = b;
  publier();
}

export function viderBrouillons() {
  tout = {};
  publier();
}

// Redessine l'écran quand un brouillon change
export function useBrouillons() {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const f = () => setVersion((v) => v + 1);
    abonnes.add(f);
    f();
    return () => abonnes.delete(f);
  }, []);
  return (cle) => tout[cle];
}
