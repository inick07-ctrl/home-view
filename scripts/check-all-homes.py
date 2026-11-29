#!/usr/bin/env python3
"""Regression check over EVERY catalog home (run at Standard quality, phone viewport).

For each home it verifies:
  1. one-story homes have no Floor 2 anywhere: no story-2 rooms, walls, windows, doors or meshes,
     no Floor 2 level in the picker, and heated sf is the plain first-floor number;
  2. the default 3D view shows the furnished interior from above (roof and ceiling slabs off, no lid over
     the rooms), and one tap on Roof shows the exterior: roof built, showing, covering the house and porches;
  3. every window sits on a wall (a host wall on the same line) at first-floor height, with its head
     no higher than the wall that holds it;
  4. walls are opaque in the normal view (no ghost / x-ray materials left on);
  5. the Top-down view works: roof and ceilings off, looking straight down into the rooms shows the
     floor or furniture (not a white ceiling lid), and the Top-down button is reachable on a phone;
  6. a saved plan with a legacy phantom Floor 2 (an untouched copy added by one tap) heals on reload,
     including the sf;
  7. no kitchen island / counter sits on a porch, and covered porches have posts.
Plus, on a couple of homes, a real user-confirmed Floor 2 survives a reload and renders solid.

Usage:
  python3 scripts/check-all-homes.py [--url http://127.0.0.1:3000] [--only smith-01,smith-05]
"""
from __future__ import annotations

import argparse
import json
import sys

MODELS = [
    "smith-01", "smith-02", "smith-03", "smith-04", "smith-05", "smith-06",
    "smith-07", "smith-08", "smith-09", "smith-10", "smith-11", "smith-12",
    "smith-13", "smith-14", "tiny-01", "tiny-02", "tiny-03", "tiny-04",
    "aframe-01", "aframe-02", "aframe-03", "single-wide-01", "double-wide-01",
]
REAL_TWO_FLOOR = ["smith-01", "smith-13"]

CHROME_ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--disk-cache-size=0",
]
WAIT_APP = "() => !!(window.app && window.app.getRooms && window.app.getRooms().length && window.app.dbg)"

