// Web Worker for Raster Corridor Flood-Fill, Morphological Closing, Zhang-Suen Thinning & RDP Vectorization
(function () {
  'use strict';

  function floodFillMask(rgba, w, h, sx, sy, tol) {
    const mask = new Uint8Array(w * h);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return mask;
    const idx0 = (sy * w + sx) * 4;
    const r0 = rgba[idx0], g0 = rgba[idx0 + 1], b0 = rgba[idx0 + 2];
    const maxDist2 = tol * tol * 3;

    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    const start = sy * w + sx;
    mask[start] = 1;
    queue[tail++] = start;

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;

      if (x > 0) tryPush(p - 1);
      if (x + 1 < w) tryPush(p + 1);
      if (y > 0) tryPush(p - w);
      if (y + 1 < h) tryPush(p + w);
    }

    function tryPush(np) {
      if (mask[np]) return;
      const i = np * 4;
      const dr = rgba[i] - r0;
      const dg = rgba[i + 1] - g0;
      const db = rgba[i + 2] - b0;
      if (dr * dr + dg * dg + db * db <= maxDist2) {
        mask[np] = 1;
        queue[tail++] = np;
      }
    }
    return mask;
  }

  function morphClose(mask, w, h) {
    const dil = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (
          mask[p] || mask[p - 1] || mask[p + 1] ||
          mask[p - w] || mask[p + w] ||
          mask[p - w - 1] || mask[p - w + 1] ||
          mask[p + w - 1] || mask[p + w + 1]
        ) {
          dil[p] = 1;
        }
      }
    }
    const ero = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (
          dil[p] && dil[p - 1] && dil[p + 1] &&
          dil[p - w] && dil[p + w] &&
          dil[p - w - 1] && dil[p - w + 1] &&
          dil[p + w - 1] && dil[p + w + 1]
        ) {
          ero[p] = 1;
        }
      }
    }
    return ero;
  }

  function zhangSuenThin(src, w, h) {
    const img = new Uint8Array(src);
    const toRemove = [];
    let changed = true;
    let iter = 0;

    while (changed && iter < 200) {
      changed = false;
      iter++;
      for (let step = 0; step < 2; step++) {
        toRemove.length = 0;
        for (let y = 1; y < h - 1; y++) {
          const row = y * w;
          for (let x = 1; x < w - 1; x++) {
            const p = row + x;
            if (!img[p]) continue;

            const p2 = img[p - w];
            const p3 = img[p - w + 1];
            const p4 = img[p + 1];
            const p5 = img[p + w + 1];
            const p6 = img[p + w];
            const p7 = img[p + w - 1];
            const p8 = img[p - 1];
            const p9 = img[p - w - 1];

            const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (B < 2 || B > 6) continue;

            const A =
              (p2 === 0 && p3 === 1 ? 1 : 0) +
              (p3 === 0 && p4 === 1 ? 1 : 0) +
              (p4 === 0 && p5 === 1 ? 1 : 0) +
              (p5 === 0 && p6 === 1 ? 1 : 0) +
              (p6 === 0 && p7 === 1 ? 1 : 0) +
              (p7 === 0 && p8 === 1 ? 1 : 0) +
              (p8 === 0 && p9 === 1 ? 1 : 0) +
              (p9 === 0 && p2 === 1 ? 1 : 0);
            if (A !== 1) continue;

            if (step === 0) {
              if (p2 * p4 * p6 !== 0) continue;
              if (p4 * p6 * p8 !== 0) continue;
            } else {
              if (p2 * p4 * p8 !== 0) continue;
              if (p2 * p6 * p8 !== 0) continue;
            }
            toRemove.push(p);
          }
        }
        if (toRemove.length > 0) {
          changed = true;
          for (let i = 0; i < toRemove.length; i++) img[toRemove[i]] = 0;
        }
      }
    }
    return img;
  }

  function rdp(pts, eps) {
    if (pts.length <= 2) return pts;
    let maxD = 0, idx = 0;
    const a = pts[0], b = pts[pts.length - 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    for (let i = 1; i < pts.length - 1; i++) {
      let d;
      if (len2 === 0) {
        d = Math.hypot(pts[i].x - a.x, pts[i].y - a.y);
      } else {
        const t = ((pts[i].x - a.x) * dx + (pts[i].y - a.y) * dy) / len2;
        d = Math.hypot(pts[i].x - (a.x + t * dx), pts[i].y - (a.y + t * dy));
      }
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps) {
      const left = rdp(pts.slice(0, idx + 1), eps);
      const right = rdp(pts.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [a, b];
  }

  function vectorizeSkeleton(skel, w, h) {
    const dirs = [
      [-1, -1], [0, -1], [1, -1],
      [-1,  0],          [1,  0],
      [-1,  1], [0,  1], [1,  1],
    ];
    const keyPoints = [];
    const skelPixels = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (!skel[p]) continue;
        skelPixels.push(p);
        let n = 0;
        for (const [dx, dy] of dirs) {
          if (skel[(y + dy) * w + (x + dx)]) n++;
        }
        if (n === 1 || n >= 3) keyPoints.push({ x, y, p });
      }
    }
    if (skelPixels.length < 3) return { nodes: [], edges: [] };
    if (keyPoints.length === 0) {
      // Closed loop fallback: pick two opposite skeleton pixels
      const pA = skelPixels[0], pB = skelPixels[Math.floor(skelPixels.length / 2)];
      keyPoints.push({ x: pA % w, y: (pA / w) | 0, p: pA });
      keyPoints.push({ x: pB % w, y: (pB / w) | 0, p: pB });
    }

    // Cluster keyPoints within 6 px
    const clusterId = new Int32Array(w * h).fill(-1);
    const nodes = [];
    const used = new Uint8Array(keyPoints.length);
    for (let i = 0; i < keyPoints.length; i++) {
      if (used[i]) continue;
      const cluster = [keyPoints[i]];
      used[i] = 1;
      for (let q = 0; q < cluster.length; q++) {
        for (let j = 0; j < keyPoints.length; j++) {
          if (used[j]) continue;
          if (Math.hypot(keyPoints[j].x - cluster[q].x, keyPoints[j].y - cluster[q].y) <= 6) {
            used[j] = 1;
            cluster.push(keyPoints[j]);
          }
        }
      }
      const nIdx = nodes.length;
      let sx = 0, sy = 0;
      for (const kp of cluster) {
        sx += kp.x; sy += kp.y;
        clusterId[kp.p] = nIdx;
      }
      nodes.push({ x: sx / cluster.length, y: sy / cluster.length, members: cluster });
    }

    // Mark pixels inside a 2px radius of any keyPoint cluster member as belonging to that node
    const visitedEdge = new Uint8Array(w * h);
    const edges = [];
    const seenPairs = new Set();

    for (let uIdx = 0; uIdx < nodes.length; uIdx++) {
      for (const kp of nodes[uIdx].members) {
        for (const [dx, dy] of dirs) {
          const nx = kp.x + dx, ny = kp.y + dy;
          const np = ny * w + nx;
          if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
          if (!skel[np] || visitedEdge[np]) continue;
          if (clusterId[np] === uIdx) continue;

          // Trace chain until hitting another node cluster or dead end
          const chain = [{ x: nodes[uIdx].x, y: nodes[uIdx].y }];
          let cur = np;
          let targetIdx = clusterId[cur];
          while (cur >= 0 && targetIdx < 0) {
            visitedEdge[cur] = 1;
            const cx = cur % w, cy = (cur - cx) / w;
            chain.push({ x: cx, y: cy });
            let nextP = -1;
            for (const [ddx, ddy] of dirs) {
              const tx = cx + ddx, ty = cy + ddy;
              const tp = ty * w + tx;
              if (tx <= 0 || ty <= 0 || tx >= w - 1 || ty >= h - 1) continue;
              if (!skel[tp]) continue;
              if (clusterId[tp] >= 0 && clusterId[tp] !== uIdx) {
                targetIdx = clusterId[tp];
                nextP = tp;
                break;
              }
              if (!visitedEdge[tp] && clusterId[tp] < 0) {
                nextP = tp;
                break;
              }
            }
            if (targetIdx >= 0) break;
            cur = nextP;
          }

          if (targetIdx >= 0 && targetIdx !== uIdx) {
            chain.push({ x: nodes[targetIdx].x, y: nodes[targetIdx].y });
            const pairKey = uIdx < targetIdx ? `${uIdx}:${targetIdx}` : `${targetIdx}:${uIdx}`;
            if (!seenPairs.has(pairKey)) {
              seenPairs.add(pairKey);
              const simplified = rdp(chain, 3.0);
              edges.push({ fromIdx: uIdx, toIdx: targetIdx, waypoints: simplified });
            }
          }
        }
      }
    }

    return {
      nodes: nodes.map(n => ({ x: n.x, y: n.y })),
      edges,
    };
  }

  self.onmessage = function (e) {
    const { id, width, height, rgbaBuffer, seedX, seedY, tolerance } = e.data;
    try {
      const rgba = new Uint8ClampedArray(rgbaBuffer);
      const rawMask = floodFillMask(rgba, width, height, seedX, seedY, tolerance);
      const closed = morphClose(rawMask, width, height);
      const skel = zhangSuenThin(closed, width, height);
      const graph = vectorizeSkeleton(skel, width, height);
      self.postMessage({ id, ok: true, graph });
    } catch (err) {
      self.postMessage({ id, ok: false, error: err?.message || String(err) });
    }
  };
})();

