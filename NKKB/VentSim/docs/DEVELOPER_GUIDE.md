# MineVent3D Studio — Developer Architecture & Rebuild Guide

This document explains how **MineVent3D Studio** and the **Raster Mine Plan Digitizer** are architected, how every file works, the mathematical solver formulation, data schemas, and UI event flows—in enough detail for an engineer to understand, maintain, or rebuild the entire system from scratch.

---

## 1. High-Level Architecture

MineVent3D Studio is a **100% client-side, zero-backend** static web application designed for GitHub Pages. It consists of two coupled browser applications sharing a canonical `.mv3d.json` schema:

1. **MineVent3D Studio (`index.html`)**: 3D WebGL2 ventilation network visualizer, steady-state Nodal Newton-Raphson solver (running in a dedicated Web Worker), Property Inspector, Physics/Solver configuration, and Excel/DXF-to-`.mv3d.json` converter.
2. **Raster Mine Plan Digitizer (`plan_digitizer.html`)**: 2D HTML5 Canvas CAD/digitizing workspace for tracing multi-seam mine plans over raster images (`.png`, `.jpg`, `.webp`), calibrating scale, connecting inter-seam shafts, importing/editing `.mv3d.json`, exporting `.xlsx`, and handing off networks directly to the 3D Studio.

```mermaid
flowchart LR
    D["plan_digitizer.html<br/>(2D Canvas Digitizer)"] -->|"BroadcastChannel + localStorage<br/>(?handoff=1)"| S["index.html<br/>(MineVent3D Studio)"]
    X["Excel (.xlsx/.xls)<br/>or CAD DXF (.dxf)"] -->|"SheetJS / ASCII DXF Parser<br/>(index-G0AvIqfp.js)"| S
    S -->|"postMessage({type:'solveSteady'})"| W["solver_worker-CGXXO3Gs.js<br/>(Nodal Newton-Raphson)"]
    W -->|"branch_flows_m3s, branch_dp_pa,<br/>junction_pressures_pa"| S
    S -->|"Three.js WebGL2"| V["3D Viewport<br/>(Tubes, Cones, Raycast Pick)"]
```

---

## 2. File-by-File Responsibility Map

