# MineVent3D Studio — Iterative Development Roadmap

This document tracks the gradual, iteration-by-iteration evolution of **MineVent3D Studio** and the **Raster Mine Plan Digitizer**—from the initial static prototype through completed UX/interoperability cycles and upcoming engineering milestones.

---

## Development Philosophy
- **Zero-Backend Static First:** Every iteration must run 100% client-side in a browser (deployable on GitHub Pages).
- **Canonical Schema Continuity:** All tools (`index.html`, `plan_digitizer.html`, Excel/DXF importers) communicate through the `.mv3d.json` schema.
- **Verify at Scale:** Every solver or rendering change is tested on both small tutorial models ([simple_split_fan.mv3d.json](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/samples/simple_split_fan.mv3d.json)) and large multi-seam networks ([huge_2seam_multipanel_30x30.xlsx](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/samples/huge_2seam_multipanel_30x30.xlsx)).

---

## Completed Iterations

```mermaid
flowchart LR
    V10["Iteration 1 (v1.0)<br/>3D Studio + Worker Solver<br/>Excel/DXF Importers"] --> V11["Iteration 2 (v1.1)<br/>2D Raster Plan Digitizer<br/>Multi-Seam & Stoppings"]
    V11 --> V12["Iteration 3 (v1.2)<br/>UX Polish, .mv3d.json Interop<br/>& 1,111-Node Benchmark"]
    V12 --> V13["Iteration 4 (v1.3)<br/>Sparse Solver & Timings"]
    V13 --> V14["Iteration 5 (v1.4)<br/>Color Maps & Reports"]
    V14 --> V15["Iteration 6 (v1.5)<br/>CSV Import & Fan Charts"]
    V15 --> V20["Iteration 7 (v2.0)<br/>NVP & Transient Fire/Gas"]
```

### Iteration 1 (v1.0) — Core 3D Studio & Steady-State Solver
- **Deliverables:** [index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html), [index-G0AvIqfp.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/index-G0AvIqfp.js), [solver_worker-CGXXO3Gs.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/solver_worker-CGXXO3Gs.js), [DOCUMENTATION.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DOCUMENTATION.md).
- **Capabilities:**
  - Three.js WebGL2 3D viewport with color-coded airways, animated flow cones, and CAD hit-proxy raycasting.
  - Off-thread Nodal Newton-Raphson Web Worker solver supporting Atkinson resistance, shock loss, regulators, piecewise-linear fan curves, and fixed-flow branches.
  - In-browser Excel (`.xlsx`/`.xls`) and ASCII `.dxf` to `.mv3d.json` converter, Property Inspector, Physics/Solver Settings modal, and 6-step Tutorial Guide.

### Iteration 2 (v1.1) — Raster Mine Plan Digitizer
- **Deliverables:** [plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html), [vendor/xlsx.full.min.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/vendor/xlsx.full.min.js).
- **Capabilities:**
  - Multi-seam/multi-layer 2D canvas with ghost overlays of adjacent seams.
  - 2-point pixel-to-meter scale calibration, click-to-place junctions, drag-to-connect edges, inter-seam shaft/raise connections, stopping leakage modeling, and offline `.xlsx` export.

### Iteration 3 (v1.2) — UX Polish, Round-Trip Interoperability & Stress-Test Mine
- **Deliverables:** [ui-enhancements.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/ui-enhancements.js), [DEVELOPER_GUIDE.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DEVELOPER_GUIDE.md), [huge_2seam_multipanel_30x30.xlsx](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/samples/huge_2seam_multipanel_30x30.xlsx), updates to [plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html) & [index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html).
- **Capabilities:**
  - **Digitizer:** Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), `localStorage` auto-save, Save/Load Project JSON, drag-to-move junctions, inline scale calibration popover & toasts, direction arrows, per-layer image X/Y offsets, keyboard shortcuts, `.mv3d.json` import/export, and 1-click **Send to MineVent3D** handoff.
  - **3D Studio:** Airway search filter, collapsible sidebars, responsive layout, derived **Air Velocity `v`** and **Air Power (kW)** readouts, and cleaner empty-state prompt.
  - **Benchmark Dataset:** 2-seam, 12-panel (`30 m × 30 m` pillars), 1,111-junction, 1,771-branch coal mine workbook.

