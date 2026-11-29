// PeakStead Designs — second-story helpers (Floor 1 / Floor 2 / Whole home).
// Floor 2 rooms and walls are tagged with options.story === 2 and options.z = floor2Z.
// One-story projects stay unchanged: no tag means Floor 1 at z = 0.

export const SLAB = 0.75; // floor structure between stories (ft)
export const VIEW = { floor1: 'floor1', floor2: 'floor2', whole: 'whole' };

export function storyHeight(M) {
  const h = M && M.wallH;
  return (h != null && Number.isFinite(+h) && +h > 6) ? +h : 9;
}

export function floor2Z(M) {
  return storyHeight(M) + SLAB;
}

export function isFloor2Opts(o) {
  if (!o || typeof o !== 'object') return false;
  if (o.loft || o.noFloor) return false; // existing loft decks are not a full second story
  if (o.story === 2 || o.story === '2') return true;
  if (o.level === 1 || o.level === '1' || o.level === 'floor2') return true;
  if (o.floorLevel === 2 || o.floorLevel === 'upper-story') return true;
  return false;
}

export function roomStory(room) {
  return isFloor2Opts(room && room[7]) ? 2 : 1;
}

export function roomZ(room, M) {
  const o = (room && room[7]) || {};
  if (o.z != null && Number.isFinite(+o.z) && isFloor2Opts(o)) return +o.z;
  if (isFloor2Opts(o)) return floor2Z(M);
  if (o.deckZ != null && Number.isFinite(+o.deckZ) && (o.loft || o.noFloor)) return +o.deckZ;
  if (o.loftZ != null && Number.isFinite(+o.loftZ) && (o.loft || o.noFloor)) return +o.loftZ;
  return 0;
}

export function wallOpts(w) {
  if (!Array.isArray(w)) return {};
  for (let i = w.length - 1; i >= 4; i--) {
    const v = w[i];
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  }
  return {};
}

export function wallStory(w) {
  return isFloor2Opts(wallOpts(w)) ? 2 : 1;
}

export function wallZ(w, M) {
  const o = wallOpts(w);
  if (o.z != null && Number.isFinite(+o.z)) return +o.z;
  return wallStory(w) === 2 ? floor2Z(M) : 0;
}

export function itemStory(it, M, rooms) {
  if (!it) return 1;
  if (it.story === 2 || it.level === 1 || it.floorLevel === 2) return 2;
  const z = +(it.z || 0);
  const f2 = floor2Z(M);
  if (z >= f2 - 1.5) return 2;
  // loft items sit around 7–11 ft but are not a second story
  return 1;
}

export function hasFloor2(M) {
  return !!(M && (M.rooms || []).some((r) => roomStory(r) === 2));
}

export function roomsOnStory(rooms, story) {
  if (story == null) return rooms || [];
  return (rooms || []).filter((r) => roomStory(r) === story);
}

export function segsOnStory(list, story) {
  if (story == null) return list || [];
  return (list || []).filter((w) => wallStory(w) === story);
}

export function filterWallsByStory(WS, story) {
  if (!WS) return WS;
  return {
    ext: segsOnStory(WS.ext, story),
    int: segsOnStory(WS.int, story),
    win: segsOnStory(WS.win, story),
    door: segsOnStory(WS.door, story),
    counter: segsOnStory(WS.counter, story),
  };
}

export function tagWall(w, story, z) {
  if (!Array.isArray(w)) return w;
  const out = w.map((v) => (v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : v));
  let opts = null;
  let idx = -1;
  for (let i = out.length - 1; i >= 4; i--) {
    if (out[i] && typeof out[i] === 'object' && !Array.isArray(out[i])) { opts = out[i]; idx = i; break; }
  }
  if (!opts) { opts = {}; out.push(opts); }
  else if (idx >= 0) out[idx] = opts;
  if (story === 2) {
    opts.story = 2;
    opts.level = 1;
    if (z != null) opts.z = z;
  }
  return out;
}

function copySeg(w, story, z) {
  return tagWall(w.slice(), story, z);
}

function heatedMainRooms(M) {
  return (M.rooms || []).filter((r) => {
    if (roomStory(r) !== 1) return false;
    const o = r[7] || {};
    if (o.outside || o.loft || o.noFloor) return false;
    const name = String(r[0] || '');
    if (/garage|porch|patio|deck|drive|carport|terrace|crawl/i.test(name)) return false;
    return true;
  });
}

