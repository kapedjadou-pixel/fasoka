import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClient, ApiException } from '../api/apiClient';
import { useAuth } from './AuthContext';

const FavorisContext = createContext({
  estFavori: () => false,
  basculer: async () => ({ ok: false }),
  nombre: 0,
  message: null,
});

// Produits favoris du compte : les identifiants sont chargés une fois à la connexion pour afficher les cœurs tout de suite.
// Un clic sur le cœur change l'affichage immédiatement, puis le serveur confirme ; en cas d'échec le cœur revient
// à son état d'avant et un message l'explique (par exemple la limite de 200 favoris).
export function FavorisProvider({ children }) {
  const { user } = useAuth();
  const [ids, setIds] = useState([]);
  const [message, setMessage] = useState(null);
  const minuteur = useRef(null);

  useEffect(() => {
    setIds([]);
    if (!user) return undefined;
    let annule = false;
    ApiClient.get('/account/favoris/ids')
      .then((liste) => { if (!annule) setIds(liste); })
      .catch(() => {});
    return () => { annule = true; };
  }, [user && user.id]);

  useEffect(() => () => clearTimeout(minuteur.current), []);

  const ensemble = useMemo(() => new Set(ids), [ids]);
  const estFavori = useCallback((id) => ensemble.has(id), [ensemble]);

  function afficherMessage(texte) {
    setMessage(texte);
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => setMessage(null), 4000);
  }

  const basculer = useCallback(async (produit) => {
    const id = produit.id;
    const etait = ensemble.has(id);
    setIds((prec) => (etait ? prec.filter((x) => x !== id) : [id, ...prec.filter((x) => x !== id)]));
    try {
      if (etait) await ApiClient.delete(`/products/${id}/favori`);
      else await ApiClient.post(`/products/${id}/favori`, {});
      return { ok: true, favori: !etait };
    } catch (e) {
      // retour à l'état d'avant
      setIds((prec) => (etait ? [id, ...prec.filter((x) => x !== id)] : prec.filter((x) => x !== id)));
      afficherMessage(e instanceof ApiException ? e.message : 'Impossible de modifier vos favoris. Vérifiez votre connexion.');
      return { ok: false };
    }
  }, [ensemble]);

  const valeur = useMemo(
    () => ({ estFavori, basculer, nombre: ids.length, message, effacerMessage: () => setMessage(null) }),
    [estFavori, basculer, ids.length, message]
  );
  return <FavorisContext.Provider value={valeur}>{children}</FavorisContext.Provider>;
}

export function useFavoris() {
  return useContext(FavorisContext);
}
