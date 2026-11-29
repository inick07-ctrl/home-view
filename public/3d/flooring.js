// PeakStead Designs — residential flooring catalog and PBR materials.
// Types follow common U.S. remodeling surveys (hardwood, engineered wood, LVP/LVT,
// laminate, porcelain/ceramic tile, carpet, natural stone, polished concrete, cork, bamboo)
// plus popular wood species and stains. Maps reuse existing CC0 ambientCG textures
// (see /tex/LICENSE.txt) and procedural plank/tile canvases already in the viewer.

export const FLOOR_ID_RE = /^[a-z0-9-]{2,40}$/;

export const FLOOR_GROUPS = [
  { id: 'types', name: 'Floor types' },
  { id: 'wood', name: 'Wood species & stains' },
];

// base: key into the viewer's TEX / MAT maps
// scale: world-space UV repeat (feet)
const C = (id, name, group, base, color, o = {}) => ({
  id, name, group, base, color,
  roughness: o.r ?? 0.72,
  metalness: o.m ?? 0.02,
  scale: o.s ?? 6,
  env: o.env ?? 0.08,
  plank: o.plank !== false && group === 'wood' || !!o.plank,
  tile: !!o.tile,
  wetDefault: !!o.wet,
  note: o.note || '',
});

export const FLOOR_CATALOG = {
  // --- Top residential floor types ---
  'hardwood': C('hardwood', 'Hardwood', 'types', 'lightOak', '#e8d2a8', { s: 5.5, r: 0.62, plank: true, note: 'Solid hardwood planks (default: white oak, natural)' }),
  'engineered-wood': C('engineered-wood', 'Engineered wood', 'types', 'lightOak', '#e2cc9e', { s: 5.2, r: 0.58, plank: true, note: 'Layered wood veneer over plywood; more stable than solid' }),
  'lvp': C('lvp', 'LVP / LVT', 'types', 'lightOak', '#d9c4a0', { s: 4.6, r: 0.48, plank: true, note: 'Luxury vinyl plank / tile — waterproof, even grain' }),
  'laminate': C('laminate', 'Laminate', 'types', 'wood', '#d4b48a', { s: 4.8, r: 0.36, plank: true, note: 'Photo-film plank with a glossier wear layer' }),
  'porcelain-tile': C('porcelain-tile', 'Porcelain tile', 'types', 'tile', '#e8ebea', { s: 3.2, r: 0.45, tile: true, wet: true, plank: false, note: 'Dense glazed tile — default in baths and laundry' }),
  'ceramic-tile': C('ceramic-tile', 'Ceramic tile', 'types', 'subway', '#f0eeea', { s: 2.6, r: 0.5, tile: true, wet: true, plank: false, note: 'Smaller ceramic field tile' }),
  'carpet': C('carpet', 'Carpet', 'types', 'carpet', '#c9bcae', { s: 8, r: 0.95, m: 0, env: 0, plank: false, note: 'Cut-pile soft floor' }),
  'natural-stone': C('natural-stone', 'Natural stone', 'types', 'slate', '#e4dccf', { s: 6.5, r: 0.55, tile: true, plank: false, note: 'Flagstone / limestone pattern' }),
  'polished-concrete': C('polished-concrete', 'Polished concrete', 'types', 'concrete', '#b9bbb8', { s: 10, r: 0.28, m: 0.08, env: 0.35, plank: false, note: 'Burnished slab, slight sheen' }),
  'cork': C('cork', 'Cork', 'types', 'lightOak', '#c9a066', { s: 3.6, r: 0.82, plank: true, note: 'Warm, matte, tightly patterned' }),
  'bamboo': C('bamboo', 'Bamboo', 'types', 'lightOak', '#d8c070', { s: 4.2, r: 0.55, plank: true, note: 'Narrow, yellowish-green planks' }),

  // --- Wood species and popular stains ---
  'white-oak-natural': C('white-oak-natural', 'White oak — natural', 'wood', 'lightOak', '#e8d4aa', { s: 5.5, r: 0.62, plank: true }),
  'white-oak-honey': C('white-oak-honey', 'White oak — honey', 'wood', 'lightOak', '#d4a45c', { s: 5.5, r: 0.6, plank: true }),
  'white-oak-gray': C('white-oak-gray', 'White oak — weathered gray', 'wood', 'lightOak', '#c4b8a6', { s: 5.5, r: 0.68, plank: true }),
  'white-oak-espresso': C('white-oak-espresso', 'White oak — espresso', 'wood', 'walnutPlank', '#c4a894', { s: 5.5, r: 0.58, plank: true }),
  'white-oak-whitewash': C('white-oak-whitewash', 'White oak — whitewash', 'wood', 'lightOak', '#f2ead8', { s: 5.5, r: 0.7, plank: true }),
  'red-oak': C('red-oak', 'Red oak', 'wood', 'wood', '#e0b07a', { s: 5.5, r: 0.64, plank: true }),
  'hickory': C('hickory', 'Hickory', 'wood', 'wood', '#c49a62', { s: 5.8, r: 0.66, plank: true, note: 'High contrast grain' }),
  'maple': C('maple', 'Maple', 'wood', 'lightOak', '#f0dcb4', { s: 5.2, r: 0.55, plank: true }),
  'walnut': C('walnut', 'Walnut', 'wood', 'walnutPlank', '#e8d4c0', { s: 5.5, r: 0.6, plank: true }),
  'cherry': C('cherry', 'Cherry', 'wood', 'wood', '#d49268', { s: 5.4, r: 0.5, plank: true }),
  'ash': C('ash', 'Ash', 'wood', 'lightOak', '#e0d0b0', { s: 5.4, r: 0.64, plank: true }),
};