function uniqueName(base, used) {
  let name = base;
  if (!used.has(name)) { used.add(name); return name; }
  const up = /^upstairs /i.test(base) ? base : ('Upstairs ' + base);
  if (!used.has(up)) { used.add(up); return up; }
  let i = 2;
  while (used.has(`${base} ${i}`)) i++;
  name = `${base} ${i}`;
  used.add(name);
  return name;
}

function overlapsRoom(w, rooms, pad = 0.35) {
  const x0 = Math.min(w[0], w[2]), x1 = Math.max(w[0], w[2]);
  const y0 = Math.min(w[1], w[3]), y1 = Math.max(w[1], w[3]);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return rooms.some((r) => mx >= r[3] - pad && mx <= r[5] + pad && my >= r[4] - pad && my <= r[6] + pad);
}

function hallLike(r) {
  return /hall|foyer|entry|stair|landing|corridor/i.test(String(r[0] || ''));
}

function findStairSpot(rooms) {
  const halls = rooms.filter(hallLike).sort((a, b) => ((b[5] - b[3]) * (b[6] - b[4])) - ((a[5] - a[3]) * (a[6] - a[4])));
  const pick = halls[0] || rooms.slice().sort((a, b) => ((b[5] - b[3]) * (b[6] - b[4])) - ((a[5] - a[3]) * (a[6] - a[4])))[0];
  if (!pick) return null;
  const w = pick[5] - pick[3], d = pick[6] - pick[4];
  // Prefer a 3.5 × ~11 run along the longer axis, inset from walls.
  const alongX = w >= d;
  const run = Math.min(alongX ? w - 2 : d - 2, 11);
  const width = 3.4;
  if (run < 7) return { x: (pick[3] + pick[5]) / 2, y: (pick[4] + pick[6]) / 2, w: Math.min(3.5, w - 1), d: Math.min(8, d - 1), rot: alongX ? 90 : 0, room: pick };
  if (alongX) {
    return { x: pick[3] + 1.2 + run / 2, y: (pick[4] + pick[6]) / 2, w: width, d: run, rot: 90, room: pick };
  }
  return { x: (pick[3] + pick[5]) / 2, y: pick[4] + 1.2 + run / 2, w: width, d: run, rot: 0, room: pick };
}

function openingForStair(spot, z) {
  if (!spot) return null;
  // Hole at the top of the run (back of the stair): ~ width × 4 ft.
  const rot = ((spot.rot || 0) % 180 + 180) % 180;
  const alongX = rot === 90; // item +z (depth) travels in +X when rot=90? In this app rot 0: depth along +Y (south).
  // Stair starts at the front edge and travels toward the back (see stair-items.js).
  const hw = (spot.w || 3.4) / 2, hd = (spot.d || 10) / 2;
  let x0, y0, x1, y1;
  if (rot === 0) {
    x0 = spot.x - hw; x1 = spot.x + hw;
    y0 = spot.y + hd - 4.2; y1 = spot.y + hd + 0.2;
  } else if (rot === 180) {
    x0 = spot.x - hw; x1 = spot.x + hw;
    y0 = spot.y - hd - 0.2; y1 = spot.y - hd + 4.2;
  } else if (rot === 90) {
    // depth along +X
    y0 = spot.y - hw; y1 = spot.y + hw;
    x0 = spot.x + hd - 4.2; x1 = spot.x + hd + 0.2;
  } else {
    y0 = spot.y - hw; y1 = spot.y + hw;
    x0 = spot.x - hd - 0.2; x1 = spot.x - hd + 4.2;
  }
  const open = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  open.z = z;
  return open;
}

/**
 * Add a Floor 2 layer copied from the heated Floor 1 footprint, plus a linking stair.
 * Mutates M.rooms, M.walls, and optionally items (returned). Idempotent if Floor 2 already exists.
 */