| File | Role & Responsibilities |
| :--- | :--- |
| [index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html) | **3D Studio Shell:** Top toolbar (including **Plan Digitizer** and **Edit in Digitizer** `#btn-open-digitizer`), 3-column workspace (`#left-panel`, `.viewport-wrap`, `#right-panel`), `#empty-state`, `.hud-legend`, `#tutorial-card`, `.mv3d.json` Generator modal (`#generator-modal`), Physics/Solver Configuration modal (`#settings-modal`), public-host `127.0.0.1:8765` probe guard, author contact badge, and loads `js/ai_harness.js`. |
| [assets/index-CRteAh_G.css](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/index-CRteAh_G.css) | **3D Studio Stylesheet:** Dark theme CSS variables (`--bg`, `--panel`, `--primary`, `--accent`, `--warn`, `--danger`), 3-column CSS Grid layout, collapsible panel states (`.left-collapsed`, `.right-collapsed`), modals, and `max-width: 960px` responsive breakpoint. |
| [assets/index-G0AvIqfp.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/index-G0AvIqfp.js) | **3D Studio Core Bundle (Vite):** Bundles Three.js (`OrbitControls`, `WebGLRenderer`, raycasting), SheetJS (`xlsx`), the Excel/DXF-to-`.mv3d.json` importers (`gA`, `vA`), graph validator (`ym`), Tutorial Guide state machine, Settings persistence (`localStorage`), and Web Worker solver orchestration. |
| [assets/ui-enhancements.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/ui-enhancements.js) | **Additive 3D Studio UI & Diagnostics Layer:** Runs alongside the Vite bundle without modifying it. Implements sidebar collapse/expand, live `#branch-search` filtering, derived **Air Velocity `v`** & **Air Power (kW)** readouts, bidirectional `mv3d_handoff` (`loadHandoffNetwork` & `window.MV3D_OPEN_IN_DIGITIZER`), `window.MV3D_STUDIO_NET`, `window.MV3D_STUDIO_CONTEXT()` (live settings/selection/solved flows), and the **Solver Log & Ventilation Diagnostics** drawer (`#solver-log-drawer`). |
| [assets/solver_worker-CGXXO3Gs.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/solver_worker-CGXXO3Gs.js) | **Steady-State Network Solver (Web Worker):** Self-contained, zero-dependency Nodal Newton-Raphson solver running off the main UI thread. |
| [plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html) | **2D Plan Digitizer Shell:** Responsive flexbox layout with `.canvas-topbar`, collapsible/resizable sidebars, Data Table drawer (`#sheet-drawer`), Batch Inspector (`#insp-batch`), Read-Only 3D Preview modal (`#preview3d-modal`), and loads `js/ai_harness.js`. |
| [js/digitizer_app.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/digitizer_app.js) | **2D Plan Digitizer Application Logic:** Multi-layer state, raster & ASCII `.dxf` underlays, Polyline (`P`) + Auto-Intersect (`L#_D#`), Stamp Panel (`G`), Magic Wand (`W`), Hybrid RL Engine, Batch `Ctrl+Click`/Marquee editing, Read-Only 3D Wireframe renderer, bi-directional TSV/Excel Data Table (`Junctions`, `Branches`, `Fans`), Studio handoff receiver (`?handoff=1` / `BroadcastChannel`), and `window.MV3D_DIGITIZER` API. |
| [js/skeleton_worker.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/skeleton_worker.js) | **Corridor Skeletonizer Web Worker:** Runs tolerance-bounded 4-connected RGB flood-fill, morphological closing, Zhang-Suen thinning, and Ramer-Douglas-Peucker waypoint vectorization off-thread. |
| [ai/HARNESS.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ai/HARNESS.md) | **AI Agent Harness Prompt:** Plain-text Markdown rules defining `studio_readonly` vs `plan_digitizer` modes, ventilation engineering fundamentals, token-efficient query protocol, `log_harness_feedback` rules, and Author/Support contact (`cil.halder.arpan@gmail.com`). |
| [js/ai_harness.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/ai_harness.js) | **Gemini Browser-MCP Orchestrator:** Floating AI Assistant drawer (`#ai-harness-drawer`), Gemini REST API tool-calling loop (`gemini-3.5-flash-lite` / `flash` / `pro`), `Show Thoughts` (`thinkingConfig.includeThoughts`), 13 MCP-style tools (including `get_environment_context`), zero-API-key **Get AI Context (.md)** snapshot exporter, cross-tab `localStorage` chat sync, and **Advice Log** modal (`#ai-advice-modal`). |
| [vendor/xlsx.full.min.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/vendor/xlsx.full.min.js) | **SheetJS Standalone Library:** Offline `.xlsx` reader/writer used by `plan_digitizer.html`. |
| [samples/](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/samples) | **Sample Networks:** Tutorial JSONs (`simple_split_fan.mv3d.json`, `multilevel_mine.mv3d.json`) and Excel examples (`multi_seam_coal_mine.xlsx`, `huge_2seam_multipanel_30x30.xlsx`). |
| [DOCUMENTATION.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DOCUMENTATION.md) | **User & Excel Schema Reference:** Documents user-facing features and the `Junctions` / `Branches` / `Fans` Excel columns. |
| [DESIGN_TUTORIAL.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/DESIGN_TUTORIAL.md) | **Network Design & Fan Attachment Tutorial:** Step-by-step guide for attaching fans, setting blowing direction, closing loops, and reading Solver Log warnings. |
| [ROADMAP.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ROADMAP.md) | **Iterative Development Roadmap:** Logs completed iterations (`v1.0–v1.3`) and upcoming milestones. |

---

## 3. Canonical Data Model (`.mv3d.json`)

Every importer (Excel, DXF, Plan Digitizer) produces—and the solver consumes—this JSON structure:

```json
{
  "schema_version": "1.0.0",
  "metadata": {
    "name": "Mine Name",
    "air_density_default": 1.2,
    "units": "SI"
  },
  "junctions": [
    {
      "id": "SURF_DC",
      "x": 0.0,
      "y": 0.0,
      "z": 0.0,
      "is_surface": true,
      "fixed_pressure_pa": null,
      "temperature_c": 20.0,
      "relative_humidity": 0.5
    }
  ],
  "branches": [
    {
      "id": "DC_SHAFT",
      "from_junction": "SURF_DC",
      "to_junction": "S1_IN",
      "length_m": 120.0,
      "area_m2": 20.0,
      "perimeter_m": null,
      "friction_k": 0.012,
      "resistance_override": null,
      "shock_loss_factor": 0.0,
      "regulator_resistance": 0.0,
      "fan_id": null,
      "fixed_flow_m3s": null,
      "airway_type": "shaft",
      "visual_waypoints": null
    }
  ],
  "fans": [
    {
      "id": "FAN_MAIN",
      "name": "Main Exhaust Fan",
      "points": [
        { "flow_m3s": 0.0, "pressure_pa": 2400.0 },
        { "flow_m3s": 100.0, "pressure_pa": 1200.0 }
      ]
    }
  ]
}
```