export const FLOOR_LIST = Object.values(FLOOR_CATALOG);

const STYLE_FALLBACK = {
  lightOak: 'white-oak-natural',
  walnutPlank: 'walnut',
  tile: 'porcelain-tile',
  slate: 'natural-stone',
  lightStone: 'natural-stone',
  stone: 'natural-stone',
  wood: 'hardwood',
  carpet: 'carpet',
  concrete: 'polished-concrete',
  porch: 'lvp',
  gym: 'porcelain-tile',
};

export function isFloorId(id) {
  return !!(id && FLOOR_CATALOG[id]);
}

export function isWetRoom(room) {
  const name = String(room?.[0] || '');
  const typ = String(room?.[2] || room?.[1] || '');
  return /bath|shower|powder|laundry|mud|utility|\bwc\b|toilet/i.test(name)
    || typ === 'tile'
    || typ === 'bath';
}

export function isHardOutside(room) {
  const name = String(room?.[0] || '');
  const typ = String(room?.[2] || '');
  const o = room?.[7] || {};
  return !!(o.outside || typ === 'porch' || typ === 'concrete' || typ === 'paver'
    || typ === 'terrace' || typ === 'stone'
    || /porch|patio|deck|garage|drive|terrace/i.test(name));
}

export function styleFallbackId(styleFloors, kind = 'wood') {
  const key = styleFloors && styleFloors[kind];
  return STYLE_FALLBACK[key] || STYLE_FALLBACK[kind] || 'white-oak-natural';
}

/** Default catalog id for a room, honoring per-room and whole-floor picks. */
export function resolveFloorId(room, finishes = {}, styleFloors = null) {
  const name = room?.[0] || '';
  const typ = room?.[2] || 'wood';
  const o = room?.[7] || {};
  if (o.floorId && isFloorId(o.floorId)) return o.floorId;
  const per = finishes.roomFloors && name && finishes.roomFloors[name];
  if (isFloorId(per)) return per;
  if (isWetRoom(room)) {
    const wet = finishes.wetFloor || finishes.floorWet;
    if (isFloorId(wet)) return wet;
    return 'porcelain-tile';
  }
  if (isHardOutside(room)) {
    if (typ === 'porch' || /porch|deck/i.test(name)) return 'lvp';
    if (/garage|drive/i.test(name) || typ === 'concrete') return 'polished-concrete';
    if (typ === 'paver' || typ === 'terrace' || typ === 'stone' || /patio|terrace/i.test(name)) return 'natural-stone';
    return 'lvp';
  }
  if (isFloorId(finishes.floorDefault)) return finishes.floorDefault;
  const kind = typ === 'gym' ? 'gym' : typ === 'stone' ? 'stone' : typ === 'tile' ? 'tile' : typ === 'carpet' ? 'carpet' : 'wood';
  return styleFallbackId(styleFloors, kind);
}

export function floorRotDeg(room, finishes = {}) {
  const o = room?.[7] || {};
  if (o.floorRot != null && Number.isFinite(+o.floorRot)) return +o.floorRot;
  const name = room?.[0];
  const per = finishes.floorRots && name && finishes.floorRots[name];
  if (per != null && Number.isFinite(+per)) return +per;
  return 0;
}

const _matCache = new Map();

function baseMap(TEX, MAT, base) {
  if (TEX && TEX[base]) return TEX[base];
  if (MAT && MAT[base] && MAT[base].map) return MAT[base].map;
  if (base === 'carpet' && TEX && TEX.carpet) return TEX.carpet;
  return (TEX && (TEX.lightOak || TEX.wood)) || null;
}

/** Build (and cache) a MeshStandardMaterial for a catalog floor id. */
export function floorMaterial(id, TEX, MAT, THREE) {
  const spec = FLOOR_CATALOG[id] || FLOOR_CATALOG['white-oak-natural'];
  const map = baseMap(TEX, MAT, spec.base);
  const mapId = map && (map.uuid || map.id) || 'nomap';
  const key = spec.id + ':' + mapId;
  let mat = _matCache.get(key);
  if (mat) return mat;
  mat = new THREE.MeshStandardMaterial({
    color: spec.color || '#ffffff',
    map: map || null,
    roughness: spec.roughness,
    metalness: spec.metalness,
    envMapIntensity: spec.env ?? 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  if (map) {
    mat.map = map;
    if ('colorSpace' in map) { /* already set on source */ }
  }
  mat.userData.floorId = spec.id;
  mat.userData.floorScale = spec.scale;
  mat.userData.floorPlank = !!spec.plank;
  _matCache.set(key, mat);
  return mat;
}

export function clearFloorMaterialCache() {
  for (const m of _matCache.values()) {
    // do not dispose shared maps
    try { if (m && m.dispose) m.dispose(); } catch {}
  }
  _matCache.clear();
}

export function floorScale(id) {
  return (FLOOR_CATALOG[id] && FLOOR_CATALOG[id].scale) || 6;
}

export function floorIsPlank(id) {
  const s = FLOOR_CATALOG[id];
  return !!(s && s.plank);
}

export function sanitizeRoomFloors(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, 200)) {
    if (isFloorId(v)) out[String(k).slice(0, 60)] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export function sanitizeFloorRots(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, 200)) {
    const n = +v;
    if (Number.isFinite(n)) out[String(k).slice(0, 60)] = ((n % 180) + 180) % 180;
  }
  return Object.keys(out).length ? out : undefined;
}

export const FLOORING_CREDIT = 'Floor maps reuse CC0 textures from ambientCG (public/tex/LICENSE.txt) plus procedural plank and tile canvases in the viewer.';
