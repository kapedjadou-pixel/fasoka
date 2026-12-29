import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../../theme/colors';

const liste = (s) => s.split(' ');
const CATEGORIES = [
  ['😀', liste('😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😋 😛 😜 🤪 🤗 🤭 🤔 🤐 😐 😑 😶 😏 😒 🙄 😬 😔 😪 😴 😷 🤒 🤢 🤧 🥵 🥶 😎 🤓 😕 😟 🙁 😮 😲 😳 🥺 😢 😭 😱 😖 😞 😓 😩 😫 😤 😡 😠 🤯')],
  ['👍', liste('👍 👎 👌 ✌️ 🤞 🤟 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💪 👀 🧠 👤 👥 🙋 🙆 🙅 🤷 🤦 🚶 🏃')],
  ['❤️', liste('❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 ⭐ 🌟 ✨ 🔥 💯 ✅ ❌ ❓ ❗ ⚠️ 🎉 🎊 🎁 🏆')],
  ['🛒', liste('🛒 🛍️ 📦 🚚 🛵 🏍️ 🚗 🚲 🏠 🏪 📍 🗺️ ⏰ 📅 📞 📱 💻 📷 📺 💰 💵 💳 🧾 👕 👗 👖 👟 👜 ⌚ 🔑 🔒 📝')],
  ['🍔', liste('🍎 🍌 🍊 🍍 🥭 🍉 🍇 🍅 🥑 🌽 🥕 🍞 🧀 🍗 🍖 🍔 🍟 🍕 🌭 🥪 🍳 🍲 🍚 🍝 🍰 🍩 🍫 🍬 ☕ 🥤 🧃 💧')],
];
let recents = [];

export default function PanneauEmojis({ onChoisir }) {
  const [categorie, setCategorie] = useState(recents.length ? -1 : 0);
  const emojis = categorie < 0 ? recents : CATEGORIES[categorie][1];

  function choisir(e) {
    recents = [e, ...recents.filter((x) => x !== e)].slice(0, 32);
    onChoisir(e);
  }

  return (
    <View style={styles.panneau}>
      <View style={styles.onglets}>
        {[['🕘', -1], ...CATEGORIES.map((c, i) => [c[0], i])].map(([icone, i]) => (
          <Pressable key={icone} style={[styles.onglet, categorie === i && styles.actif]} onPress={() => setCategorie(i)}>
            <Text style={{ fontSize: 18 }}>{icone}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={styles.grille}>
        {emojis.map((e) => (
          <Pressable key={e} style={styles.case} onPress={() => choisir(e)}><Text style={{ fontSize: 25 }}>{e}</Text></Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panneau: { height: 250, backgroundColor: COLORS.blanc },
  onglets: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: COLORS.fond },
  onglet: { flex: 1, alignItems: 'center', paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  actif: { borderBottomColor: COLORS.jaune },
  grille: { flexDirection: 'row', flexWrap: 'wrap', padding: 6 },
  case: { width: '12.5%', alignItems: 'center', paddingVertical: 6 },
});
