import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

// La copie sur Android demande un module présent seulement dans les APK récents
export const copiePossible = Platform.OS === 'web' || Boolean(requireOptionalNativeModule('ExpoClipboard'));

export default function copier(texte) {
  if (Platform.OS === 'web') navigator.clipboard?.writeText(texte);
  else require('expo-clipboard').setStringAsync(texte);
}
