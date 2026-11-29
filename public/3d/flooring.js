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


function hexRgb(hex) {
  const h = String(hex || '#c8b89a').replace('#', '');
  const n = parseInt(h.length === 3 ? h[0]+h[0]+h[1]+h[1]+h[2]+h[2] : h.slice(0, 6), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbStr(r, g, b, a) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return a == null ? `rgb(${c(r)},${c(g)},${c(b)})` : `rgba(${c(r)},${c(g)},${c(b)},${a})`;
}

const _swatchCache = new Map();

/** Small data-URL thumbnail of a catalog floor, for picker swatches. */
export function floorSwatchUrl(id) {
  const spec = FLOOR_CATALOG[id];
  if (!spec) return '';
  if (_swatchCache.has(id)) return _swatchCache.get(id);
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const { r, g, b } = hexRgb(spec.color || '#d4c4a8');
  const shade = (k) => rgbStr(r * k, g * k, b * k);
  ctx.fillStyle = shade(0.72);
  ctx.fillRect(0, 0, size, size);
  if (spec.tile) {
    const n = /ceramic/.test(spec.id) ? 6 : 4;
    const grout = 2;
    const cell = (size - grout) / n;
    ctx.fillStyle = rgbStr(r * 0.45, g * 0.45, b * 0.45);
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const k = 0.88 + ((i * 5 + j * 9) % 5) * 0.04;
        ctx.fillStyle = shade(k);
        ctx.fillRect(j * cell + grout * 0.5, i * cell + grout * 0.5, cell - grout, cell - grout);
      }
    }
  } else if (spec.id === 'carpet') {
    ctx.fillStyle = shade(1);
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const k = 0.7 + (i * 17 % 11) * 0.04;
      ctx.fillStyle = shade(k);
      ctx.fillRect((i * 13) % size, (i * 29) % size, 2, 2);
    }
  } else if (spec.id === 'polished-concrete' || spec.id === 'natural-stone' || spec.base === 'concrete' || spec.base === 'slate') {
    ctx.fillStyle = shade(0.95);
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 80; i++) {
      const k = 0.75 + (i * 13 % 9) * 0.04;
      ctx.fillStyle = rgbStr(r * k, g * k, b * k, 0.55);
      ctx.beginPath();
      ctx.ellipse((i * 19) % size, (i * 31) % size, 4 + (i % 6), 3 + (i % 5), i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const rows = 5, h = size / rows;
    for (let row = 0; row < rows; row++) {
      let x = (row % 2) ? -10 : 0;
      let col = 0;
      while (x < size) {
        const w = 16 + ((row * 7 + col * 3) % 9);
        const k = 0.82 + ((row * 11 + col * 5) % 6) * 0.05;
        ctx.fillStyle = shade(k);
        ctx.fillRect(x + 1, row * h + 1, w - 2, h - 2);
        ctx.fillStyle = rgbStr(r * 0.45, g * 0.4, b * 0.32, 0.35);
        ctx.fillRect(x + w - 1, row * h + 1, 1, h - 2);
        x += w;
        col++;
      }
    }
  }
  const url = c.toDataURL('image/png');
  _swatchCache.set(id, url);
  return url;
}

export const FLOORING_CREDIT = 'Floor maps reuse CC0 textures from ambientCG (public/tex/LICENSE.txt) plus procedural plank and tile canvases in the viewer.';
