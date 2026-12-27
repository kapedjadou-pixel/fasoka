import { ApiClient, ApiException } from '../api/apiClient';
import { useNotifications } from '../context/NotificationsContext';

// `espace` : 'client', 'boutique' ou 'livreur' ; `corps` : { order_id } ou { shop_id, driver_id }
export default function useEcrire(espace, onErreur) {
  const { ouvrir } = useNotifications();
  return async (corps) => {
    try {
      const conversation = await ApiClient.post('/messagerie/livreur/ouvrir', corps);
      ouvrir({ type: 'message', cote: espace, cible: conversation });
    } catch (e) {
      onErreur?.(e instanceof ApiException ? e.message : 'Connexion impossible.');
    }
  };
}
