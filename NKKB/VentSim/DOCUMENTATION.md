# MineVent3D Studio — Features & Excel Upload Guide

MineVent3D Studio is a 3D underground mine ventilation simulator using a canonical `.mv3d.json` network schema. The Web Studio runs client-side in your browser via a Web Worker (`solver_worker.js`) and Three.js WebGL2 viewport, with no backend required for steady-state simulation or Excel/DXF import.

---

## 1. Features Implemented

### A. 3D Ventilation Viewport (`frontend_ui/js/viewport3d.js`)
- **Color-Coded 3D Airways:**
  - `intake` / `shaft`: Blue (`#38bdf8` / `#0ea5e9`)
  - `working`: Green (`#4ade80`)
  - `return` / `exhaust`: Orange / Red (`#fb923c` / `#f43f5e`)
  - `stopping`: Thin Amber (`#eab308`) for crosscuts with erected stoppings (leakage paths)
  - `other`: Slate (`#94a3b8`)
- **Animated Airflow Direction Cones:** White cones travel along each airway in the solved flow direction at speeds proportional to volumetric flow (`m³/s`).
- **CAD Picking for Narrow Galleries & Stoppings:**
  - Invisible wide hit-proxy tubes make narrow airways and stoppings easy to click without thickening the visual geometry.
  - **Hover Tooltip:** Moving the pointer over an airway highlights it and displays its ID and solved flow (`m³/s`).
  - **Drag-vs-Click Guard:** Orbiting/panning (`>= 5 px` drag) never triggers accidental selection.
  - **Focus 3D:** Double-click any airway in 3D (or click **Focus 3D** in the Property Inspector) to center the camera on it.

### B. Steady-State Network Solver (`frontend_ui/js/solver_worker.js`)
- **Nodal Newton-Raphson Solver:** Balances mass at every underground junction and solves cyclic multi-seam, multi-panel networks.
- **Supported Elements:**
  - Atkinson + shock + regulator resistance, or explicit `resistance_override`
  - Piecewise-linear fan curves (`FanCurve`)
  - Fixed-flow branches (`fixed_flow_m3s`)
  - Stopping leakage branches (`airway_type = "stopping"` with high resistance)

### C. Property Inspector (`frontend_ui/js/app.js`)
- Click any airway in 3D or in the left **Airways (Branches)** list to inspect and edit:
  - `Length (m)`, `Area (m²)`, `Friction Factor k (N·s²/m⁴)`, `Shock Loss Factor X`, `Resistance Override (N·s²/m⁸)`, and `Regulator Resistance (N·s²/m⁸)`.
  - Automatically switches from `Resistance Override` to formula calculation if you edit `Length`, `Area`, `k`, or `X` without editing the override.
  - Displays live **Effective Resistance `R`**, **Solved Airflow `Q` (m³/s)**, and **Pressure Drop `ΔP` (Pa)**.

### D. Segregated Configuration Modal (**Settings**)
1. **Physics & Resistance Tab:**
   - **Standard Atkinson Mode:**
     $$R = \left(\frac{k_{\text{scale}} \cdot k \cdot P \cdot L}{A^m}\right) \cdot \frac{\rho}{\rho_0} + \frac{X \cdot \rho}{2 A^2} + R_{\text{reg}}, \qquad \Delta P = R \cdot |Q|^n$$
     Configurable parameters: **Global `k` Multiplier (`k_scale`)**, **Perimeter Shape Factor `c`** ($P = c\sqrt{A}$), **Area Exponent `m`**, **Flow Exponent `n`**, and **Air Density `ρ` / Reference Density `ρ₀`**.
   - **Custom Empirical Formula Mode:** Enter any JavaScript expression for `R` using `k, P, L, A, rho, X, R_reg, Math` with a built-in **Test Formula** syntax/output checker.
2. **Numerical Solver Tab:**
   - **Max Solver Iterations**, **Mass Balance Tolerance (m³/s)**, and **Newton Damping Factor (0.1 – 1.0)**.
   - Saved automatically to `localStorage`.

### E. `.mv3d.json` Generator & Importers (`frontend_ui/js/client_importers.js`)
- Click **Generate `.mv3d.json`** in the top bar to convert:
  - **Excel (`.xlsx` / `.xls`)** workbooks (includes a **Download Excel Template (`.xlsx`)** button)
  - **ASCII CAD DXF (`.dxf`)** 3D `LINE`, `LWPOLYLINE`, and `POLYLINE` centerlines with configurable endpoint snap tolerance
- Validates graph integrity in-browser, previews the generated JSON, and lets you **Download `.mv3d.json`** or **Upload into MineVent3D & Solve** directly.

### F. On-Demand Tutorial Guide (`frontend_ui/js/tutorial.js`)
- Click **Tutorial Guide** anytime for a 6-step interactive walkthrough with built-in sample mines (hidden from the main toolbar unless opened).

---

## 2. Excel Upload Format (`.xlsx` / `.xls`)

