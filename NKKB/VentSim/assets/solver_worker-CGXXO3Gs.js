(function () {
  "use strict";
  function W(r) {
    return !r || r.formulaMode !== "custom" || !r.customExpr
      ? null
      : new Function("k", "P", "L", "A", "rho", "X", "R_reg", `return (${r.customExpr});`);
  }
  function X(r, n, e) {
    const o = Math.max(0, r.regulator_resistance || 0);
    if (r.resistance_override !== null && r.resistance_override !== void 0)
      return Math.max(1e-12, r.resistance_override + o);
    const a = Math.max(1e-6, r.area_m2),
      t = Math.max(1, (n == null ? void 0 : n.perimC) ?? 4),
      l = r.perimeter_m > 0 ? r.perimeter_m : t * Math.sqrt(a),
      i = Math.max(0, r.length_m),
      m = Math.max(0.001, (n == null ? void 0 : n.kScale) ?? 1),
      f = Math.max(0, r.friction_k ?? 0.012) * m,
      c = Math.max(1, (n == null ? void 0 : n.areaExp) ?? 3),
      p = Math.max(0, r.shock_loss_factor || 0),
      _ = Math.max(0.1, (n == null ? void 0 : n.rho) ?? 1.2),
      d = Math.max(0.1, (n == null ? void 0 : n.rhoRef) ?? 1.2);
    if (e) {
      const F = Number(e(f, l, i, a, _, p, o));
      if (!Number.isFinite(F))
        throw new Error(`Custom resistance formula returned invalid value for branch '${r.id}'`);
      return Math.max(1e-12, F);
    }
    const v = (f * l * i) / Math.pow(a, c) * (_ / d),
      A = (p * _) / (2 * a * a);
    return Math.max(1e-12, v + A + o);
  }
  function E(r, n) {
    var a;
    const e = r.points;
    if (!e || e.length < 2) return { p: ((a = e == null ? void 0 : e[0]) == null ? void 0 : a.pressure_pa) ?? 0, slope: 0 };
    if (n <= e[0].flow_m3s) {
      const t = Math.min(-1e-4, (e[1].pressure_pa - e[0].pressure_pa) / Math.max(1e-9, e[1].flow_m3s - e[0].flow_m3s));
      return { p: e[0].pressure_pa + t * (n - e[0].flow_m3s), slope: t };
    }
    const o = e.length - 1;
    if (n >= e[o].flow_m3s) {
      const t = Math.min(-1e-4, (e[o].pressure_pa - e[o - 1].pressure_pa) / Math.max(1e-9, e[o].flow_m3s - e[o - 1].flow_m3s));
      return { p: e[o].pressure_pa + t * (n - e[o].flow_m3s), slope: t };
    }
    for (let t = 0; t < o; t++) {
      if (n >= e[t].flow_m3s && n <= e[t + 1].flow_m3s) {
        const l = (e[t + 1].pressure_pa - e[t].pressure_pa) / Math.max(1e-9, e[t + 1].flow_m3s - e[t].flow_m3s);
        return { p: e[t].pressure_pa + l * (n - e[t].flow_m3s), slope: l };
      }
    }
    return { p: 0, slope: 0 };
  }
  function $(r, n, e, o = 2) {
    if (!e) {
      const rc = 1e-6 * n;
      if (Math.abs(r) < rc) return r / (n * Math.pow(1e-6, 1 - 1 / o));
      const i = Math.pow(Math.abs(r) / n, 1 / o);
      return r >= 0 ? i : -i;
    }
    const { p: a } = E(e, 0),
      t = r + a;
    let l = t >= 0 ? Math.pow(t / n, 1 / o) : -Math.pow(-t / n, 1 / o);
    for (let i = 0; i < 30; i++) {
      const { p: m, slope: f } = E(e, l),
        c = l >= 0 ? 1 : -1,
        p = Math.pow(Math.abs(l), o),
        _ = n * c * p - m - r;
      if (Math.abs(_) < 1e-10) break;
      let d = o * n * Math.pow(Math.max(1e-9, Math.abs(l)), o - 1) - f;
      Math.abs(d) < 1e-9 && (d = d >= 0 ? 1e-9 : -1e-9);
      const v = Math.max(-50, Math.min(50, _ / d));
      l -= v;
    }
    return l;
  }
  function V(r, n) {
    const e = n.length,
      o = new Float64Array(e);
    if (e === 0) return o;
    for (let a = 0; a < e; a++) {
      let t = a,
        l = Math.abs(r[a][a]);
      for (let m = a + 1; m < e; m++) {
        const f = Math.abs(r[m][a]);
        f > l && ((l = f), (t = m));
      }
      l < 1e-15 ? (r[a][a] += 1e-9) : t !== a && (([r[a], r[t]] = [r[t], r[a]]), ([n[a], n[t]] = [n[t], n[a]]));
      const i = r[a][a];
      for (let m = a + 1; m < e; m++) {
        const f = r[m][a] / i;
        if (f !== 0) {
          for (let c = a; c < e; c++) r[m][c] -= f * r[a][c];
          n[m] -= f * n[a];
        }
      }
    }
    for (let a = e - 1; a >= 0; a--) {
      let t = n[a];
      for (let l = a + 1; l < e; l++) t -= r[a][l] * o[l];
      o[a] = t / r[a][a];
    }
    return o;
  }
  function z(r, n = {}) {
    var Q;
    const e = r.junctions || [],
      o = r.branches || [],
      a = r.fans || [],
      t = {
        kScale: 1,
        perimC: 4,
        areaExp: 3,
        flowExp: 2,
        rho: ((Q = r.metadata) == null ? void 0 : Q.air_density_default) ?? 1.2,
        rhoRef: 1.2,
        maxIterations: 200,
        tol: 1e-7,
        damping: 0.8,
        ...n,
      },
      l = Math.max(1, t.flowExp ?? 2),
      tol = Number.isFinite(Number(t.tol)) && Number(t.tol) > 0 ? Math.max(1e-10, Number(t.tol)) : 1e-7,
      i = W(t),
      m = new Map(e.map((s, M) => [s.id, M])),
      f = new Map(a.map((s) => [s.id, s])),
      c = new Float64Array(e.length),
      p = new Int32Array(e.length).fill(-1),
      unkToJ = [];
    let _ = 0;
    for (let s = 0; s < e.length; s++) {
      if (e[s].fixed_pressure_pa !== null && e[s].fixed_pressure_pa !== void 0) c[s] = e[s].fixed_pressure_pa;
      else if (e[s].is_surface) c[s] = 0;
      else {
        p[s] = _++;
        unkToJ.push(e[s].id);
      }
    }
    const d = o.map((s) => X(s, t, i)),
      v = new Float64Array(o.length),
      A = new Float64Array(o.length);
    let F = !1,
      L = 0,
      R = 0,
      lastB = new Float64Array(_),
      worstJ = null;
    const rawTrace = [];
    for (let s = 1; s <= t.maxIterations; s++) {
      const M = Array.from({ length: _ }, () => new Float64Array(_)),
        b = new Float64Array(_);
      for (let u = 0; u < o.length; u++) {
        const h = o[u],
          j = m.get(h.from_junction),
          N = m.get(h.to_junction);
        if (j === void 0 || N === void 0) continue;
        let x = 0,
          S = 0;
        if (h.fixed_flow_m3s !== null && h.fixed_flow_m3s !== void 0) x = h.fixed_flow_m3s;
        else {
          const P = h.fan_id ? f.get(h.fan_id) : null;
          const dp = c[j] - c[N];
          x = $(dp, d[u], P, l);
          const K = P ? E(P, x).slope : 0,
            O = !P && Math.abs(dp) < 1e-6 * d[u]
              ? d[u] * Math.pow(1e-6, 1 - 1 / l)
              : l * d[u] * Math.pow(Math.max(1e-9, Math.abs(x)), l - 1) - K + 1e-9;
          S = 1 / Math.max(1e-9, O);
        }
        v[u] = x;
        const w = p[j],
          k = p[N];
        w >= 0 && ((b[w] -= x), (M[w][w] += S), k >= 0 && (M[w][k] -= S)),
          k >= 0 && ((b[k] += x), (M[k][k] += S), w >= 0 && (M[k][w] -= S));
      }
      R = 0;
      let wIdx = -1;
      for (let u = 0; u < _; u++) {
        const av = Math.abs(b[u]);
        if (av > R) { R = av; wIdx = u; }
      }
      lastB = b;
      worstJ = wIdx >= 0 ? { id: unkToJ[wIdx], residual_m3s: b[wIdx] } : null;
      L = s;
      if (R <= tol || _ === 0) {
        F = !0;
        rawTrace.push({ iter: s, max_residual: R, worst_junction: worstJ ? worstJ.id : null, max_dp_step: 0, damping_applied: t.damping });
        break;
      }
      const I = V(M, b);
      let g = 0;
      for (let u = 0; u < I.length; u++) g = Math.max(g, Math.abs(I[u]));
      const H = g > 2e3 ? t.damping * (2e3 / g) : t.damping;
      rawTrace.push({ iter: s, max_residual: R, worst_junction: worstJ ? worstJ.id : null, max_dp_step: g, damping_applied: H });
      for (let u = 0; u < e.length; u++) p[u] >= 0 && (c[u] += H * I[p[u]]);
    }

    // Compact trace: first 8, every 10th, and last 8
    const trace = rawTrace.filter((row, idx) => idx < 8 || row.iter % 10 === 0 || idx >= rawTrace.length - 8);

    const topResiduals = [];
    for (let u = 0; u < _; u++) {
      topResiduals.push({ id: unkToJ[u], residual_m3s: lastB[u] });
    }
    topResiduals.sort((x, y) => Math.abs(y.residual_m3s) - Math.abs(x.residual_m3s));

    const B = {},
      G = {},
      BR = {},
      fanOps = [];
    for (let s = 0; s < o.length; s++) {
      const M = v[s];
      A[s] = d[s] * (M >= 0 ? 1 : -1) * Math.pow(Math.abs(M), l);
      B[o[s].id] = M;
      G[o[s].id] = A[s];
      BR[o[s].id] = d[s];
      if (o[s].fan_id) {
        const fObj = f.get(o[s].fan_id);
        if (!fObj || !fObj.points || fObj.points.length < 2) {
          fanOps.push({ branch_id: o[s].id, fan_id: o[s].fan_id, flow_m3s: M, fan_pressure_pa: 0, status: "missing_curve" });
        } else {
          const pts = fObj.points;
          const qMin = pts[0].flow_m3s, qMax = pts[pts.length - 1].flow_m3s;
          const fp = E(fObj, M).p;
          const st = M < qMin ? "below_min" : M > qMax ? "above_max" : "in_range";
          fanOps.push({ branch_id: o[s].id, fan_id: o[s].fan_id, flow_m3s: M, fan_pressure_pa: fp, curve_min_q: qMin, curve_max_q: qMax, status: st });
        }
      }
    }
    const J = {};
    for (let s = 0; s < e.length; s++) J[e[s].id] = c[s];
    return {
      converged: F,
      iterations: L,
      max_residual: R,
      branch_flows_m3s: B,
      branch_dp_pa: G,
      junction_pressures_pa: J,
      branch_resistances: BR,
      worst_junction: worstJ,
      top_residuals: topResiduals.slice(0, 8),
      fan_operating_points: fanOps,
      trace,
      solver_config: {
        tol,
        raw_tol: t.tol,
        maxIterations: t.maxIterations,
        damping: t.damping,
        flowExp: l,
        rho: t.rho,
        kScale: t.kScale,
        areaExp: t.areaExp,
        formulaMode: t.formulaMode || "atkinson",
      },
      engine: "JS WebWorker",
    };
  }
  self.onmessage = (r) => {
    const { id: n, type: e, network: o, physicsConfig: a } = r.data;
    if (e === "solveSteady")
      try {
        const t = z(o, a);
        self.postMessage({ id: n, ok: !0, result: t });
      } catch (t) {
        self.postMessage({ id: n, ok: !1, error: (t == null ? void 0 : t.message) || String(t) });
      }
  };
})();
