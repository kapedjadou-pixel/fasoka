import React, { useEffect, useRef } from 'react';
import { View, Text, Image, Animated, Easing, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '../theme/colors';
import { OMBRE } from '../theme/ombre';
import { POLICE_FORTE } from '../theme/polices';

const LOGO = require('../../assets/logo.png');
const PISTE = 160;
const CURSEUR = 56;

// Écran d'attente : logo qui « respire » et fine barre animée
export default function EcranChargement() {
  const apparition = useRef(new Animated.Value(0)).current;
  const souffle = useRef(new Animated.Value(0)).current;
  const barre = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const aller = (valeur, toValue, duration) =>
      Animated.timing(valeur, { toValue, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true });

    const animations = [
      aller(apparition, 1, 300),
      Animated.loop(Animated.sequence([aller(souffle, 1, 900), aller(souffle, 0, 900)])),
      Animated.loop(aller(barre, 1, 1100)),
    ];
    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, []);

  return (
    <View style={styles.page} accessibilityRole="progressbar" accessibilityLabel="Chargement de FASOKA">
      <StatusBar style="dark" backgroundColor={COLORS.fond} />
      <Animated.View style={[styles.contenu, { opacity: apparition }]}>
        <Animated.View style={[styles.carte, { transform: [{ scale: souffle.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        </Animated.View>
        <Text style={styles.nom}>FASOKA</Text>
        <Text style={styles.slogan}>Achetez et vendez en toute simplicité</Text>
        <View style={styles.piste}>
          <Animated.View
            style={[styles.curseur, { transform: [{ translateX: barre.interpolate({ inputRange: [0, 1], outputRange: [-CURSEUR, PISTE] }) }] }]}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.fond, alignItems: 'center', justifyContent: 'center', padding: 24 },
  contenu: { alignItems: 'center' },
  carte: { ...OMBRE, backgroundColor: COLORS.blanc, borderRadius: 32, padding: 18 },
  logo: { width: 96, height: 96, borderRadius: 20 },
  nom: { fontSize: 34, fontFamily: POLICE_FORTE, color: COLORS.marine, letterSpacing: 2, marginTop: 24 },
  slogan: { fontSize: 13.5, color: COLORS.gris, textAlign: 'center', marginTop: 4 },
  piste: { width: PISTE, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(14, 42, 110, 0.1)', marginTop: 30 },
  curseur: { width: CURSEUR, height: 4, borderRadius: 2, backgroundColor: COLORS.jaune },
});