Your Excel workbook must use **SI units** and contain **2 required sheets** (`Junctions`, `Branches`) plus **1 optional sheet** (`Fans`).

> **Tip:** You can download a ready-to-edit starter workbook inside the app via **Generate `.mv3d.json` → Download Excel Template (`.xlsx`)**, or inspect the multi-seam coal mine example at [samples/multi_seam_coal_mine.xlsx](samples/multi_seam_coal_mine.xlsx).

### Sheet 1: `Junctions` (Required)
| Column | Required | Type / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | Yes | String (unique) | Unique junction ID (e.g., `SURF_SHAFT_IN`, `S1_IN_1`). |
| `x` | Yes | Float (m) | Easting / X coordinate. |
| `y` | Yes | Float (m) | Northing / Y coordinate. |
| `z` | Yes | Float (m) | Elevation (negative = underground, e.g. `-120`). |
| `is_surface` | Recommended | Boolean (`TRUE`/`FALSE`, default `FALSE`) | Set `TRUE` for surface portals/collars (`0 Pa` gauge datum). **At least one junction must be `is_surface = TRUE` or have `fixed_pressure_pa`.** |
| `fixed_pressure_pa` | Optional | Float / blank | Optional fixed gauge pressure (Pa) overriding free junction pressure. |
| `temperature_c` | Optional | Float (default `20.0`) | Dry-bulb temperature (°C). |
| `relative_humidity` | Optional | Float `0..1` (default `0.5`) | Relative humidity fraction. |

### Sheet 2: `Branches` (Required)
| Column | Required | Type / Default | Description |
| :--- | :--- | :--- | :--- |
| `id` | Yes | String (unique) | Unique branch/airway ID (e.g., `S1_PN_LONGWALL`, `STOP_S1_XC1`). |
| `from_junction` | Yes | String | Start junction `id` (must exist in `Junctions`). |
| `to_junction` | Yes | String | End junction `id` (must exist in `Junctions`, `!= from_junction`). |
| `length_m` | Optional | Float `> 0` | True aerodynamic length (m). If blank, auto-computed as 3D distance between `from_junction` and `to_junction`. |
| `area_m2` | Optional | Float `> 0` (default `12.0`) | Cross-sectional area (m²). |
| `perimeter_m` | Optional | Float `> 0` / blank | Cross-sectional perimeter (m). If blank, computed as $c\sqrt{A}$ (default $4\sqrt{A}$). |
| `friction_k` | Optional | Float `>= 0` (default `0.012`) | Atkinson friction factor $k$ ($\text{N}\cdot\text{s}^2/\text{m}^4$). |
| `resistance_override` | Optional | Float `>= 0` / blank | Explicit aerodynamic resistance $R$ ($\text{N}\cdot\text{s}^2/\text{m}^8$). If blank, computed from `length_m`, `area_m2`, and `friction_k`. **Use high values (e.g. `800–2500`) for stopping leakage branches.** |
| `shock_loss_factor` | Optional | Float `>= 0` (default `0.0`) | Dimensionless shock loss factor $X$. |
| `regulator_resistance` | Optional | Float `>= 0` (default `0.0`) | Additional regulator resistance ($\text{N}\cdot\text{s}^2/\text{m}^8$). |
| `fan_id` | Optional | String / blank | Fan `id` from the `Fans` sheet if a fan is installed in this branch. |
| `fixed_flow_m3s` | Optional | Float / blank | Fixed airflow ($\text{m}^3/\text{s}$) for fixed-quantity branches. |
| `airway_type` | Optional | String (default `working`) | One of: `intake`, `return`, `working`, `shaft`, `exhaust`, `stopping`, `other`. |

### Sheet 3: `Fans` (Optional)
Each row is one point on a fan's pressure-flow curve. Repeat the same `id` across multiple rows to define the curve:

| Column | Required | Type | Description |
| :--- | :--- | :--- | :--- |
| `id` | Yes | String | Fan curve ID referenced by `Branches.fan_id`. |
| `name` | Optional | String | Display name (defaults to `id`). |
| `flow_m3s` | Yes | Float `>= 0` | Volumetric flow ($\text{m}^3/\text{s}$). Must have at least 2 points per fan with strictly increasing `flow_m3s`. |
| `pressure_pa` | Yes | Float | Fan pressure rise ($\text{Pa}$). |

---

## 3. Modeling Stopping Leakages in Excel
To model crosscuts or old headings where **ventilation stoppings** are erected:
1. Add a row in `Branches` connecting the intake junction to the return junction.
2. Set `airway_type` to `stopping` (renders as a thin amber airway in 3D).
3. Set `resistance_override` to the stopping's leakage resistance (typical ranges: `800–1200` for older/leaking block stoppings, `1500–2500` for well-plastered stoppings).
4. Leave `fan_id` blank—the solver will automatically compute the exact leakage airflow (`m³/s`) driven by the pressure differential across the stopping.

