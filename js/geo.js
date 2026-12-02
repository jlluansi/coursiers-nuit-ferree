// Outils géographiques : distances, caps, angles.

const R = 6371000; // rayon de la Terre en mètres
const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;

// Distance en mètres entre deux points {lat, lon}.
export function distance(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Cap (0 = nord, 90 = est) pour aller de a vers b, en degrés.
export function bearing(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// Différence signée entre deux caps, entre -180 et 180 (positif = à droite).
export function angleDiff(from, to) {
  return ((to - from + 540) % 360) - 180;
}

// Point atteint en partant de p, sur un cap donné, après d mètres.
export function destination(p, heading, d) {
  const br = rad(heading);
  const lat1 = rad(p.lat), lon1 = rad(p.lon);
  const dr = d / R;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(dr) + Math.cos(lat1) * Math.sin(dr) * Math.cos(br));
  const lon2 = lon1 + Math.atan2(Math.sin(br) * Math.sin(dr) * Math.cos(lat1),
    Math.cos(dr) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: deg(lat2), lon: deg(lon2) };
}

// Classe un angle relatif en direction : 'gauche', 'droite', 'tout droit' ou 'demi-tour'.
export function relativeDirection(delta) {
  const a = Math.abs(delta);
  if (a <= 30) return 'tout droit';
  if (a >= 150) return 'demi-tour';
  return delta > 0 ? 'droite' : 'gauche';
}

// Description parlée d'une direction relative (pour guider le retour).
export function describeRelative(delta) {
  const a = Math.abs(delta);
  if (a <= 25) return 'droit devant toi';
  if (a >= 155) return 'derrière toi';
  if (a <= 65) return delta > 0 ? 'devant, sur ta droite' : 'devant, sur ta gauche';
  if (a <= 115) return delta > 0 ? 'sur ta droite' : 'sur ta gauche';
  return delta > 0 ? 'derrière, sur ta droite' : 'derrière, sur ta gauche';
}

// Distance parlée : "350 mètres", "1,2 kilomètre".
export function spokenDistance(m) {
  if (m < 950) return `${Math.round(m / 50) * 50} mètres`;
  const km = (m / 1000).toFixed(1).replace('.0', '').replace('.', ',');
  return `${km} kilomètre${m >= 1950 ? 's' : ''}`;
}
