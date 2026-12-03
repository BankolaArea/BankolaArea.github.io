# MineVent3D Studio (Static Web Edition)

100% client-side 3D underground mine ventilation simulator and raster mine plan digitizer—ready for **GitHub Pages** with zero backend or API required.

## Included Tools
- **`index.html`** — **MineVent3D Studio**: Three.js 3D viewport, Nodal Newton-Raphson Web Worker solver, Property Inspector, segregated Physics & Numerical Solver Settings, `.mv3d.json` Excel/DXF generator, and on-demand Tutorial Guide.
- **`plan_digitizer.html`** — **Raster Mine Plan Digitizer**: Multi-layer/multi-seam raster plan digitizer with 2-point scale calibration, click-to-place junctions, drag-and-drop edges, inter-seam connections, stopping leakage support, and offline `.xlsx` export.
- **`samples/`** — Sample mine networks including `multi_seam_coal_mine.xlsx` (2-seam, 4-panel coal mine with stopping leakages) and `.mv3d.json` tutorial models.
- **`DOCUMENTATION.md`** — Full feature reference and Excel upload format specification.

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

