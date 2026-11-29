// Helpers for authoring models in plan feet (x east, y south).
// seg(): axis-aligned wall centre-line with door / window openings -> rect lists the engine understands.
export function makeWalls() {
  const W = { ext: [], int: [], win: [], door: [], counter: [] };
  W.seg = (x0, y0, x1, y1, o = {}) => {
    const t = o.t ?? (o.ext ? 0.8 : 0.4), h = o.h, ext = !!o.ext, half = t / 2;
    const horiz = Math.abs(y1 - y0) < Math.abs(x1 - x0);
    let a = horiz ? Math.min(x0, x1) : Math.min(y0, y1), b = horiz ? Math.max(x0, x1) : Math.max(y0, y1);
    const c = horiz ? y0 : x0;
    a -= half; b += half; // overlap corners
    const R = (s, e) => horiz ? [s, c - half, e, c + half] : [c - half, s, c + half, e];
    const ops = [];
    for (const d of o.doors || []) {
      const extra = (d[3] && typeof d[3] === 'object') ? d[3] : (d.opts || {});
      ops.push({ s: d[0], e: d[1], kind: 'door', top: d[2] ?? 7, garage: !!(d.garage || extra.garage), style: d.style || extra.style, panels: d.panels || extra.panels, opts: extra });
    }
    for (const w of o.windows || []) {
      const extra = (w[4] && typeof w[4] === 'object') ? w[4] : (w.opts || {});
      ops.push({ s: w[0], e: w[1], kind: 'win', sill: w[2] ?? 3, head: w[3] ?? 7, opts: extra });
    }
    ops.sort((p, q) => p.s - q.s);
    let cur = a;
    const solid = (s, e) => { if (e - s > 0.01) (ext ? W.ext : W.int).push(h ? [...R(s, e), h] : R(s, e)); };
    for (const op of ops) {
      solid(cur, op.s);
      if (op.kind === 'door') {
        const rec = [...R(op.s, op.e), op.top, h ?? null, ext ? 1 : 0];
        const opts = { ...(op.opts || {}) };
        if (op.garage) opts.garage = true;
        if (op.style) opts.style = op.style;
        if (op.panels) opts.panels = op.panels;
        if (Object.keys(opts).length) rec.push(opts);
        W.door.push(rec);
      } else {
        const rec = [...R(op.s, op.e), op.sill, op.head, h ?? null];
        if (op.opts && Object.keys(op.opts).length) rec.push({ ...op.opts });
        W.win.push(rec);
      }
      cur = op.e;
    }
    solid(cur, b);
    return W;
  };
  return W;
}
