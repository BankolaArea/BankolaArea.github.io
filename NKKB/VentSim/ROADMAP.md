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

---

## Planned Iteration Cycles

### Iteration 5 (v1.4) — Gemini Browser-MCP AI Harness & Oracle VM Telemetry
- **Scope:**
  - **In-Browser Gemini Agentic Harness:** User pastes their own Gemini API key (`sessionStorage`); Gemini connects directly via CORS using **Function Calling (`tools`)** with a **Read-Only / Allow AI Edits** toggle and `Ctrl+Z` undo protection.
  - **Tool Registry:** Query tools (`get_solver_diagnostics`, `inspect_branch`, `list_dead_ends`, `find_blocked_paths`) and guarded edit tools (`update_junction`, `update_branch`, `set_fan_curve`, `connect_junctions`).
  - **Oracle VM Async Telemetry & Self-Improvement Advice:** Optional client-side `POST` logging anonymized diagnostics, tool traces, and agent-generated `log_harness_feedback(...)` optimization suggestions to Oracle Cloud VM.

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