### Coordinate System Convention
- **World / Engineering Space:** `(x, y, z)` in meters; `z` is elevation (`0` = surface, negative = underground).
- **2D Digitizer Canvas (`plan_digitizer.html`):** Canvas Y grows downward, so `x = wx * metersPerPixel` and `y = -wy * metersPerPixel`.
- **3D Three.js Viewport (`index-G0AvIqfp.js`):** Maps mine `(x, y, z)` to Three.js `(x, z, -y)` (standard Y-up 3D space where elevation `z` maps to vertical `Y`).

---

## 4. Steady-State Solver Architecture ([solver_worker-CGXXO3Gs.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/solver_worker-CGXXO3Gs.js))

The solver computes steady-state junction pressures $P_i$ (Pa) and branch volumetric airflows $Q_b$ ($\text{m}^3/\text{s}$) using a **Nodal Newton-Raphson** method.

### 4.1 Branch Aerodynamic Resistance $R_b$
For each branch $b$:
- If `resistance_override` is set:
  $$R_b = \max(10^{-12},\; R_{\text{override}} + R_{\text{reg}})$$
- Otherwise, in **Standard Atkinson Mode**:
  $$P_{\text{perim}} = \text{perimeter\_m} > 0 \;?\; \text{perimeter\_m} : c\sqrt{A}$$
  $$R_b = \left(\frac{k_{\text{scale}} \cdot k \cdot P_{\text{perim}} \cdot L}{A^m}\right)\frac{\rho}{\rho_0} + \frac{X \cdot \rho}{2 A^2} + R_{\text{reg}}$$
  (Defaults: $c = 4$, $k_{\text{scale}} = 1$, $m = 3$, $n = 2$, $\rho = 1.2$, $\rho_0 = 1.2$.)
- In **Custom Formula Mode**, `new Function("k","P","L","A","rho","X","R_reg", "return (" + customExpr + ");")` evaluates $R_b$.

### 4.2 Branch Flow-Pressure Relation
For branch $b$ from junction $u$ to $v$ with $\Delta P_{\text{drive}} = P_u - P_v$:
- **Fixed-flow branch (`fixed_flow_m3s != null`):** $Q_b = Q_{\text{fixed}}$, conductance $\frac{\partial Q_b}{\partial \Delta P} = 0$.
- **Passive branch (no fan):**
  $$Q_b = \text{sign}(\Delta P_{\text{drive}}) \cdot \left(\frac{|\Delta P_{\text{drive}}|}{R_b}\right)^{1/n}$$
- **Fan branch (`fan_id` present):**
  Solves $R_b \cdot \text{sign}(Q_b)|Q_b|^n - P_{\text{fan}}(Q_b) - (P_u - P_v) = 0$ via up to 30 inner 1D Newton iterations (step clamped to $\pm 50\,\text{m}^3/\text{s}$), using piecewise-linear interpolation & linear extrapolation on `fan.points`.

### 4.3 Nodal Mass-Balance Loop
1. **Boundary Conditions:** Junctions with `fixed_pressure_pa != null` are pinned to that pressure; junctions with `is_surface === true` are pinned to `0 Pa`. All remaining $N_{\text{free}}$ junctions are assigned unknown indices `0 .. N_free - 1`.
2. **Jacobian Assembly:** At each outer iteration, for every branch $b = (u, v)$:
   - Compute $Q_b$ and linearized conductance $S_b = \frac{1}{\max(10^{-6},\; n R_b |Q_b|^{n-1} - \text{slope}_{\text{fan}} + 10^{-9})}$.
   - Residual vector $b_{\text{res}}[u] \mathrel{-}= Q_b$, $b_{\text{res}}[v] \mathrel{+}= Q_b$.
   - Jacobian matrix $M[u][u] \mathrel{+}= S_b$, $M[v][v] \mathrel{+}= S_b$, $M[u][v] \mathrel{-}= S_b$, $M[v][u] \mathrel{-}= S_b$.
