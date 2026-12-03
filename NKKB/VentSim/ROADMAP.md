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

---

## Planned Iteration Cycles

### Iteration 4 (v1.3) — Large-Mine Solver Performance
- **Problem:** The current solver ([solver_worker-CGXXO3Gs.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/solver_worker-CGXXO3Gs.js)) uses dense $O(N^3)$ Gaussian elimination (`V()`), which slows down significantly on networks with 1,000+ junctions.
- **Scope:**
  - Replace dense matrix assembly/elimination with a **Sparse CSR / Preconditioned Conjugate Gradient** (or sparse Cholesky, since the nodal Jacobian $M$ is symmetric positive semi-definite) solver.
  - Display **solve time (ms)** in `#sum-status` alongside iteration count.
- **Exit Criteria:** [huge_2seam_multipanel_30x30.xlsx](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/samples/huge_2seam_multipanel_30x30.xlsx) converges to `1e-7 m³/s` in **< 150 ms** inside the Web Worker.

### Iteration 5 (v1.4) — Engineering Diagnostics, Color Maps & Reporting
- **Scope:**
  - **Viewport Color-By Switcher:** Color 3D airways by `Airway Type`, `Airflow Q`, `Velocity v`, or `Pressure Drop ΔP` with a dynamic legend scale.
  - **Camera Presets:** Floating **Fit**, **Top (Plan)**, **Front**, and **Isometric** buttons + toggles for flow cones and 3D labels.
  - **Network Diagnostics Panel:** Highlight reversed-flow airways, stagnant/zero-flow dead ends, high-velocity galleries, and each fan's solved operating point (`Q`, `ΔP`, air power).
  - **Export Results:** Download solved `Junctions` + `Branches` ventilation survey as `.csv` or `.xlsx`, and save modified `.mv3d.json` directly from the Studio.

### Iteration 6 (v1.5) — Multi-CSV Import & Interactive Fan/Junction Editors
- **Scope:**
  - Add a **From CSV** tab in `#generator-modal` accepting `Junctions.csv`, `Branches.csv`, and optional `Fans.csv`.
  - Add a **Junctions** tab in the left sidebar and allow editing `is_surface`, `fixed_pressure_pa`, `airway_type`, and `fixed_flow_m3s` in the Property Inspector.
  - Add an interactive 2D **Fan Curve Plotter/Editor** inside the Studio so users can visually inspect the operating point on the fan curve.

### Iteration 7 (v2.0) — Thermodynamics, NVP & Transient Fire/Gas Simulation
- **Scope:**
  - **Natural Ventilation Pressure (NVP):** Use `temperature_c`, `relative_humidity`, and elevation `z` to compute psychrometric air density $\rho$ per branch and thermal buoyancy head.
  - **Contaminant & Fire Simulation:** Activate the `fires` array in `.mv3d.json` for time-stepped smoke/methane concentration tracking and rollback/recirculation visualization in 3D.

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

