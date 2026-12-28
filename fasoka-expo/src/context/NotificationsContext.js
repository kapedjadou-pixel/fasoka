import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { ApiClient } from '../api/apiClient';
import { useAuth } from './AuthContext';

const Contexte = createContext(null);
export const useNotifications = () => useContext(Contexte);
const MOBILE = Platform.OS !== 'web';

if (MOBILE) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function enregistrerAppareil() {
  await Notifications.setNotificationChannelAsync('default', { name: 'FASOKA', importance: Notifications.AndroidImportance.MAX });
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId });
  await ApiClient.post('/notifications/appareil', { token: data });
  await AsyncStorage.setItem('push_token', data);
}

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const [etat, setEtat] = useState({ notifications: [], non_lues: 0 });
  const [cible, setCible] = useState(null); // écran à ouvrir après un clic

  const charger = useCallback(() => {
    if (user) ApiClient.get('/notifications').then(setEtat).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) {
      setEtat({ notifications: [], non_lues: 0 });
      setCible(null);
      AsyncStorage.getItem('push_token').then((token) => token && ApiClient.post('/notifications/appareil/retirer', { token })).catch(() => {});
      return undefined;
    }
    charger();
    const minuteur = setInterval(() => AppState.currentState === 'active' && charger(), 30000);
    const abonnement = AppState.addEventListener('change', (s) => s === 'active' && charger());
    return () => { clearInterval(minuteur); abonnement.remove(); };
  }, [user, charger]);

  const ouvrir = useCallback((n) => {
    if (n.id) ApiClient.post('/notifications/lues', { id: n.id }).then(charger).catch(() => {});
    setCible({ ...n, cle: Date.now() });
  }, [charger]);

  useEffect(() => {
    if (!MOBILE || !user) return undefined;
    enregistrerAppareil().catch((e) => console.warn('Notifications indisponibles :', e.message));
    const clic = (reponse) => {
      const donnees = reponse?.notification?.request?.content?.data;
      if (donnees?.cible) ouvrir(donnees);
    };
    // Application ouverte par un clic sur une alerte (une seule fois par alerte)
    Notifications.getLastNotificationResponseAsync().then(async (r) => {
      const id = r?.notification?.request?.identifier;
      if (!id || (await AsyncStorage.getItem('dernier_clic')) === id) return;
      await AsyncStorage.setItem('dernier_clic', id);
      clic(r);
    }).catch(() => {});
    const reception = Notifications.addNotificationReceivedListener(charger);
    const reponse = Notifications.addNotificationResponseReceivedListener(clic);
    return () => { reception.remove(); reponse.remove(); };
  }, [user]);

  // Archiver, désarchiver ou supprimer ; l'erreur remonte à la fenêtre
  const gerer = (ids, action) => ApiClient.post('/notifications/gerer', { ids, action }).then(charger);

  const consulter = useCallback((type, cote, cibles) => {
    if (!cibles.length) return;
    ApiClient.post('/notifications/consultees', { type, cote, cibles }).then((r) => r.modifiees && charger()).catch(() => {});
  }, [charger]);

  const toutLire = () => ApiClient.post('/notifications/lues', {}).then(charger).catch(() => {});

  return (
    <Contexte.Provider value={{ ...etat, cible, charger, ouvrir, toutLire, gerer, consulter, consommer: () => setCible(null) }}>
      {children}
    </Contexte.Provider>
  );
}