3. **Convergence Check:** Stop when $\max_i |b_{\text{res}}[i]| \le \text{tol}$ (default `1e-7 m³/s`) or $N_{\text{free}} = 0$.
4. **Linear Solve & Damped Update:** Solve $M \cdot \Delta P = b_{\text{res}}$ via dense Gaussian elimination with partial pivoting (`V()`). Clamp max step to `2000 Pa` scaled by `damping` (default `0.8`) and update $P_u \mathrel{+}= H \cdot \Delta P_u$.

> **Performance Note for Rebuilders:** Because `V()` uses a dense $N_{\text{free}} \times N_{\text{free}}$ matrix (`Array.from({length: N}, () => new Float64Array(N))`), complexity per iteration is $O(N_{\text{free}}^3)$. For networks > 1,000 junctions, replacing `V()` with a sparse CSR/Cholesky or Conjugate Gradient solver is the #1 optimization lever.

---

## 5. Importers & Geometry Pipelines (`assets/index-G0AvIqfp.js`)

### 5.1 Excel Importer (`gA`)
- Reads `.xlsx`/`.xls` via SheetJS (`XLSX.read(buf, { type: 'array' })`).
- Locates `Junctions`, `Branches`, and optional `Fans` sheets (case-insensitive, falling back to sheets 0 and 1).
- Auto-computes `length_m` as 3D Euclidean distance if omitted.
- Groups `Fans` rows by `id` into `{ id, name, points: [{ flow_m3s, pressure_pa }] }`.

### 5.2 ASCII DXF Importer (`vA`)
- Scans the `ENTITIES` section for `LINE`, `LWPOLYLINE`, and `POLYLINE`/`VERTEX`/`SEQEND`.
- Snaps endpoints within `snapTolerance` (default `0.5 m`) to merge shared junctions.
- Stores intermediate polyline vertices in `visual_waypoints` and computes true polyline length.
- Marks the highest-elevation junction(s) (`max(z)` within `snapTolerance`) as `is_surface: true`.

---

## 6. 3D Viewport & Property Inspector Integration

- **Color Coding (`airway_type`):** `intake` (`#38bdf8`), `shaft` (`#0ea5e9`), `working` (`#4ade80`), `return` (`#fb923c`), `exhaust` (`#f43f5e`), `stopping` (`#eab308`), `other` (`#94a3b8`).
- **CAD Picking:** Renders invisible wider hit-proxy cylinders around narrow galleries and stoppings so raycasting is forgiving. Uses a `>= 5 px` drag threshold to distinguish camera orbit/pan from click selection.
- **Flow Animation:** White cone meshes travel along each branch's centerline/waypoints in the solved flow direction at speed proportional to $|Q_b|$.
- **Inspector Auto-Override Logic:** Editing `Length`, `Area`, `Friction k`, or `Shock Loss X` without changing `Resistance Override` automatically clears `resistance_override` to `null` so Atkinson recalculation takes effect on **Apply & Re-Solve**.
- **Additive Enhancements ([ui-enhancements.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/assets/ui-enhancements.js)):** Observes `#branch-list`, `#insp-flow`, and `#insp-dp` via `MutationObserver` to filter branches and compute `v = |Q| / A` and `Power = |Q · ΔP| / 1000` without coupling to internal bundle variables.

---

## 7. Raster Mine Plan Digitizer ([plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html) + [js/digitizer_app.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/digitizer_app.js))

- **State & History:** Central `state` object holding manual `layers` (`id`, `name`, `z`, `visible`, `image`, `dxfLines`, `opacity`, `ox`, `oy`, Dip Seed params), `junctions` (`rl_locked`), `branches` (`galleryTag`, `visual_waypoints`), `fanRows`, `metersPerPixel`, `multiSelected`, `cam`, and 50-deep `undoStack`/`redoStack`. Auto-persists to `localStorage` (`mv3d_digitizer_session_v1`).
- **Interaction Modes:**
  - `junction` (`J`): Click canvas to place a node (`12 px` snap or `10 px` branch T-split).
  - `edge` (`E`): Drag from junction A to junction B (or existing branch to auto-split).
  - `polyline` (`P`): Continuous chain tracing with segment-segment **Auto-Intersect** (`Alt` bypasses for overcasts) and `L#`/`D#` → `L#_D#` junction nomenclature.
  - `panel` (`G`): 3-point Bord-and-Pillar Panel Stamp with live wireframe preview & isolation stoppings.
  - `wand` (`W`): Click inside a raster corridor to trace centerlines off-thread via [js/skeleton_worker.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/skeleton_worker.js) (with inline Blob Worker fallback).
  - `select` (`S`): Click/drag junctions, `Ctrl+Click` or drag-box marquee to batch-select & batch-edit, or **Right-Click** in any mode to inspect.
  - `scale` (`C`): 2-point caliper line + inline `#scale-popover`.
