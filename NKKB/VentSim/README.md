# MineVent3D Studio (Static Web Edition)

100% client-side 3D underground mine ventilation simulator and raster mine plan digitizer—ready for **GitHub Pages** with zero backend or API required.

## Included Tools & Docs
- **`index.html`** — **MineVent3D Studio**: Three.js 3D viewport, Nodal Newton-Raphson Web Worker solver, **Solver Log & Ventilation Diagnostics**, Property Inspector (with Velocity & Air Power), airway search, collapsible sidebars, Physics & Numerical Solver Settings, `.mv3d.json` Excel/DXF generator, **Edit in Digitizer** handoff, and **Gemini AI Assistant**.
- **`plan_digitizer.html`** (powered by `js/digitizer_app.js` & `js/skeleton_worker.js`) — **Raster Mine Plan Digitizer**: Multi-layer raster & ASCII `.dxf` underlay digitizer with Polyline (`P`) + Auto-Intersect (`L#_D#` nomenclature), Bord-and-Pillar Panel Stamp (`G`), Magic Wand corridor skeletonizer (`W`), Hybrid Seam Elevation (`RL`) Engine, Batch `Ctrl+Click`/Marquee editing, Read-Only `3D View` wireframe preview, maximizable bi-directional TSV/Excel Data Table (`Junctions`, `Branches`, `Fans`), and **Gemini AI Assistant** with undoable edits.
- **`ai/HARNESS.md`** & **`js/ai_harness.js`** — **Gemini Browser-MCP AI Harness**: Plain-text Markdown agent rules (`ai/HARNESS.md`) + client-side Gemini Function Calling orchestrator (`gemini-3.5-flash-lite` / `flash` / `pro`), `Show Thoughts` mode, zero-API-key **Get AI Context (.md)** snapshot export, `Allow Edits` guard (`Ctrl+Z`), bidirectional Studio ↔ Digitizer handoff tools, and `localStorage` **Advice Log** (`log_harness_feedback`).
- **`samples/`** — Sample mine networks including `realistic_2seam_bp_30x30.xlsx` (547 junctions, 934 branches, 4-heading pillar trunk + 2 goaf panels), `multi_seam_coal_mine.xlsx`, `huge_2seam_multipanel_30x30.xlsx` (1,111 junctions, 1,771 branches), `simple_split_fan.mv3d.json`, `multilevel_mine.mv3d.json`, and bord-and-pillar strategy models (`bp_shaft_leakage_overcast.mv3d.json`, `bp_goaf_bleeder_leakage.mv3d.json`, `bp_aux_duct_dev_heading.mv3d.json`).
- **`DOCUMENTATION.md`** — Feature reference and Excel upload format specification.
- **`DESIGN_TUTORIAL.md`** — Mine ventilation circuit design, fan attachment, and troubleshooting guide.
- **`MODELING_STRATEGIES.md`** — Practical strategies for modeling shaft/airlock leakage, goaf (gob), overcasts, auxiliary duct loops, regulators, and surface subsidence cracks.
- **`AI_SOLVER_LOG_GUIDE.md`** — AI-context & engineering guide for reading the Solver Log, Newton-Raphson trace, junction residuals, and fan curve bounds.
- **`DEVELOPER_GUIDE.md`** — Full architecture, file map, and solver math reference.
- **`ROADMAP.md`** — Iterative development history and upcoming milestones.

## Deploy to GitHub Pages
1. Copy the entire contents of this folder into the root of your GitHub repository (keep `.nojekyll`).
2. Push to `main`.
3. In your GitHub repository, go to **Settings → Pages → Build and deployment**, set **Source** to **Deploy from a branch**, select `main` / `/ (root)`, and click **Save**.
4. Your app will be live at `https://<your-username>.github.io/<your-repo>/` (and the digitizer at `.../plan_digitizer.html`).

## Local Preview
Serve the folder over any static HTTP server:
```bash
python -m http.server 8080
```
Then open `http://127.0.0.1:8080`.

