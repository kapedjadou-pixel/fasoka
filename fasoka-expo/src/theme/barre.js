import { useSafeAreaInsets } from 'react-native-safe-area-context';

// La barre d'onglets flotte au-dessus des pages : marge à réserver en bas pour ne rien cacher
export function useEspaceBarre() {
  return 84 + Math.max(useSafeAreaInsets().bottom, 8);
}