PROBE = r"""
async (opts) => {
  const THREE = await import('three');
  const a = window.app, d = a.dbg(), M = d.M;
  const out = { fails: [], warns: [] };
  const fail = (m) => out.fails.push(m), warn = (m) => out.warns.push(m);
  const H = M.wallH || 9;
  const optsOf = (w) => { for (let i = w.length - 1; i >= 4; i--) { const v = w[i]; if (v && typeof v === 'object' && !Array.isArray(v)) return v; } return {}; };
  const isF2 = (o) => !!o && !o.loft && !o.noFloor && (o.story === 2 || o.story === '2' || o.level === 1 || o.level === 'floor2' || o.floorLevel === 2);
  const rooms = a.getRooms(), WS = a.getWalls();
  const f2Rooms = rooms.filter((r) => isF2(r[7]));
  const two = a.hasFloor2();
  out.two = two;
  out.heated = Math.round(a.getAreas().heated);
  out.levels = (a.listLevels() || []).map((l) => l.id);
  if (opts.expectTwo) {
    if (!two || !f2Rooms.length) fail('expected a real Floor 2 but none loaded');
  } else {
    if (two || f2Rooms.length) fail(`phantom Floor 2: ${f2Rooms.length} story-2 rooms`);
    for (const k of ['ext', 'int', 'win', 'door', 'counter']) {
      const n = (WS[k] || []).filter((w) => isF2(optsOf(w))).length;
      if (n) fail(`${n} story-2 ${k} segments on a one-story home`);
    }
    if (out.levels.includes('floor2')) fail('Floor 2 offered in the level picker');
    let f2Mesh = 0;
    d.root.traverse((o) => { if (o.isMesh && o.visible && o.userData && o.userData.story === 2) f2Mesh++; });
    if (f2Mesh) fail(`${f2Mesh} visible Floor 2 meshes on a one-story home`);
    if (opts.baseHeated != null && Math.abs(out.heated - opts.baseHeated) > 2) fail(`heated sf ${out.heated} != plain first floor ${opts.baseHeated}`);
  }
  // 2. roof
  let roofMeshes = 0;
  if (d.roof) d.roof.traverse((o) => { if (o.isMesh) roofMeshes++; });
  out.roofMeshes = roofMeshes;
  if (!roofMeshes) fail('no roof geometry');
  else if (!d.roof.visible) fail('roof not showing after turning on the Roof (exterior) toggle');
  const sc = a.scene; sc.updateMatrixWorld(true);
  const visibleChain = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  const inRoof = (o) => { while (o) { if (o === d.roof) return true; o = o.parent; } return false; };
  const downHits = (x, y) => {
    const [wx, wz] = a.planToWorld(x, y);
    const rc = new THREE.Raycaster(new THREE.Vector3(wx, 300, wz), new THREE.Vector3(0, -1, 0));
    return rc.intersectObject(sc, true).filter((h) => visibleChain(h.object) && h.object.name !== 'ps-sky' && !(h.object.userData && h.object.userData.winGlass)
      && !(h.object.material && h.object.material.opacity === 0));
  };
  const heatedRooms = rooms.filter((r) => !isF2(r[7]) && !(r[7] || {}).outside && !/garage|porch|patio|deck|carport|terrace|loft/i.test(r[0] || '') && !(r[7] || {}).loft)
    .sort((p, q) => (q[5] - q[3]) * (q[6] - q[4]) - (p[5] - p[3]) * (p[6] - p[4]));
  const big = heatedRooms[0] || rooms[0];
  const cx = (big[3] + big[5]) / 2, cy = (big[4] + big[6]) / 2;
  {
    const hits = downHits(cx, cy);
    if (roofMeshes && d.roof.visible && !(hits[0] && inRoof(hits[0].object))) fail(`roof does not cover the middle of '${big[0]}'`);
  }
  // 3. windows on walls, at first-floor height
  const segs = [...(WS.ext || []), ...(WS.int || [])];
  let badWin = 0, highWin = 0;
  const winInfo = [];
  for (const w of (WS.win || [])) {
    const o = optsOf(w);
    const z0 = (o.z != null && isFinite(+o.z)) ? +o.z : (isF2(o) ? 99 : 0);
    const x0 = Math.min(w[0], w[2]), x1 = Math.max(w[0], w[2]), y0 = Math.min(w[1], w[3]), y1 = Math.max(w[1], w[3]);
    const horiz = (x1 - x0) >= (y1 - y0);
    const sliver = Math.max(x1 - x0, y1 - y0) < 0.8; // tiny corner pieces from plan extraction: either axis
    const head = (typeof w[5] === 'number' ? w[5] : 7) + (opts.expectTwo ? z0 : 0);
    if (!opts.expectTwo && z0 > 0.5) { badWin++; winInfo.push(['floating', w.slice(0, 4)]); continue; }
    const host = segs.filter((s) => {
      const so = optsOf(s);
      const sz = (so.z != null && isFinite(+so.z)) ? +so.z : (isF2(so) ? (a.floor2Z ? a.floor2Z() : H + 0.75) : 0);
      if (Math.abs(sz - z0) > 0.5) return false;
      const sx0 = Math.min(s[0], s[2]), sx1 = Math.max(s[0], s[2]), sy0 = Math.min(s[1], s[3]), sy1 = Math.max(s[1], s[3]);
      const onH = Math.abs((sy0 + sy1) / 2 - (y0 + y1) / 2) < 1.0 && sx1 >= x0 - 1.2 && sx0 <= x1 + 1.2;
      const onV = Math.abs((sx0 + sx1) / 2 - (x0 + x1) / 2) < 1.0 && sy1 >= y0 - 1.2 && sy0 <= y1 + 1.2;
      return sliver ? (onH || onV) : (horiz ? onH : onV);
    });
    if (!host.length) { badWin++; winInfo.push(['no wall', w.slice(0, 4)]); continue; }
    const hostH = Math.max(...host.map((s) => (typeof s[4] === 'number' && isFinite(s[4]) ? s[4] : H)));
    const relHead = typeof w[5] === 'number' ? w[5] : 7;
    if (relHead > Math.max(hostH, H) + 0.15 && !o.gable && !o.clerestory) { highWin++; winInfo.push(['above wall', w.slice(0, 6), hostH]); }
  }
  if (badWin) fail(`${badWin} window(s) not on a first-floor wall: ${JSON.stringify(winInfo.slice(0, 3))}`);
  if (highWin) warn(`${highWin} window head(s) above the hosting wall (gable glass?): ${JSON.stringify(winInfo.filter((x) => x[0] === 'above wall').slice(0, 2))}`);
  out.windows = (WS.win || []).length;
  // 4. opaque walls
  let ghost = 0, see = 0, wallMeshes = 0;
  for (const g of [d.wallsFull]) if (g) g.traverse((o) => {
    if (!o.isMesh || !visibleChain(o) || (o.userData && o.userData.winGlass)) return;
    wallMeshes++;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (o.userData && o.userData._matGhost && o.material === o.userData._matGhost) ghost++;
    else if (ms.some((m) => m && m.transparent && m.opacity < 0.95 && !/glass/i.test(m.name || ''))) see++;
  });
  out.wallMeshes = wallMeshes;
  if (!wallMeshes) fail('no visible walls');
  if (ghost) fail(`${ghost} wall meshes still ghosted in the normal view`);
  if (see) fail(`${see} wall meshes translucent in the normal view`);
  // 7. porch: no island/counter on porches; covered porches get posts
  const porchRooms = rooms.filter((r) => /porch|patio|deck|terrace|veranda/i.test(r[0] || '') || r[2] === 'porch');
  for (const it of a.getItems()) {
    if (!/^(island|counter)$/.test(it.type)) continue;
    const r = porchRooms.find((p) => it.x >= p[3] && it.x <= p[5] && it.y >= p[4] && it.y <= p[6]);
    // overlapping plan rectangles: an indoor room at the same spot wins (e.g. a bath drawn over a porch strip)
    const indoor = rooms.find((q) => !porchRooms.includes(q) && !(q[7] || {}).outside && it.x >= q[3] && it.x <= q[5] && it.y >= q[4] && it.y <= q[6]);
    if (r && !indoor) fail(`${it.type} sitting on '${r[0]}' at (${it.x.toFixed(1)}, ${it.y.toFixed(1)})`);
  }
  out.porches = porchRooms.length;
  // covered porches carry posts (columns): look for ~7-9 ft tall slim boxes standing inside each one
  const covered = rooms.filter((r) => /porch|cover/i.test(r[0] || '') && !/uncovered|screen/i.test(r[0] || '') && !(r[7] || {}).noPosts && (r[5] - r[3]) >= 6 && (r[6] - r[4]) >= 4);
  if (covered.length) {
    const posts = [];
    const bb = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
    d.root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !visibleChain(o)) return;
      bb.setFromObject(o); bb.getSize(sz); bb.getCenter(c);
      if (sz.y >= 6.5 && sz.x <= 1.3 && sz.z <= 1.3 && sz.x >= 0.2 && sz.z >= 0.2 && bb.min.y < 1) posts.push([c.x, c.z]);
    });
    let bare = [], uncovered = [];
    for (const r of covered) {
      const [ax, az] = a.planToWorld(r[3], r[4]), [bx, bz] = a.planToWorld(r[5], r[6]);
      const n = posts.filter(([x, z]) => x >= ax - 0.8 && x <= bx + 0.8 && z >= az - 0.8 && z <= bz + 0.8).length;
      if (n < 2) bare.push(`${r[0]}(${n})`);
      if (d.roof && d.roof.visible && !(r[7] || {}).open) {
        const hits = downHits((r[3] + r[5]) / 2, (r[4] + r[6]) / 2);
        const covers = hits.length && hits[0].point.y > 6 && (inRoof(hits[0].object) || hits[0].point.y > (M.wallH || 9) - 2);
        if (!covers) uncovered.push(r[0]);
      }
    }
    if (uncovered.length) fail(`covered porch has no roof over it: ${uncovered.join(', ')}`);
    out.porchPosts = covered.length - bare.length;
    if (bare.length) fail(`covered porch without posts: ${bare.join(', ')}`);
  }
  return out;
}
"""