- **Panning & Viewing:** `Space+Drag`, `Arrow` keys, Right/Middle-drag, optional `Trackpad Pan`, resizable/collapsible sidebars, and **Read-Only `3D View`** wireframe modal (`#preview3d-modal`).
- **Data Table (`T`) & Interoperability:**
  - Vertically resizable & maximizable (`⤢`) spreadsheet drawer with **`Junctions`**, **`Branches`**, and **`Fans`** tabs, clickable column sorting (`ID`, `X`, `Y`, `Z`, `Sort Z→Y→X`), toggled advanced `Filters`, `Apply to Filtered`, `Recalc 3D Lengths`, and **Bi-directional TSV `Copy TSV` / `Ctrl+V` Paste**.
  - **Import `.mv3d.json` / `.xlsx`:** Preserves manual layers (no auto-layer creation on `z`) and `rl_locked`.
  - **Export `.xlsx` / `.mv3d.json` / Send to MineVent3D:** Exports lossless `.xlsx` (`layerId`, `rl_locked`, `Fans`), downloads canonical `.mv3d.json`, or posts to `index.html?handoff=1` via `localStorage['mv3d_handoff_network']` + `BroadcastChannel('mv3d_handoff')`.
  - **Receive from Studio (`?handoff=1` / `load_in_digitizer`):** Imports `localStorage['mv3d_digitizer_handoff_network']` via `importMv3dJson()` with `pushHistory()` so `Ctrl+Z` restores any prior digitized plan.

---

## 8. Gemini AI Harness ("Browser-MCP") ([ai/HARNESS.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ai/HARNESS.md) + [js/ai_harness.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/ai_harness.js))

- **Separated Harness & Orchestrator:** Domain instructions live in plain-text [ai/HARNESS.md](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/ai/HARNESS.md) (fetched at runtime with a built-in fallback for `file://`), while [js/ai_harness.js](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/js/ai_harness.js) runs the Gemini Function Calling loop (`callGeminiTurn`, swappable to an Oracle Cloud VM proxy later).
- **Models & Thinking:** Supports `gemini-3.5-flash-lite` (default), `gemini-3.5-flash`, and `gemini-3.5-pro` via `generativelanguage.googleapis.com/v1beta`. Optional **Show Thoughts** (`#ai-show-thoughts`) enables `generationConfig.thinkingConfig.includeThoughts` and renders `part.thought` summaries in collapsible `<details>` blocks.
- **Key & Session Persistence:** User's Gemini API key is stored in `sessionStorage['mv3d_gemini_api_key']`. Chat history (last 40 turns) is synced across Studio and Plan Digitizer tabs via `localStorage['mv3d_ai_chat_history_v1']` and `storage` events.
- **13 Browser-MCP Tools:**
  - *Read / Diagnostics (Studio & Digitizer):* `get_network_summary` (reports `mode`: `studio_readonly` or `plan_digitizer`), `get_solver_diagnostics`, `get_environment_context` (Physics/Solver settings, solved flows/status, Solver Log warnings, active selection, Digitizer layers), `inspect_junction`, `inspect_branch`, `find_branches`.
  - *Guarded Edits (Plan Digitizer only, requires `Allow Edits` + `pushHistory()`):* `update_junctions_batch`, `update_branches_batch`, `set_fan_curve`, `connect_junctions`.
  - *Cross-Page Handoff:* `open_in_digitizer` (Studio → Digitizer) and `send_to_studio` (Digitizer → Studio).
  - *Self-Improvement Advice:* `log_harness_feedback(category, problem, suggestion)` writes to `localStorage['mv3d_ai_feedback_v1']`, viewable/exportable (`.json` / Markdown) in the **Advice Log** modal (`#ai-advice-modal`).
- **Zero-API-Key Context Export (`#ai-context-btn`):** Downloads `minevent3d_ai_context.md` (and copies to clipboard) with a software/engineering primer, Author/Support contact, solver settings, diagnostics, key network tables, and recent chat trace for pasting into any external Chat AI.
- **Public-Host Local Network Guard ([index.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/index.html)):** Skips the `http://127.0.0.1:8765` desktop solver health-check when running on public domains (e.g., `github.io`) so Chrome/Edge does not show the *"wants to access other apps and services on this device"* permission prompt, while preserving local detection on `localhost`/`127.0.0.1`.