export function addSecondFloor(M, items = []) {
  if (!M) return { ok: false, why: 'no model', items };
  if (hasFloor2(M)) return { ok: true, already: true, items, z: floor2Z(M) };
  const z = floor2Z(M);
  const mains = heatedMainRooms(M);
  if (!mains.length) return { ok: false, why: 'no heated rooms to copy', items };
  const used = new Set((M.rooms || []).map((r) => r[0]).filter(Boolean));
  const copied = [];
  for (const r of mains) {
    const o = { ...(r[7] || {}), story: 2, level: 1, z };
    delete o.loft; delete o.noFloor; delete o.loftZ; delete o.deckZ;
    const name = uniqueName(r[0] || 'Room', used);
    copied.push([name, r[1], r[2], r[3], r[4], r[5], r[6], o]);
  }
  M.rooms = (M.rooms || []).concat(copied);

  const WS = M.walls || (M.walls = { ext: [], int: [], win: [], door: [], counter: [] });
  for (const kind of ['ext', 'int', 'win', 'door', 'counter']) {
    // Exterior walls and their windows/doors sit on the room edge plus the wall thickness (up to ~1.2 ft
    // outside the room rectangle). Use the same reach for both so a copied window always gets the wall
    // pieces around it (a smaller reach for walls than windows left Floor 2 frames floating in the air).
    const reach = kind === 'ext' || kind === 'win' ? 1.3 : 0.35;
    const src = (WS[kind] || []).filter((w) => wallStory(w) === 1 && overlapsRoom(w, mains, reach));
    // Don't copy garage-only exterior bits that don't touch a heated room — already filtered by overlapsRoom(mains).
    const extra = src.map((w) => copySeg(w, 2, z));
    WS[kind] = (WS[kind] || []).concat(extra);
  }

  const existingStair = (items || []).some((it) => it && /stair/i.test(it.type) && (it.dir === 'up' || !it.dir) && !it._loftOnly);
  let stair = null;
  if (!existingStair) {
    const spot = findStairSpot(mains);
    if (spot) {
      const open = openingForStair(spot, z);
      stair = {
        type: 'stairStraight',
        x: +spot.x.toFixed(3),
        y: +spot.y.toFixed(3),
        w: +(+spot.w).toFixed(3),
        d: +(+spot.d).toFixed(3),
        rot: spot.rot || 0,
        dir: 'up',
        level: true,
        levelH: +z.toFixed(3),
        variant: 'oak',
        rail: 'black',
        story: 1,
        z: 0,
        linksFloors: true,
      };
      if (open) stair.open = open;
    }
  } else {
    // Reuse an existing up-stair: tag it so it reaches Floor 2.
    for (const it of items) {
      if (it && /stair/i.test(it.type) && it.dir !== 'down') {
        it.level = true;
        it.levelH = z;
        it.linksFloors = true;
        if (!it.open) it.open = openingForStair({ x: it.x, y: it.y, w: it.w, d: it.d, rot: it.rot || 0 }, z);
      }
    }
  }

  M.roofLift = z;
  return { ok: true, items: stair ? items.concat([stair]) : items, stair, z, roomsAdded: copied.length };
}

export function removeSecondFloor(M, items = []) {
  if (!M || !hasFloor2(M)) return { ok: true, already: true, items };
  M.rooms = (M.rooms || []).filter((r) => roomStory(r) !== 2);
  const WS = M.walls;
  if (WS) {
    for (const kind of ['ext', 'int', 'win', 'door', 'counter']) {
      WS[kind] = (WS[kind] || []).filter((w) => wallStory(w) !== 2);
    }
  }
  const kept = (items || []).filter((it) => !it.linksFloors && itemStory(it, M) !== 2);
  delete M.roofLift;
  return { ok: true, items: kept };
}

export function sameStoryWalls(wall, door) {
  return wallStory(wall) === wallStory(door);
}

/** Pick the room under (x,y) on the given story (1 or 2). Falls back to closest z. */
export function roomAtStory(rooms, x, y, story, M) {
  const hits = (rooms || []).filter((r) => x >= r[3] && x <= r[5] && y >= r[4] && y <= r[6]);
  if (!hits.length) return null;
  if (story == null) {
    // Prefer floor 1 so existing one-story + stacked floor 2 still resolves the main floor first.
    const main = hits.find((r) => roomStory(r) === 1 && !(r[7] || {}).outside);
    return main || hits.find((r) => !(r[7] || {}).outside) || hits[0];
  }
  const want = story === 2 ? 2 : 1;
  const match = hits.find((r) => roomStory(r) === want && !(r[7] || {}).outside) || hits.find((r) => roomStory(r) === want);
  return match || null;
}

export function storyFromZ(z, M) {
  const f2 = floor2Z(M);
  return (z != null && z >= f2 - 2) ? 2 : 1;
}

export const GHOST_OPACITY = 0.22;

