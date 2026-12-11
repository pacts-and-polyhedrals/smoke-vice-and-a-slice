import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MAPS } from "../module/maps.mjs";
const cross = (a, b, c, d) => {
  let f = (p, q, r) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return f(a, b, c) * f(a, b, d) < 0 && f(c, d, a) * f(c, d, b) < 0;
};
for (let m of MAPS)
  test(`map ${m.id}: valid Scene, assets and traversable prop approaches`, () => {
    let d = JSON.parse(
      fs.readFileSync(
        new URL("../data/maps/" + m.id + ".json", import.meta.url),
      ),
    );
    assert.equal(d.width, m.width);
    assert.equal(d.height, m.height);
    assert.ok(
      fs.existsSync(new URL("../assets/" + m.id + ".svg", import.meta.url)),
    );
    for (let w of d.walls) {
      assert.equal(w.c.length, 4);
      for (let i = 0; i < 4; i++)
        assert.ok(w.c[i] >= 0 && w.c[i] <= (i % 2 ? d.height : d.width));
    }
    // Flood fill a 50px navigation lattice with authored doors open. Check a reachable approach within one square of every prop.
    let step = 50,
      start = m.spawn.map((n) => Math.round((n + 50) / step)),
      q = [start],
      seen = new Set([start.join(",")]);
    for (let i = 0; i < q.length; i++) {
      let a = q[i];
      for (let [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        let b = [a[0] + dx, a[1] + dy],
          k = b.join(",");
        if (
          seen.has(k) ||
          b[0] < 1 ||
          b[1] < 1 ||
          b[0] * step >= m.width ||
          b[1] * step >= m.height
        )
          continue;
        let p = a.map((n) => n * step + 3),
          r = b.map((n) => n * step + 3);
        if (
          d.walls.some(
            (w) =>
              !w.door &&
              w.move !== 0 &&
              cross(p, r, w.c.slice(0, 2), w.c.slice(2)),
          )
        )
          continue;
        seen.add(k);
        q.push(b);
      }
    }
    for (let [name, ids, x, y] of m.props) {
      assert.ok(ids.length);
      assert.ok(x >= 0 && x < m.width && y >= 0 && y < m.height);
      assert.ok(
        q.some(
          (a) => Math.hypot(a[0] * step - x - 35, a[1] * step - y - 35) <= 100,
        ),
        name + " is accessible",
      );
    }
  });
