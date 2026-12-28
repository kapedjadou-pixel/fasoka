// Deux produits sont « similaires » s'ils partagent un mot important de leur nom (ou un synonyme)
const VIDES = new Set(('de du des le la les un une et ou en au aux avec pour sans sur par the neuf neuve nouveau nouvelle occasion '
  + 'original qualite pro max mini plus lot pack set kit paire grand grande petit petite noir noire blanc blanche rouge bleu bleue '
  + 'vert verte gris grise jaune rose homme femme enfant accessoire pouce plat '
  // Les marques ne suffisent pas : un téléphone Samsung n’est pas similaire à une télé Samsung
  + 'samsung lg apple sony hisense tecno itel infinix xiaomi huawei oppo nasco tcl hp dell lenovo asus acer nike adidas puma').split(' ').map((m) => m.replace(/[sx]$/, '')));
const SYNONYMES = [
  ['television', 'televiseur', 'tele', 'tv', 'smarttv', 'ecran', 'moniteur'],
  ['telephone', 'smartphone', 'portable', 'iphone', 'android'],
  ['ordinateur', 'pc', 'laptop', 'macbook'],
  ['refrigerateur', 'frigo', 'congelateur'],
  ['chaussure', 'basket', 'sneaker', 'sandale', 'soulier', 'botte'],
  ['veste', 'costume', 'blazer', 'manteau', 'blouson'],
  ['chemise', 'tshirt', 'shirt', 'polo', 'maillot'],
  ['pantalon', 'jean', 'jeans', 'short'],
  ['robe', 'jupe'],
  ['ecouteur', 'casque', 'airpod'],
  ['enceinte', 'baffle'],
  ['montre', 'smartwatch'],
  ['sac', 'sacoche', 'cartable'],
  ['ventilateur', 'climatiseur', 'split'],
];
const racine = (m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m);
const GROUPE = new Map(SYNONYMES.flatMap((g) => g.map((m) => [racine(m), g[0]])));

function motsCles(nom) {
  const mots = String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/t-shirt/g, 'tshirt').split(/[^a-z0-9]+/).map(racine);
  return new Set(mots.filter((m) => (m.length > 2 || GROUPE.has(m)) && !VIDES.has(m) && !/^\d/.test(m)).map((m) => GROUPE.get(m) || m));
}

function classer(base, candidats) {
  const cles = motsCles(base.nom);
  const ecart = (p) => Math.abs(Number(p.prix) - Number(base.prix));
  return candidats
    .map((p) => ({ p, communs: [...motsCles(p.nom)].filter((m) => cles.has(m)).length }))
    .filter((x) => x.communs > 0)
    .sort((a, b) => b.communs - a.communs || ecart(a.p) - ecart(b.p))
    .slice(0, 10)
    .map((x) => x.p);
}

module.exports = { classer, motsCles };