### Iteration 4 (v1.3) — Rapid Digitization, Hybrid RL Engine, Excel Grid & Solver Diagnostics (Completed)
- **Deliverables:** [js/digitizer_app.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/digitizer_app.js), [js/skeleton_worker.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/skeleton_worker.js), [DESIGN_TUTORIAL.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DESIGN_TUTORIAL.md), updates to [plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html), [index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html), and [ui-enhancements.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/ui-enhancements.js).
- **Capabilities:**
  - **Digitizer CAD & Automation:** Continuous Polyline (`P`) with geometric **Auto-Intersect** (`Alt` bypass for overcasts) and `L#`/`D#` → `L#_D#` nomenclature, 3-point Bord-and-Pillar Panel Stamp (`G`), and Magic Wand (`W`) off-thread raster corridor skeletonizer.
  - **Hybrid Seam Elevation (`RL`) Engine:** Per-junction `rl_locked` control points, Layer Dip Seed, and fault/shaft-isolated `Interpolate Unlocked RLs`.
  - **UI & Multi-Seam Workflow:** Non-overlapping `.canvas-topbar`, collapsible/resizable sidebars, `Space+Drag`/Arrow/Trackpad panning, Right-Click to inspect, manual-only layers with per-layer visibility & ASCII `.dxf` underlays, `Ctrl+Click`/Marquee **Batch Edit**, and **Read-Only `3D View`** wireframe modal.
  - **Bi-Directional Excel Data Table (`T`):** `Junctions`, `Branches`, and `Fans` tabs, vertical resize + Maximize (`⤢`), column sorting (`Z→Y→X`), toggled advanced `Filters`, `Apply to Filtered`, `Recalc 3D Lengths`, lossless `.xlsx` (`layerId`, `rl_locked`), and `Copy TSV` / `Ctrl+V` Paste.
  - **3D Studio Solver Log:** Pre-solve & post-solve diagnostics drawer (`#solver-log-drawer`) flagging missing fans, 1-portal circuits, dead-ends, disconnected islands, stopping-sealed airways, and stagnant branches.

### Iteration 5 (v1.4) — Gemini Browser-MCP AI Harness & Bidirectional Handoff (Completed)
- **Deliverables:** [ai/HARNESS.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ai/HARNESS.md), [js/ai_harness.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/ai_harness.js), updates to [index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html), [plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html), [js/digitizer_app.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/digitizer_app.js), and [assets/ui-enhancements.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/ui-enhancements.js).
- **Capabilities:**
  - **Plain-Text Harness + JS Orchestrator:** Ventilation engineering rules and workspace mode awareness (`studio_readonly` vs `plan_digitizer`) live in [ai/HARNESS.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ai/HARNESS.md); [js/ai_harness.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/ai_harness.js) runs the Gemini Function Calling loop (`gemini-3.5-flash-lite` / `flash` / `pro`, key in `sessionStorage`).
  - **13 Browser-MCP Tools & Safety:** Read/diagnostic tools (`get_network_summary`, `get_solver_diagnostics`, `get_environment_context`, `inspect_junction`, `inspect_branch`, `find_branches`), guarded Plan Digitizer batch edits (`Allow Edits` + `Ctrl+Z` undo), and bidirectional handoff (`open_in_digitizer`, `send_to_studio`).
  - **Observability, Context Export & Self-Improvement:** Collapsible **Show Thoughts** (`thinkingConfig.includeThoughts`), zero-API-key **Get AI Context (.md)** snapshot exporter, cross-tab synced chat (`localStorage`), and `log_harness_feedback` stored in `localStorage['mv3d_ai_feedback_v1']` with an **Advice Log** viewer/exporter modal.
  - **Bidirectional Studio ↔ Digitizer UI & Public-Host Guard:** Separated **Plan Digitizer** (open as-is) and **Edit in Digitizer** (`#btn-open-digitizer`, hands off active Studio network with `Ctrl+Z` restore safety), added public-host guard in `index.html` to suppress the `127.0.0.1:8765` local-network prompt on GitHub Pages, and added Author & Support attribution (`Arpan Halder`, `cil.halder.arpan@gmail.com`).

