// Generates a top-down pizza illustration as an SVG string from ingredient names.
// Colours come from the ingredients themselves, and topping positions are seeded per
// ingredient so adding a veggie never reshuffles the ones already on the pizza.

const BASE = {
  'Classic Hand-Tossed': ['#dcae6c', 11],
  'Thin Crust': ['#d2a05e', 6],
  'Cheese Burst': ['#e3b668', 17],
  'Whole Wheat': ['#b98a55', 11],
  Multigrain: ['#a98254', 11],
};
const SAUCE = {
  'Classic Tomato': '#c5442a',
  Pesto: '#7a9a3e',
  Barbecue: '#6e3322',
  'Garlic Alfredo': '#efe3c8',
  'Spicy Arrabbiata': '#a52a1b',
};
const CHEESE = {
  Mozzarella: '#f6e8b8',
  Cheddar: '#efb447',
  Parmesan: '#f2dc9c',
  'Four Cheese Blend': '#f3d27c',
  'Vegan Cashew Cheese': '#f0e2c8',
};
const VEG = {
  Onion: ['ring', '#c9b2e0'],
  Capsicum: ['ring', '#5e8c3a'],
  Mushroom: ['blob', '#e3d2b6'],
  'Black Olives': ['ring', '#27231d'],
  'Sweet Corn': ['dot', '#f1c232'],
  Tomato: ['blob', '#cf3f2a'],
  Jalapeño: ['ring', '#3f7d2c'],
  'Baby Spinach': ['leaf', '#2f6b3a'],
};

function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function renderPizza(names = []) {
  const base = names.find((n) => BASE[n]);
  const sauce = names.find((n) => SAUCE[n]);
  const cheese = names.find((n) => CHEESE[n]);
  const veggies = names.filter((n) => VEG[n]);

  if (!base) {
    return `<svg viewBox="0 0 200 200" role="img" aria-label="Empty pizza base"><circle cx="100" cy="100" r="94" fill="none" stroke="#1d1b17" stroke-opacity=".35" stroke-dasharray="3 6"/></svg>`;
  }
  const [crust, crustW] = BASE[base];
  const R = 96;
  const rs = R - crustW; // sauce radius
  let s = `<svg viewBox="0 0 200 200" role="img" aria-label="Pizza: ${names.join(', ')}">`;
  s += `<circle cx="102" cy="104" r="${R}" fill="#1d1b17" opacity=".10"/>`; // soft shadow
  s += `<circle cx="100" cy="100" r="${R}" fill="${crust}"/>`;
  s += `<circle cx="100" cy="100" r="${R - 1.5}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`;
  s += `<circle cx="100" cy="100" r="${rs}" fill="${sauce ? SAUCE[sauce] : '#e7d9bf'}"/>`;
  if (cheese) {
    const r = rng(`cheese-${cheese}`);
    s += `<circle cx="100" cy="100" r="${rs - 5}" fill="${CHEESE[cheese]}" opacity=".93"/>`;
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2;
      const d = r() * (rs - 14);
      s += `<circle cx="${(100 + Math.cos(a) * d).toFixed(1)}" cy="${(100 + Math.sin(a) * d).toFixed(1)}" r="${(4 + r() * 7).toFixed(1)}" fill="#fff" opacity=".22"/>`;
    }
  }
  for (const v of veggies) {
    const [shape, color] = VEG[v];
    const r = rng(`veg-${v}`);
    const count = shape === 'dot' ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (rs - 14);
      const x = (100 + Math.cos(a) * d).toFixed(1);
      const y = (100 + Math.sin(a) * d).toFixed(1);
      const rot = (r() * 180).toFixed(0);
      if (shape === 'ring') s += `<circle cx="${x}" cy="${y}" r="${(5 + r() * 2).toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.6"/>`;
      else if (shape === 'dot') s += `<circle cx="${x}" cy="${y}" r="2.6" fill="${color}"/>`;
      else if (shape === 'blob') s += `<ellipse cx="${x}" cy="${y}" rx="7" ry="5" transform="rotate(${rot} ${x} ${y})" fill="${color}" opacity=".95"/>`;
      else s += `<ellipse cx="${x}" cy="${y}" rx="8" ry="3.4" transform="rotate(${rot} ${x} ${y})" fill="${color}"/>`;
    }
  }
  return `${s}</svg>`;
}
