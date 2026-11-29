#!/usr/bin/env python3
"""Add, move, resize, and remove windows; add or convert sliding doors;
confirm persist, Floor 2 tagging, and furniture rules. Standard quality.

Usage:
  python3 scripts/check-windows-sliders.py [--url http://127.0.0.1:3000]
"""
from __future__ import annotations

import argparse
import json
import sys

CHROME_ARGS = [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist", "--no-sandbox", "--disable-dev-shm-usage", "--disk-cache-size=0",
]
WAIT_APP = "() => !!(window.app && window.app.getRooms && window.app.getRooms().length && window.app.addWindow && window.app.windowList && window.app.setDoorStyle)"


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
        pg.wait_for_timeout(500)

        fatal = [e for e in errs if "ResizeObserver" not in e]
        if fatal:
            print("FAIL  page errors:", fatal[:3])
            return 1

        baseline = pg.evaluate("""() => {
          const wins = window.app.windowList();
          const doors = window.app.doorList();
          const v = window.app.validateFurniture() || {};
          const styles = doors.map((d) => d.style || 'hinged');
          return {
            nWin: wins.length, nDoor: doors.length,
            oldStyles: styles.every((s) => s === 'hinged' || s === 'garage'),
            ok: !!v.ok, n: (v.violations || []).length,
            layout: window.app.getLayout ? window.app.getLayout() : null,
          };
        }""")
        print("BASE ", {k: baseline[k] for k in baseline if k != "layout"})
        if not baseline.get("ok"):
            print("FAIL  furniture invalid on stock smith-13")
            fails += 1
        if not baseline.get("oldStyles"):
            print("FAIL  stock doors should stay hinged/garage (old projects unchanged)")
            fails += 1
        else:
            print("OK    stock project unchanged (no implied slider styles)")

        added = pg.evaluate("""() => {
          const walls = window.app.getWalls() || {};
          const tries = [];
          const storyOf = (w) => {
            const o = (w || []).find((v) => v && typeof v === 'object' && !Array.isArray(v)) || {};
            return (o.story === 2 || o.level === 1) ? 2 : 1;
          };
          for (const kind of ['ext', 'int']) {
            (walls[kind] || []).forEach((w, i) => {
              if (storyOf(w) !== 1) return;
              const L = Math.max(Math.abs(w[2] - w[0]), Math.abs(w[3] - w[1]));
              if (L >= 4) tries.push({ kind, i, L });
            });
          }
          tries.sort((a, b) => b.L - a.L);
          let res = null, used = null;
          for (const t of tries) {
            res = window.app.addWindow(t.kind, t.i, { width: 3, height: 4, sill: 3 });
            if (res && res.ok) { used = t; break; }
          }
          const list = window.app.windowList();
          const rec = list.find((w) => w.index === (res && res.index));
          return { res, used, nWin: list.length, rec, tries: tries.length };
        }""")
        print("ADDW ", json.dumps(added, default=str)[:600])
        if not (added.get("res") or {}).get("ok"):
            print("FAIL  could not add a 36x48 window")
            fails += 1
            print("done, fails", fails)
            b.close()
            return 1 if fails else 0
        else:
            print("OK    added 36×48 window")
        winIdx = added["res"]["index"]
        nAfterAdd = added["nWin"]

        resized = pg.evaluate("""(i) => {
          const a = window.app.resizeWindow(i, { width: 4, height: 5, sill: 3 });
          const recA = (window.app.windowList() || []).find((w) => w.index === i);
          const b = window.app.resizeWindow(i, { width: 6, height: 4, sill: 3 });
          const recB = (window.app.windowList() || []).find((w) => w.index === i);
          const tooBig = window.app.resizeWindow(i, { width: 40, height: 4, sill: 3 });
          const recC = (window.app.windowList() || []).find((w) => w.index === i);
          return { a, recA, b, recB, tooBig, recC };
        }""", winIdx)
        print("SIZE ", json.dumps({k: (resized[k] if k in ('a','b','tooBig') else {kk: resized[k].get(kk) for kk in ('width','height','sill') if resized.get(k)}) for k in resized}, default=str)[:800])
        if not (resized.get("a") or {}).get("ok"):
            print("FAIL  resize to 48×60")
            fails += 1
        elif abs((resized.get("recA") or {}).get("width", 0) - 4) > 0.08 or abs((resized.get("recA") or {}).get("height", 0) - 5) > 0.08:
            print("FAIL  48×60 did not stick", resized.get("recA"))
            fails += 1
        else:
            print("OK    resized to 48×60")
        if not (resized.get("b") or {}).get("ok"):
            print("FAIL  resize to 72×48 picture")
            fails += 1
        elif abs((resized.get("recB") or {}).get("width", 0) - 6) > 0.08:
            print("FAIL  72×48 did not stick", resized.get("recB"))
            fails += 1
        else:
            print("OK    resized to 72×48 picture")
        if (resized.get("tooBig") or {}).get("ok"):
            print("FAIL  oversized window should have been rejected")
            fails += 1
        elif abs((resized.get("recC") or {}).get("width", 0) - 6) > 0.08:
            print("FAIL  rejected resize still changed the window", resized.get("recC"))
            fails += 1
        else:
            print("OK    oversize resize rejected and left 72×48")

        moved = pg.evaluate("""(i) => {
          const rec = (window.app.windowList() || []).find((w) => w.index === i);
          const walls = window.app.getWalls() || {};
          const w = (walls.win || [])[i];
          if (!w || !rec) return { ok: false, why: 'missing' };
          const horiz = rec.horiz;
          const cur = (horiz ? w[0] + w[2] : w[1] + w[3]) / 2;
          const shift = 0.75;
          const a = window.app.moveWindow(i, cur + shift);
          const rec2 = (window.app.windowList() || []).find((w) => w.index === i);
          const w2 = (window.app.getWalls().win || [])[i];
          const mid = w2 ? ((horiz ? w2[0] + w2[2] : w2[1] + w2[3]) / 2) : null;
          const perp = w2 ? (horiz ? (w2[1] + w2[3]) / 2 : (w2[0] + w2[2]) / 2) : null;
          const hostKind = rec2.kind || 'ext';
          let host = null, hostL = 0;
          ((window.app.getWalls()[hostKind]) || []).forEach((seg, si) => {
            const sh = (seg[2] - seg[0]) >= (seg[3] - seg[1]);
            if (sh !== horiz) return;
            const p = horiz ? (seg[1] + seg[3]) / 2 : (seg[0] + seg[2]) / 2;
            if (Math.abs(p - perp) > 0.45) return;
            const L = Math.max(Math.abs(seg[2] - seg[0]), Math.abs(seg[3] - seg[1]));
            if (L > hostL) { hostL = L; host = { kind: hostKind, i: si }; }
          });
          const same = host
            ? window.app.addWindow(host.kind, host.i, { width: rec2.width, height: rec2.height, sill: rec2.sill, along: mid })
            : { ok: false, why: 'no host' };
          return { a, mid, cur, recW: rec.width, same, host };
        }""", winIdx)
        print("MOVE ", json.dumps(moved, default=str)[:500])
        if not (moved.get("a") or {}).get("ok"):
            print("FAIL  move window along the wall")
            fails += 1
        elif moved.get("mid") is None or abs(moved["mid"] - moved["cur"]) < 0.2:
            print("FAIL  window did not move along the wall")
            fails += 1
        else:
            print("OK    moved window along the wall")
        if (moved.get("same") or {}).get("ok"):
            print("FAIL  overlapping window should have been rejected")
            fails += 1
        else:
            print("OK    overlapping window rejected:", (moved.get("same") or {}).get("why"))

        persist = pg.evaluate("""(i) => {
          const snap = JSON.parse(JSON.stringify(window.app.getLayout()));
          const rec = (window.app.windowList() || []).find((w) => w.index === i);
          const n = (window.app.windowList() || []).length;
          window.app.removeWindow(i);
          const afterDel = window.app.windowList().length;
          window.app.applyLayout(snap);
          const back = window.app.windowList();
          const rec2 = back.find((w) => Math.abs(w.width - rec.width) < 0.08 && Math.abs(w.height - rec.height) < 0.08 && Math.abs(w.sill - rec.sill) < 0.08);
          return { n, afterDel, nBack: back.length, rec, rec2: rec2 ? { width: rec2.width, height: rec2.height, sill: rec2.sill, index: rec2.index } : null };
        }""", winIdx)
        print("PERS ", json.dumps({k: persist[k] for k in persist}, default=str)[:700])
        if persist.get("afterDel") != persist.get("n") - 1:
            print("FAIL  remove window count", persist)
            fails += 1
        else:
            print("OK    removed window")
        if not persist.get("rec2") or persist.get("nBack") != persist.get("n"):
            print("FAIL  applyLayout did not restore the window size")
            fails += 1
        else:
            print("OK    persist/restore kept window size")
            winIdx = persist["rec2"]["index"]

        # restore stock windows only? keep the added window for slider tests, then clean via original layout later

        sliders = pg.evaluate("""() => {
          const doors = window.app.doorList() || [];
          const cand = doors.find((d) => !d.removed && d.kind !== 'garage' && !d.slider && d.hasLeaf);
          const conv = cand ? window.app.setDoorStyle(cand.index, 'sliding', { panels: 2 }) : { ok: false, why: 'no hinged door' };
          const list = window.app.doorList() || [];
          const d = list.find((x) => x.index === (cand && cand.index));
          const live = (window.app.getDoors() || []).filter((x) => x.slider);
          const opened = (cand && conv && conv.ok) ? window.app.setDoorOpen(cand.index, 1) : false;
          const live2 = (window.app.getDoors() || []).filter((x) => x.slider);
          // add a new patio slider
          const walls = window.app.getWalls() || {};
          const storyOf = (w) => {
            const o = (w || []).find((v) => v && typeof v === 'object' && !Array.isArray(v)) || {};
            return (o.story === 2 || o.level === 1) ? 2 : 1;
          };
          const tries = [];
          (walls.ext || []).forEach((w, i) => { if (storyOf(w) === 1) tries.push({ kind: 'ext', i, L: Math.max(Math.abs(w[2]-w[0]), Math.abs(w[3]-w[1])) }); });
          tries.sort((a,b) => b.L - a.L);
          let add = { ok: false, why: 'no wall' };
          for (const t of tries) {
            add = window.app.addDoor(t.kind, t.i, { style: 'sliding', width: 8, panels: 2 });
            if (add && add.ok) break;
          }
          // pocket on an interior wall
          const itries = [];
          (walls.int || []).forEach((w, i) => { if (storyOf(w) === 1) itries.push({ i, L: Math.max(Math.abs(w[2]-w[0]), Math.abs(w[3]-w[1])) }); });
          itries.sort((a,b) => b.L - a.L);
          let pocket = { ok: false, why: 'no wall' };
          for (const t of itries) {
            pocket = window.app.addDoor('int', t.i, { style: 'pocket', width: 3, panels: 2 });
            if (pocket && pocket.ok) break;
          }
          const all = window.app.doorList() || [];
          const live3 = window.app.getDoors() || [];
          return {
            cand, conv, d, opened,
            liveBefore: live.length, liveOpen: live2.map((x) => ({ open: x.open, style: x.style, panels: x.panels, hold: x.hold })),
            add, pocket,
            styles: all.filter((x) => x.slider || x.style === 'sliding' || x.style === 'pocket' || x.style === 'barn').map((x) => ({ index: x.index, style: x.style, width: x.width, panels: x.panels, kind: x.kind })),
            liveSliders: live3.filter((x) => x.slider).map((x) => ({ open: x.open, style: x.style, panels: x.panels })),
          };
        }""")
        print("SLID ", json.dumps(sliders, default=str)[:1200])
        if not (sliders.get("conv") or {}).get("ok"):
            print("FAIL  convert existing door to sliding")
            fails += 1
        elif (sliders.get("d") or {}).get("style") != "sliding":
            print("FAIL  converted door style not sliding", sliders.get("d"))
            fails += 1
        else:
            print("OK    converted a door to sliding")
        opens = sliders.get("liveOpen") or []
        if not sliders.get("opened") or not any((x.get("open") or 0) >= 0.99 for x in opens):
            print("FAIL  setDoorOpen did not slide panels open", opens)
            fails += 1
        else:
            print("OK    sliding panels open (setDoorOpen + Auto-open hook)")
        if not (sliders.get("add") or {}).get("ok"):
            print("FAIL  add 8′ patio slider:", (sliders.get("add") or {}).get("why"))
            fails += 1
        else:
            print("OK    added 8′ two-panel patio slider")
        if not (sliders.get("pocket") or {}).get("ok"):
            print("FAIL  add interior pocket slider:", (sliders.get("pocket") or {}).get("why"))
            fails += 1
        else:
            print("OK    added interior pocket slider")

        furn = pg.evaluate("""() => {
          const v = window.app.validateFurniture() || {};
          return { ok: !!v.ok, n: (v.violations || []).length, violations: (v.violations || []).slice(0, 8) };
        }""")
        print("FURN ", json.dumps(furn, default=str)[:600])
        if not furn.get("ok"):
            print("FAIL  furniture invalid after window/slider edits:", furn.get("violations"))
            fails += 1
        else:
            print("OK    furniture still valid")

        floor2 = pg.evaluate("""() => {
          const added = window.app.addFloor2 ? window.app.addFloor2() : { ok: false, why: 'no api' };
          if (!added || !added.ok) return { added, skip: !added || added.why };
          window.app.setLevel && window.app.setLevel('floor2');
          const walls = window.app.getWalls() || {};
          const storyOf = (w) => {
            const o = (w || []).find((v) => v && typeof v === 'object' && !Array.isArray(v)) || {};
            return (o.story === 2 || o.level === 1) ? 2 : 1;
          };
          const tries = [];
          (walls.ext || []).forEach((w, i) => { if (storyOf(w) === 2) tries.push({ kind: 'ext', i, L: Math.max(Math.abs(w[2]-w[0]), Math.abs(w[3]-w[1])) }); });
          tries.sort((a,b) => b.L - a.L);
          let res = { ok: false, why: 'no floor 2 wall' };
          for (const t of tries) {
            res = window.app.addWindow(t.kind, t.i, { width: 3, height: 4, sill: 3 });
            if (res && res.ok) break;
          }
          const rec = (window.app.windowList() || []).find((w) => w.index === (res && res.index));
          const v = window.app.validateFurniture() || {};
          return { added, res, rec, tries: tries.length, ok: !!v.ok, n: (v.violations || []).length };
        }""")
        print("FLR2 ", json.dumps(floor2, default=str)[:700])
        if not (floor2.get("res") or {}).get("ok"):
            print("FAIL  Floor 2 window add:", (floor2.get("res") or {}).get("why"), "tries", floor2.get("tries"))
            fails += 1
        elif (floor2.get("rec") or {}).get("story") != 2:
            print("FAIL  Floor 2 window not tagged story 2", floor2.get("rec"))
            fails += 1
        else:
            print("OK    Floor 2 window tagged story 2")
        if floor2.get("added") and floor2.get("added").get("ok") and not floor2.get("ok"):
            print("FAIL  furniture after Floor 2 window")
            fails += 1

        # old project restore
        restored = pg.evaluate("""(orig) => {
          window.app.applyLayout(orig);
          const doors = window.app.doorList() || [];
          const implied = doors.filter((d) => d.style && d.style !== 'hinged' && d.style !== 'garage');
          const v = window.app.validateFurniture() || {};
          return { nWin: (window.app.windowList() || []).length, implied: implied.length, ok: !!v.ok };
        }""", baseline["layout"])
        print("OLD  ", restored)
        if restored.get("nWin") != baseline.get("nWin") or restored.get("implied"):
            print("FAIL  applying the original layout changed windows or added slider styles", restored)
            fails += 1
        else:
            print("OK    original layout restored (old project unchanged)")

        if fatal:
            print("FAIL  later page errors:", fatal[:3])
            fails += 1

        b.close()

    print("RESULT", "PASS" if fails == 0 else f"FAIL ({fails})")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