### Iteration 5.1 (v1.4.1) — Pre-Solve Validator, B&P Samples, Verbose Solver Log & Precision Floor Fix (Completed)
- **Deliverables:** [docs/MODELING_STRATEGIES.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/docs/MODELING_STRATEGIES.md), [docs/AI_SOLVER_LOG_GUIDE.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/docs/AI_SOLVER_LOG_GUIDE.md), 3 B&P sample models in `samples/`, updates to [plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html), [js/digitizer_app.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/digitizer_app.js), [index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html), [assets/solver_worker-CGXXO3Gs.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/solver_worker-CGXXO3Gs.js), [assets/ui-enhancements.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/ui-enhancements.js), and [ai/HARNESS.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ai/HARNESS.md).
- **Capabilities:**
  - **Digitizer Pre-Solve Validator:** Added **Check Network** (`#btn-check-network` + `#check-net-modal`) to catch disconnected joints, dead-end fans, missing portals, and self-loops with click-to-locate navigation.
  - **Practical Modeling Strategies & B&P Samples:** Documented shaft/airlock leakage, goaf fringe matrices, overcasts, and auxiliary duct loops alongside 3 solver-verified bord-and-pillar `.mv3d.json` models.
  - **Modernised Sample Library:** Replaced the hardcoded 6-step Sample 1 overlay with an auto-loading **Sample Library (`samples/`)** dropdown supporting both `.mv3d.json` and `.xlsx` models.
  - **Verbose Solver Log & AI Context:** Added `#chk-log-verbose` and worker telemetry (`trace`, `worst_junction`, `top_residuals`, `branch_resistances`, `fan_operating_points`, `solver_config`) plus `AI_SOLVER_LOG_GUIDE.md` and `HARNESS.md` Section 2.1.
- **Bug Fix & Learning — Float64 `tol` Machine-Epsilon Trap:**
  - *Symptom:* Networks that had already converged by iteration ~20 (`max_res ≈ 3.3e-9 m³/s`) spun to 200 iterations and reported `Did not converge` with `max_residual ≈ 2.8e-12 m³/s`.
  - *Root Cause:* When `localStorage['minevent_physics_settings']` held `tol < ~2.6e-12` (e.g. `1e-12` or `0`), the solver hit the IEEE-754 float64 rounding floor (`~2.6e-12 m³/s` for `~140 m³/s` flows) and could never satisfy `R <= tol`, while the UI log masked the mismatch by reading `#set-tol` (`1e-7`) from the DOM instead of the worker's actual `tol`.
  - *Resolution:* Clamped `tol >= 1e-10` (with `1e-7` fallback) inside `solver_worker-CGXXO3Gs.js` and returned `solver_config` (`tol`, `raw_tol`) so the Verbose Log always reports the exact tolerance enforced by the worker. Recommended **`tol = 1e-7 m³/s`** for large networks (1,000+ junctions at `-1500 Pa` hit a float64 ULP residual floor around `~3.7e-8 m³/s`, making `1e-12` or `1e-10` unreachable).