GARAGE = r"""
() => {
  // Every garage must show its overhead doors from outside: each opening that leads from outdoors into a
  // garage room (>= 5.9 ft wide, >= 6.8 ft tall, door not removed) needs a built, visible sectional door.
  const d = window.app.dbg(), M = d.M, fails = [];
  const GRX = /garage|\bbay\b|\bshop\b/i;
  const garages = (M.rooms || []).filter((r) => GRX.test(r[0] || '') && !/carport/i.test(r[0] || ''));
  const inside = (x, y) => M.rooms.some((r) => !(r[7] && r[7].outside) && x > r[3] && x < r[5] && y > r[4] && y < r[6]);
  const inG = (x, y) => garages.some((r) => x > r[3] && x < r[5] && y > r[4] && y < r[6]);
  const expected = [];
  let removed = 0;
  for (const r of (M.walls.door || [])) {
    const horiz = (r[2] - r[0]) >= (r[3] - r[1]);
    const w = horiz ? r[2] - r[0] : r[3] - r[1], t = horiz ? r[3] - r[1] : r[2] - r[0], top = r[4] == null ? 7 : r[4];
    const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, dd = t / 2 + 1.2;
    const A = horiz ? [cx, cy - dd] : [cx - dd, cy], B = horiz ? [cx, cy + dd] : [cx + dd, cy];
    const toGarage = (inG(...A) && !inside(...B)) || (inG(...B) && !inside(...A));
    const opt = (r[7] && typeof r[7] === 'object') ? r[7] : {};
    if (!(toGarage || opt.garage) || w < 5.9 || top < 6.8 || top > 14.5) continue;
    if (opt.noLeaf) { removed++; continue; }
    expected.push([cx, cy, +w.toFixed(1)]);
  }
  const built = window.app.getGarageDoors();
  let visible = 0, total = 0;
  d.root.traverse((o) => { if (o.userData && o.userData.garageDoor) { total++; let v = true, q = o; while (q) { if (!q.visible) v = false; q = q.parent; } if (v) visible++; } });
  if (garages.length && !expected.length && !removed) fails.push('garage has no overhead door openings at all (' + garages.map((g) => g[0]).join(', ') + ')');
  for (const [cx, cy, w] of expected) {
    if (!built.some((g) => Math.abs(g.cx - cx) < 0.8 && Math.abs(g.cy - cy) < 0.8)) fails.push('missing overhead garage door at (' + cx.toFixed(1) + ', ' + cy.toFixed(1) + ') ' + w + ' ft wide');
  }
  if (visible < total) fails.push((total - visible) + ' garage door(s) hidden in the exterior view');
  // room names must not float on top of the roof in the exterior view
  let labs = 0;
  d.root.traverse((o) => { if (o.isCSS2DObject && o.visible && o.element && /label/.test(o.element.className || '')) { let v = true, q = o; while (q) { if (!q.visible) v = false; q = q.parent; } if (v) labs++; } });
  if (labs) fails.push(labs + ' room labels drawn over the roof in the exterior view');
  return { fails, garages: garages.length, expected: expected.length, built: built.length, visible };
}
"""

