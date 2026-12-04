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