- **Bug Fix & Learning — Ultra-Low Fan-Drift Resistance 2-Cycle & Zero-Flow Singular Derivative (`huge_2seam_multipanel_30x30.xlsx`):**
  - *Symptom 1:* `MAIN_FAN_DRIFT` (`15 m`, `22 m²`, `k = 0.008` → `R = 2.11e-4`) locked `SURF_UC_FAN` into a 2-cycle oscillation (`max_res = 807 ↔ 973 m³/s`, `max_dP = 3073 ↔ 4233 Pa`).
  - *Symptom 2:* After fixing `MAIN_FAN_DRIFT` (`resistance_override = 0.01`), sealed parallel headings (`H2_C*`) stalled at `max_res = 1.49e-4 m³/s` with `max_dP = 0.0 Pa` because at `Q ≈ 0` the Atkinson derivative $2 R Q \to 0$ was clamped by `Math.max(1e-6, O)` and `sqrt(|ΔP| / R)` amplified float64 ULP quantization (`2.27e-13 Pa` at `-1500 Pa`) into `1.49e-4 m³/s`.
  - *Resolution:* Added a continuous laminar zero-flow linearization for `|ΔP| < 1e-6 * R` (`|Q| < 1e-3 m³/s`) and lowered the Jacobian derivative floor from `1e-6` to `1e-9` in `solver_worker-CGXXO3Gs.js`. `huge_2seam_multipanel_30x30.xlsx` (1,111 junctions, 1,771 branches) now converges in **19 iterations** (`max_res = 4.06e-8 m³/s`, `MAIN_FAN_DRIFT = 349.62 m³/s @ 1754.9 Pa`).

---

## Planned Iteration Cycles

### Iteration 5b (v1.4.1) — Oracle Cloud VM Proxy, Queueing & Central Telemetry
- **Scope:**
  - Move `HARNESS.md` and Gemini API key / rate-limited queue onto an Oracle Cloud VM proxy so proprietary harness rules and API quotas are protected for mass deployment.
  - Forward `log_harness_feedback(...)` suggestions and anonymized diagnostic traces from `localStorage` to the Oracle VM endpoint.

### Iteration 6 (v1.5) — Large-Mine Sparse Solver Performance
- **Problem:** The current solver ([solver_worker-CGXXO3Gs.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/solver_worker-CGXXO3Gs.js)) uses dense $O(N^3)$ Gaussian elimination (`V()`), which slows down significantly on networks with 1,000+ junctions.
- **Scope:**
  - Replace dense matrix assembly/elimination with a **Sparse CSR / Preconditioned Conjugate Gradient** (or sparse Cholesky) solver and display **solve time (ms)** in `#sum-status`.
- **Exit Criteria:** [huge_2seam_multipanel_30x30.xlsx](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/samples/huge_2seam_multipanel_30x30.xlsx) converges to `1e-7 m³/s` in **< 150 ms** inside the Web Worker.

### Iteration 7 (v1.6) — Color Maps, Camera Presets & Survey Reporting
- **Scope:**
  - **Viewport Color-By Switcher:** Color 3D airways by `Airway Type`, `Airflow Q`, `Velocity v`, or `Pressure Drop ΔP` with a dynamic legend scale.
  - **Camera Presets & Survey Export:** Floating **Fit / Top / Front / Iso** buttons, fan operating point summary, and `.csv`/`.xlsx` solved survey export.

### Iteration 8 (v1.7) — Multi-CSV Import & Interactive Fan/Junction Editors
- **Scope:**
  - **From CSV** tab in `#generator-modal` (`Junctions.csv`, `Branches.csv`, `Fans.csv`), **Junctions** list tab in Studio, and interactive 2D Fan Curve plotter.

### Iteration 9 (v2.0) — Thermodynamics, NVP & Transient Fire/Gas Simulation
- **Scope:**
  - **Natural Ventilation Pressure (NVP)** from `temperature_c`, `relative_humidity`, and elevation `z`, plus time-stepped smoke/methane concentration tracking (`fires` array).

---

## Standard Cycle Workflow
For each iteration:
1. **Design & Scope:** Pick 1 focused milestone above; keep `.mv3d.json` backward-compatible.
2. **Implement:** Update source modules/HTML and keep UI controls accessible (`:focus-visible`, `aria-label`).
3. **Verify:**
   - Test small tutorial models (`simple_split_fan.mv3d.json`, `multilevel_mine.mv3d.json`).
   - Stress-test with `huge_2seam_multipanel_30x30.xlsx` (check convergence, residual, and frame rate).
   - Test `plan_digitizer.html` → **Send to MineVent3D** round-trip.
4. **Document:** Update [DOCUMENTATION.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DOCUMENTATION.md), [DEVELOPER_GUIDE.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DEVELOPER_GUIDE.md), and mark the iteration complete in this file.