TOP = r"""
async () => {
  const THREE = await import('three');
  const a = window.app, d = a.dbg();
  const out = { fails: [] };
  const btn = document.getElementById('bTop');
  if (!btn) out.fails.push('no Top-down button');
  else {
    const r = btn.getBoundingClientRect();
    if (r.width < 20 || r.height < 20 || r.bottom > innerHeight || r.right > innerWidth + 1) out.fails.push('Top-down button not reachable on screen');
  }
  return out;
}
"""

TOP_AFTER = r"""
async (args) => {
  const story = args.story, viewName = args.view || 'Top-down';
  const THREE = await import('three');
  const a = window.app, d = a.dbg(), M = d.M;
  const out = { fails: [] };
  const fail = (m) => out.fails.push(m);
  if (d.roof && d.roof.visible) fail(`roof showing in the ${viewName} view`);
  if (d.ceilings && d.ceilings.visible) fail(`ceiling slabs covering the ${viewName} view`);
  const cam = a.camera;
  const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  if (args.cam !== false && dir.y > -0.95) fail(`Top-down camera is not looking down (dir.y=${dir.y.toFixed(2)})`);
  const H = (M.wallH || 9) + (story === 2 ? (a.floor2Z ? a.floor2Z() : 9.75) : 0);
  const sc = a.scene; sc.updateMatrixWorld(true);
  const visibleChain = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  const rooms = a.getRooms().filter((r) => !(r[7] || {}).outside && !(r[7] || {}).loft && !(r[7] || {}).noFloor && !/loft|garage/i.test(r[0] || ''))
    .filter((r) => (story === 2) === !!(r[7] && (r[7].story === 2 || r[7].level === 1)))
    .sort((p, q) => (q[5] - q[3]) * (q[6] - q[4]) - (p[5] - p[3]) * (p[6] - p[4])).slice(0, 4);
  // rooms tucked under a sleeping loft / loft deck are covered by real floor, not a lid: test the open part only
  const lofts = a.getRooms().filter((r) => (r[7] || {}).loft || (r[7] || {}).noFloor || /loft/i.test(r[0] || ''));
  const underLoft = (x, y) => lofts.some((l) => x >= l[3] - 0.3 && x <= l[5] + 0.3 && y >= l[4] - 0.3 && y <= l[6] + 0.3);
  let lid = 0, seen = 0;
  const lidRooms = [];
  for (const r of rooms) {
    if (underLoft((r[3] + r[5]) / 2, (r[4] + r[6]) / 2)) continue;
    // 3x3 samples: a lid covers the room; a beam or a tall cabinet only blocks one sample
    let blocked = 0, got = 0, topY = 0;
    for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.25, 0.5, 0.75]) {
      const px = r[3] + (r[5] - r[3]) * fx, py = r[4] + (r[6] - r[4]) * fy;
      if (underLoft(px, py)) continue;
      const [wx, wz] = a.planToWorld(px, py);
      const rc = new THREE.Raycaster(new THREE.Vector3(wx, 300, wz), new THREE.Vector3(0, -1, 0));
      const hits = rc.intersectObject(sc, true).filter((h) => visibleChain(h.object) && h.object.name !== 'ps-sky' && !(h.object.material && h.object.material.opacity === 0)
        && !(h.object.userData && h.object.userData.winGlass) && !(h.object.material && h.object.material.depthTest === false));
      if (!hits.length) continue;
      got++;
      let p = hits[0].object, inItems = false;
      while (p) { if (p === d.itemsGroup) { inItems = true; break; } p = p.parent; }
      if (hits[0].point.y > H - 1.2 && !inItems) { blocked++; topY = Math.max(topY, hits[0].point.y); }
    }
    if (!got) continue;
    seen++;
    if (blocked >= Math.max(5, Math.ceil(got * 0.6))) { lid++; lidRooms.push(`${r[0]}@${topY.toFixed(1)} (${blocked}/${got})`); }
  }
  if (!seen) fail(`${viewName}: ray found nothing inside the house`);
  if (lid) fail(`${viewName} view blocked by a lid over ${lid} room(s): ${lidRooms.join(', ')}`);
  return out;
}
"""


