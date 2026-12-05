// Shared camera: holds on each key, then travels to the next one during the last `move` seconds before it.
window.CAM = {
  io: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  out: (p) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 4),
  at(t, keys) {
    let i = 0;
    while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
    const a = keys[i], b = keys[i + 1];
    if (!b) return a;
    const move = b.move || 1.2;
    const p = this.io(Math.min(1, Math.max(0, (t - (b.t - move)) / move)));
    return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, z: a.z + (b.z - a.z) * p };
  },
  // Put point (x,y) of `el`'s own layout at the middle of the frame, scaled by z.
  apply(el, c) {
    el.style.transformOrigin = "0 0";
    el.style.transform = `translate(${innerWidth / 2 - c.x * c.z}px,${innerHeight / 2 - c.y * c.z}px) scale(${c.z})`;
  },
  // A key that frames the union of some elements, measured before any transform is applied.
  frame(t, els, fill = 0.86, move) {
    const r = els.map((e) => e.getBoundingClientRect());
    const x0 = Math.min(...r.map((b) => b.left)) + scrollX, x1 = Math.max(...r.map((b) => b.right)) + scrollX;
    const y0 = Math.min(...r.map((b) => b.top)) + scrollY, y1 = Math.max(...r.map((b) => b.bottom)) + scrollY;
    return { t, move, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min((innerWidth * fill) / (x1 - x0), (innerHeight * fill) / (y1 - y0), 2.2) };
  },
};
