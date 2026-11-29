// Exterior looks for the example homes. Each example gets a default preset so neighboring homes in the
// tab strip read differently; the owner's saved choices (finishes.extStyle / siding / roofFinish / trim,
// set in Edit Plan → Colors → Exterior) always win over the preset, and "As drawn" restores the
// materials authored in the model file.

export const SIDINGS = {
  'white-batten': { label: 'White board & batten', extTex: 'whiteBoard', ext: '#f4f3ef' },
  'white-lap': { label: 'White lap siding', extTex: 'lapWhite', ext: '#f5f4f0' },
  'greige-lap': { label: 'Dark greige lap siding', extTex: 'lapGreige', ext: '#77736c' },
  'charcoal-board': { label: 'Charcoal vertical board', extTex: 'board', ext: '#2a2c2f' },
  'cream-stucco': { label: 'Cream stucco', extTex: 'stucco', ext: '#e9e0cf' },
  'cedar': { label: 'Natural cedar', extTex: 'cedar', ext: '#b98a5a' },
};
export const ROOFS = {
  'dark-shingle': { label: 'Dark gray shingle', roofTex: 'darkShingle', roof: '#2e2f31' },
  'gray-shingle': { label: 'Slate gray shingle', roofTex: 'shingle', roof: '#4b5159' },
  'silver-metal': { label: 'Silver standing seam', roofTex: 'silverMetal', roof: '#c4c9ce' },
  'black-metal': { label: 'Black standing seam', roofTex: 'metal', roof: '#1b1c1e' },
};
export const TRIMS = {
  black: { label: 'Black trim & windows', trim: '#1d1e20', winFrame: '#151617' },
  white: { label: 'White trim & windows', trim: '#f4f2ec', winFrame: '#f1efe9' },
  bronze: { label: 'Bronze trim & windows', trim: '#3d2f24', winFrame: '#3a2c22' },
};
export const EXTERIOR_STYLES = {
  farmhouse: { label: 'White modern farmhouse', blurb: 'White board & batten, dark gray shingle roof, black windows and trim', siding: 'white-batten', roof: 'dark-shingle', trim: 'black', gable: 'ext', roofUnder: '#d9d4ca' },
  barn: { label: 'Charcoal modern barn', blurb: 'Charcoal vertical boards, dark metal roof, warm cedar soffits and glowing windows', siding: 'charcoal-board', roof: 'black-metal', trim: 'black', gable: 'cedar', roofUnder: '#c9a57c', roofUnderGlow: 0.3 },
  greige: { label: 'Greige classic', blurb: 'Dark greige lap siding, dark shingle roof, crisp white trim', siding: 'greige-lap', roof: 'dark-shingle', trim: 'white', gable: 'ext', roofUnder: '#ece8e0' },
  southern: { label: 'Southern farmhouse', blurb: 'White lap siding, silver standing-seam metal roof, white trim', siding: 'white-lap', roof: 'silver-metal', trim: 'white', gable: 'ext', roofUnder: '#f1eee8' },
  craftsman: { label: 'White craftsman', blurb: 'White lap siding with gray shake gables, dark roof, white trim', siding: 'white-lap', roof: 'dark-shingle', trim: 'white', gable: 'shake', roofUnder: '#ece8e0' },
  storybook: { label: 'Storybook cottage', blurb: 'Cream stucco, steep dark roof, shake gables, bronze windows', siding: 'cream-stucco', roof: 'dark-shingle', trim: 'bronze', gable: 'shake', roofUnder: '#e6dccb' },
};
// Tab order is smith-01 … smith-14, tiny-01 … tiny-04, aframe-01 … aframe-03, single-wide-01, double-wide-01;
// no two neighbors share a look. 'original' keeps the model file's own exterior (Close to Home was staged
// from the builder's photos).
export const DEFAULT_EXTERIOR = {
  'smith-01': 'craftsman', 'smith-02': 'barn', 'smith-03': 'southern', 'smith-04': 'greige', 'smith-05': 'farmhouse',
  'smith-06': 'greige', 'smith-07': 'southern', 'smith-08': 'storybook', 'smith-09': 'farmhouse', 'smith-10': 'barn',
  'smith-11': 'storybook', 'smith-12': 'southern', 'smith-13': 'original', 'smith-14': 'barn',
  'tiny-01': 'craftsman', 'tiny-02': 'barn', 'tiny-03': 'storybook', 'tiny-04': 'farmhouse',
  'aframe-01': 'barn', 'aframe-02': 'southern', 'aframe-03': 'craftsman',
  'single-wide-01': 'greige', 'double-wide-01': 'farmhouse',
};
const ID_RX = /^[a-z0-9-]{2,30}$/;
export function sanitizeExteriorFinishes(f, out) {
  if (!f || typeof f !== 'object') return out;
  if (typeof f.extStyle === 'string' && (f.extStyle === 'original' || EXTERIOR_STYLES[f.extStyle])) out.extStyle = f.extStyle;
  if (typeof f.siding === 'string' && ID_RX.test(f.siding) && SIDINGS[f.siding]) out.siding = f.siding;
  if (typeof f.roofFinish === 'string' && ID_RX.test(f.roofFinish) && ROOFS[f.roofFinish]) out.roofFinish = f.roofFinish;
  if (typeof f.trim === 'string' && ID_RX.test(f.trim) && TRIMS[f.trim]) out.trim = f.trim;
  return out;
}
/** Which preset applies: the saved choice, else this example's default, else the model's own look. */
export function exteriorStyleFor(homeId, isExample, fin) {
  if (fin && fin.extStyle) return fin.extStyle;
  if (isExample && DEFAULT_EXTERIOR[homeId]) return DEFAULT_EXTERIOR[homeId];
  return 'original';
}
/** Effective exterior materials (a new object; the model file is never mutated). */
export function resolveExteriorMaterials(base, homeId, isExample, fin = {}) {
  const out = { ...(base || {}) };
  const st = EXTERIOR_STYLES[exteriorStyleFor(homeId, isExample, fin)];
  const sidingId = fin.siding || (st && st.siding);
  const roofId = fin.roofFinish || (st && st.roof);
  const trimId = fin.trim || (st && st.trim);
  const sd = sidingId && SIDINGS[sidingId], rf = roofId && ROOFS[roofId], tr = trimId && TRIMS[trimId];
  if (sd) { out.extTex = sd.extTex; out.ext = sd.ext; out.extSkin = true; }
  if (rf) { out.roofTex = rf.roofTex; out.roof = rf.roof; }
  if (tr) { out.trim = tr.trim; out.winFrame = tr.winFrame; }
  if (st) {
    // glass gables (A-frames) stay glass; other gables take the preset's accent
    if (out.gable !== 'glass') out.gable = st.gable === 'ext' ? 'ext' : st.gable;
    if (st.roofUnder) out.roofUnder = st.roofUnder;
    if (st.roofUnderGlow != null) out.roofUnderGlow = st.roofUnderGlow; else if (!base?.roofUnderGlow) delete out.roofUnderGlow;
  }
  return out;
}