def wait_top(pg):
    # the camera glides into place; give slow (software GL) frames time to finish the move
    try:
        pg.wait_for_function("() => { const v = window.app.camera.getWorldDirection(new window.app.camera.position.constructor()); return v.y < -0.97; }", timeout=12000)
    except Exception:  # noqa: BLE001
        pass
    pg.wait_for_timeout(400)


def new_page(browser, w=390, h=844, mobile=True):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page()
    pg.add_init_script("try { localStorage.setItem('peakstead-render-quality', 'standard'); } catch (e) {}")
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    return ctx, pg, errs


def load(pg, url, ex):
    pg.goto(f"{url}/viewer?ex={ex}&nowelcome=1", wait_until="domcontentloaded", timeout=120000)
    pg.wait_for_function(WAIT_APP, timeout=120000)
    pg.wait_for_timeout(600)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:3000")
    ap.add_argument("--only", default="")
    ap.add_argument("--skip-two", action="store_true")
    args = ap.parse_args()
    url = args.url.rstrip("/")
    models = [m for m in (args.only.split(",") if args.only else MODELS) if m]
    from playwright.sync_api import sync_playwright

    fails = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=CHROME_ARGS)
        for ex in models:
            home_fails = []
            ctx, pg, errs = new_page(b)
            try:
                load(pg, url, ex)
                # default 3D view = furnished interior from above: roof and ceiling slabs off
                t = pg.evaluate(TOP_AFTER, {"story": 1, "view": "default 3D", "cam": False})
                home_fails += t["fails"]
                # exterior: one tap on Roof shows the finished house
                pg.click("#bRoof")
                pg.wait_for_timeout(300)
                r = pg.evaluate(PROBE, {"expectTwo": False, "baseHeated": None})
                base = r["heated"]
                home_fails += r["fails"]
                gd = pg.evaluate(GARAGE)
                home_fails += gd["fails"]
                pg.click("#bRoof")
                pg.wait_for_timeout(200)
                t0 = pg.evaluate(TOP)
                home_fails += t0["fails"]
                pg.click("#bTop")
                wait_top(pg)
                t = pg.evaluate(TOP_AFTER, {"story": 1})
                home_fails += t["fails"]
                # back to the 3D overview: still the open interior view
                pg.click("#bOrbit")
                pg.wait_for_timeout(300)
                t = pg.evaluate(TOP_AFTER, {"story": 1, "view": "3D overview (after Top-down)", "cam": False})
                home_fails += t["fails"]
                # 6. legacy phantom Floor 2: add with the API, strip the confirm flag, save, reload -> healed
                lay = pg.evaluate("""(ex) => {
                  const res = window.app.addFloor2();
                  if (!res || !res.ok) return { skip: (res && res.why) || 'add failed' };
                  const L = JSON.parse(JSON.stringify(window.app.getLayout ? window.app.getLayout() : null));
                  if (!L) return { skip: 'no layout' };
                  delete L.floor2User;
                  localStorage.setItem('peakstead-plan-v1:example:' + ex, JSON.stringify(L));
                  return { ok: true, heatedWith: Math.round(window.app.getAreas().heated), f2: (L.rooms || []).filter((r) => r[7] && r[7].story === 2).length };
                }""", ex)
                if lay.get("ok"):
                    load(pg, url, ex)
                    pg.click("#bRoof"); pg.wait_for_timeout(300)
                    h = pg.evaluate(PROBE, {"expectTwo": False, "baseHeated": base})
                    if h["fails"]:
                        home_fails += ["after phantom heal: " + f for f in h["fails"]]
                    stored = pg.evaluate("(ex) => { const L = JSON.parse(localStorage.getItem('peakstead-plan-v1:example:' + ex) || 'null'); return L ? (L.rooms || []).filter((r) => r[7] && r[7].story === 2).length : -1; }", ex)
                    if stored > 0:
                        home_fails.append(f"phantom Floor 2 still in saved plan after reload ({stored} rooms)")
                    heal_note = f"phantom {lay['f2']} rooms/{lay['heatedWith']} sf -> healed {h['heated']} sf"
                else:
                    heal_note = f"phantom test skipped ({lay.get('skip')})"
                fatal = [e for e in errs if "ResizeObserver" not in e]
                if fatal:
                    home_fails.append(f"page errors: {fatal[:2]}")
                warns = r.get("warns") or []
                status = "OK  " if not home_fails else "FAIL"
                print(f"{status}  {ex:15s} roof:{r['roofMeshes']:>3} meshes  windows:{r['windows']:>3}  walls:{r['wallMeshes']:>4}  sf:{base}  porches:{r['porches']}  garage doors:{gd['built']}/{gd['expected']}  {heal_note}", flush=True)
                for f in home_fails:
                    print(f"      - {f}", flush=True)
                for w in warns:
                    print(f"      ~ warn: {w}", flush=True)
            except Exception as e:  # noqa: BLE001
                home_fails.append(f"exception: {e}")
                print(f"FAIL  {ex}: {e}", flush=True)
            finally:
                ctx.close()
            fails += 1 if home_fails else 0

        if not args.skip_two:
            for ex in [m for m in REAL_TWO_FLOOR if not args.only or m in models]:
                ctx, pg, errs = new_page(b)
                tf = []
                try:
                    pg.on("dialog", lambda dlg: dlg.accept())
                    load(pg, url, ex)
                    pg.evaluate("() => { const h = document.getElementById('hud'); if (h) h.scrollTop = h.scrollHeight; }")
                    pg.click("button[data-add-floor2]")
                    pg.wait_for_timeout(1500)
                    if not pg.evaluate("() => window.app.hasFloor2()"):
                        tf.append("Add Floor 2 (confirmed) did not add a floor")
                    load(pg, url, ex)
                    pg.evaluate("() => window.app.setLevel('whole')")
                    pg.wait_for_timeout(400)
                    t = pg.evaluate(TOP_AFTER, {"story": 2, "view": "default 3D (whole home)", "cam": False}); tf += t["fails"]
                    pg.click("#bRoof"); pg.wait_for_timeout(300)
                    r = pg.evaluate(PROBE, {"expectTwo": True})
                    pg.click("#bRoof"); pg.wait_for_timeout(200)
                    tf += r["fails"]
                    pg.click("#bTop"); wait_top(pg)
                    t = pg.evaluate(TOP_AFTER, {"story": 2}); tf += ["whole home top: " + f for f in t["fails"]]
                    pg.evaluate("() => window.app.setLevel('floor1')"); wait_top(pg)
                    t = pg.evaluate(TOP_AFTER, {"story": 1}); tf += ["Floor 1 top: " + f for f in t["fails"]]
                    fatal = [e for e in errs if "ResizeObserver" not in e]
                    if fatal: tf.append(f"page errors: {fatal[:2]}")
                    print(f"{'OK  ' if not tf else 'FAIL'}  {ex:15s} real Floor 2 kept after reload (sf {r['heated']}, levels {r['levels']})", flush=True)
                    for f in tf: print(f"      - {f}", flush=True)
                except Exception as e:  # noqa: BLE001
                    tf.append(str(e)); print(f"FAIL  {ex} real Floor 2: {e}", flush=True)
                finally:
                    ctx.close()
                fails += 1 if tf else 0
        b.close()

    if fails:
        print(f"FAILED  {fails} home check(s)")
        return 1
    print(f"PASS  all-homes checks ({len(models)} homes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