// ---------------------------------------------------------------------------
// Phantom Floor 2 repair.
// Before this fix the viewer's "Add Floor 2" button ran with one tap (no confirm)
// and the result was saved to the device (and to saved projects). One-story homes
// then loaded with a full copy of the first floor stacked on top. A Floor 2 that the
// user really wants is flagged with layout.floor2User = true (set only after a
// confirmed add). Anything else that is still an untouched copy of Floor 1 is removed.
// ---------------------------------------------------------------------------
const NEAR = (a, b, t = 0.06) => Math.abs((+a) - (+b)) <= t;

function baseName(name) {
  return String(name || '').replace(/^upstairs\s+/i, '').replace(/\s+\d+$/, '').trim().toLowerCase();
}

/** True when every Floor 2 room is an unedited copy of a Floor 1 room (same rectangle, same base name). */
export function floor2IsUntouchedCopy(rooms) {
  const list = rooms || [];
  const f2 = list.filter((r) => roomStory(r) === 2);
  if (!f2.length) return true;
  const f1 = list.filter((r) => roomStory(r) !== 2);
  return f2.every((r) => f1.some((o) => NEAR(o[3], r[3]) && NEAR(o[4], r[4]) && NEAR(o[5], r[5]) && NEAR(o[6], r[6])
    && (baseName(o[0]) === baseName(r[0]) || String(r[0] || '').toLowerCase() === String(o[0] || '').toLowerCase()
      || (!String(o[0] || '').trim() && /^(upstairs\s+)?room(\s+\d+)?$/i.test(String(r[0] || '').trim())))));
}

function itemIsFloor2(it) {
  return !!(it && (it.story === 2 || it.story === '2' || it.level === 'floor2' || it.floorLevel === 2));
}

function isAutoFloorStair(it) {
  return !!(it && it.linksFloors && it.type === 'stairStraight' && it.dir === 'up' && (it.story === 1 || it.story == null)
    && it.variant === 'oak' && it.rail === 'black');
}

/**
 * Heal a saved layout. Returns { layout, healed, kept, reason }.
 * - source: the built-in / uploaded model the layout belongs to. A model that ships with its own
 *   Floor 2 is left alone.
 */
export function healPhantomFloor2(layout, source) {
  if (!layout || typeof layout !== 'object') return { layout, healed: false };
  if (source && hasFloor2(source)) return { layout, healed: false, native: true };
  const rooms = Array.isArray(layout.rooms) ? layout.rooms : null;
  const walls = layout.walls && typeof layout.walls === 'object' ? layout.walls : null;
  const items = Array.isArray(layout.items) ? layout.items : null;
  const f2Rooms = rooms ? rooms.filter((r) => roomStory(r) === 2) : [];
  const kinds = ['ext', 'int', 'win', 'door', 'counter'];
  const f2Walls = walls ? kinds.reduce((n, k) => n + (walls[k] || []).filter((w) => wallStory(w) === 2).length, 0) : 0;
  const f2Items = items ? items.filter((it) => itemIsFloor2(it) || it.linksFloors).length : 0;
  if (!f2Rooms.length && !f2Walls && !f2Items) {
    if (layout.floor2User) { const out = { ...layout }; delete out.floor2User; return { layout: out, healed: false }; }
    return { layout, healed: false };
  }
  if (f2Rooms.length && layout.floor2User) return { layout, healed: false, kept: true, reason: 'user-added' };
  if (f2Rooms.length && !floor2IsUntouchedCopy(rooms)) {
    // The user edited Floor 2 rooms: that is a real second floor, keep it and mark it.
    return { layout: { ...layout, floor2User: true }, healed: false, kept: true, reason: 'edited' };
  }
  const out = { ...layout };
  delete out.floor2User;
  if (rooms) out.rooms = rooms.filter((r) => roomStory(r) !== 2);
  if (walls) {
    out.walls = { ...walls };
    for (const k of kinds) if (Array.isArray(walls[k])) out.walls[k] = walls[k].filter((w) => wallStory(w) !== 2);
  }
  if (items) {
    out.items = [];
    for (const it of items) {
      if (itemIsFloor2(it) || isAutoFloorStair(it)) continue;
      if (it && it.linksFloors) {
        const c = { ...it };
        delete c.linksFloors;
        c._healStair = true; // engine swaps in the model's own stair settings
        out.items.push(c);
        continue;
      }
      out.items.push(it);
    }
  }
  return { layout: out, healed: true, reason: f2Rooms.length ? 'phantom-copy' : 'orphan-floor2-parts' };
}
