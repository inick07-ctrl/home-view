#!/usr/bin/env python3
"""Add a Floor 2 layer to a catalog home, confirm the stacked view, stair,
flooring picker, and walkthrough still work, and that furniture validation
passes. Run at Standard quality.

Usage:
  python3 scripts/check-two-floor.py [--url http://127.0.0.1:3000]
"""
from __future__ import annotations

import argparse
import json
import sys

CHROME_ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--disk-cache-size=0",
]
WAIT_APP = "() => !!(window.app && window.app.getRooms && window.app.getRooms().length && window.app.addFloor2)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:3000")
    args = ap.parse_args()
    url = args.url.rstrip("/")
    from playwright.sync_api import sync_playwright

    fails = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=CHROME_ARGS)
        pg = b.new_page(viewport={"width": 1400, "height": 900})
        pg.add_init_script("try { localStorage.setItem('peakstead-render-quality', 'standard'); } catch (e) {}")
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"{url}/viewer?ex=smith-13&nowelcome=1", wait_until="domcontentloaded", timeout=120000)
        pg.wait_for_function(WAIT_APP, timeout=120000)
        pg.wait_for_timeout(400)
        if window_errors_fatal(errs):
            print("FAIL  page errors before add:", errs[:3])
            return 1

        before = pg.evaluate("""() => {
          const rooms = window.app.getRooms() || [];
          const f2 = rooms.filter((r) => r[7] && (r[7].story === 2 || r[7].level === 1)).length;
          const v = window.app.validateFurniture() || {};
          return { rooms: rooms.length, floor2: f2, has: !!(window.app.hasFloor2 && window.app.hasFloor2()), ok: !!v.ok, n: (v.violations || []).length };
        }""")
        if before.get("has") or before.get("floor2"):
            print("FAIL  example already had Floor 2:", before)
            fails += 1
        elif not before.get("ok"):
            print("FAIL  base home invalid before add:", before)
            fails += 1
        else:
            print("OK    one-floor baseline", before)

        added = pg.evaluate("""() => {
          const res = window.app.addFloor2();
          const rooms = window.app.getRooms() || [];
          const f2 = rooms.filter((r) => r[7] && (r[7].story === 2 || r[7].level === 1));
          const items = (window.app.getItems && window.app.getItems()) || [];
          const stair = items.find((it) => it && it.linksFloors) || items.find((it) => /stair/i.test(it.type || '') && it.dir === 'up');
          const levels = (window.app.listLevels && window.app.listLevels()) || [];
          const v = window.app.validateFurniture() || {};
          return {
            res, floor2: f2.length, floor2Names: f2.map((r) => r[0]).slice(0, 8),
            z: window.app.floor2Z && window.app.floor2Z(),
            stair: stair ? { type: stair.type, dir: stair.dir, levelH: stair.levelH, open: !!stair.open } : null,
            levels: levels.map((l) => l.id),
            level: window.app.getLevel && window.app.getLevel(),
            ok: !!v.ok, n: (v.violations || []).length,
            violations: (v.violations || []).slice(0, 8),
          };
        }""")
        print("ADD  ", json.dumps(added, default=str)[:800])
        if not added.get("res", {}).get("ok") or added.get("floor2", 0) < 2:
            print("FAIL  addFloor2 did not create Floor 2 rooms")
            fails += 1
        if not added.get("stair"):
            print("FAIL  no linking stair")
            fails += 1
        if added.get("levels") != ["floor1", "floor2", "whole"]:
            print("FAIL  unexpected levels", added.get("levels"))
            fails += 1
        if not added.get("ok"):
            print("FAIL  furniture validation after Floor 2:", added.get("violations"))
            fails += 1
        else:
            print("OK    furniture still valid with Floor 2")

        views = pg.evaluate("""() => {
          const out = {};
          for (const id of ['floor1', 'floor2', 'whole']) {
            window.app.setLevel(id);
            out[id] = window.app.getLevel();
          }
          return out;
        }""")
        if views != {"floor1": "floor1", "floor2": "floor2", "whole": "whole"}:
            print("FAIL  view switcher", views)
            fails += 1
        else:
            print("OK    Floor 1 / Floor 2 / Whole home switcher")

        floors = pg.evaluate("""() => {
          const ids = ['walnut', 'porcelain-tile', 'lvp', 'carpet', 'white-oak-honey', 'hickory', 'polished-concrete', 'bamboo'];
          const rooms = (window.app.getRooms() || []).filter((r) => r[0] && !(r[7] || {}).outside);
          const name = (rooms[0] && rooms[0][0]) || 'Great Room';
          window.app.setFinishes({ floorDefault: 'white-oak-natural', roomFloors: { [name]: 'walnut' }, floorRots: { [name]: 90 } });
          const got = window.app.getFlooring();
          // apply a few types so materials are built
          for (const id of ids) window.app.setFinishes({ floorDefault: id });
          window.app.setFinishes({ floorDefault: 'white-oak-natural', roomFloors: { [name]: 'walnut' } });
          return { got, ids: ids.length, room: name };
        }""")
        print("FLOORS", floors)
        if not (floors.get("got") or {}).get("default"):
            print("FAIL  flooring picker did not persist")
            fails += 1
        else:
            print("OK    flooring picker")

        walk = pg.evaluate("""() => {
          window.app.setLevel('floor1');
          window.app.setMode && window.app.setMode('walk', true);
          const y1 = window.app.camera.position.y;
          window.app.setLevel('floor2');
          const y2 = window.app.camera.position.y;
          const z2 = window.app.floor2Z();
          if (window.app.setWalkStick) window.app.setWalkStick(0, -1);
          return { y1, y2, z2, pos: window.app.getWalkPos() };
        }""")
        print("WALK ", walk)
        y1, y2, z2 = walk.get("y1") or 0, walk.get("y2") or 0, walk.get("z2") or 9.75
        if y1 < 4.8 or y1 > 6.0:
            print("FAIL  floor 1 walk eye height unexpected:", y1)
            fails += 1
        elif abs(y2 - (z2 + 5.333)) > 0.4:
            print("FAIL  floor 2 walk eye height unexpected:", y2, "expected", z2 + 5.333)
            fails += 1
        else:
            print("OK    walk eye height floor1", round(y1, 3), "floor2", round(y2, 3))

        pg.wait_for_timeout(400)
        if window_errors_fatal(errs):
            print("FAIL  page errors:", errs[:5])
            fails += 1
        elif errs:
            print("WARN  page errors (nonfatal):", errs[:3])

        b.close()

    if fails:
        print(f"FAILED  {fails} check(s)")
        return 1
    print("PASS  two-floor project checks")
    return 0


def window_errors_fatal(errs):
    bad = []
    for e in errs:
        if "ResizeObserver" in e: continue
        bad.append(e)
    return bad


if __name__ == "__main__":
    raise SystemExit(main())
