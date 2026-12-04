# MineVent3D Studio — Network Design & Fan Attachment Tutorial

This guide explains how to design a valid underground mine ventilation circuit, attach main/booster fans properly, model stoppings & regulators, and fix common solver warnings in **MineVent3D Studio** and the **Raster Mine Plan Digitizer**.

---

## 1. Quick Fix for the Most Common Error (`0.00 m³/s`)

If the **Solver Log** reports:
> `[ERROR] Branch MAIN_FAN_CH references fan_id="MAIN_AXIAL_250KW", which is missing from the fans list.`

This means your branch (`MAIN_FAN_CH`) is asking for a fan named `MAIN_AXIAL_250KW`, **but** the `Fans` definition only has the default ID (e.g. `FAN_MAIN`), or no `Fans` sheet/entry was defined.

**How to fix it:**
- **In Plan Digitizer ([plan_digitizer.html](file:///c:/WEBMASTER/BankolaArea.github.io/NKKB/VentSim/plan_digitizer.html)):**
  1. Look at the **Default Main Fan** section at the bottom-right sidebar.
  2. Change **Fan ID** (`#fan-id`) from `FAN_MAIN` to **`MAIN_AXIAL_250KW`** (must match **character-for-character**).
- **In Excel (`.xlsx`):**
  1. Open the **`Fans`** sheet and set the `id` column on all curve rows to **`MAIN_AXIAL_250KW`**.

---

## 2. How to Attach a Fan (3 Ways)

Every fan in MineVent3D has two parts:
1. **A Fan Curve (`id`, `points`)** — pressure rise ($\text{Pa}$) vs. volumetric airflow ($\text{m}^3/\text{s}$).
2. **A Fan Branch (`fan_id`)** — the airway (e.g., fan drift, evasee, or booster airway) where that fan is installed.

### Method A: In the Plan Digitizer (`plan_digitizer.html`)
1. **Create the Fan Drift Branch:**
   - Place a junction just below the upcast shaft collar (e.g. `UC_FAN_IN` at `Z = -10 m`) and a surface portal junction at the collar (`SURF_UC` at `Z = 0 m`, with **Surface Datum `is_surface = TRUE`** checked).
   - Connect `UC_FAN_IN` $\rightarrow$ `SURF_UC` (this direction is critical—see Section 3).
2. **Assign the Fan ID to the Branch:**
   - Click (or right-click) that branch to open it in the right sidebar Inspector (or edit it in **Data Table `T`**).
   - Set **Type** to `exhaust` (or `intake` for a forcing fan).
   - Type **`MAIN_AXIAL_250KW`** into **Fan ID** and click **Update**.
3. **Define the Fan Curve:**
   - In the bottom-right **Default Main Fan** box:
     - **Fan ID:** `MAIN_AXIAL_250KW`
     - **Points (`Q:P`):** `0:2800, 50:2300, 100:1500, 140:500`
   - *(Rule: `Q` values must be strictly increasing from left to right, with at least 2 points.)*

### Method B: In Excel (`.xlsx`) — Supports Multiple Fans
When you need **both a Main Surface Fan and underground Booster Fans**, use the `Fans` sheet in Excel:

| `id` | `name` | `flow_m3s` | `pressure_pa` |
| :--- | :--- | ---: | ---: |
| `MAIN_AXIAL_250KW` | Main Surface Exhaust Fan | 0 | 3200 |
| `MAIN_AXIAL_250KW` | Main Surface Exhaust Fan | 80 | 2800 |
| `MAIN_AXIAL_250KW` | Main Surface Exhaust Fan | 160 | 2000 |
| `MAIN_AXIAL_250KW` | Main Surface Exhaust Fan | 220 | 900 |
| `BOOSTER_W1` | West Panel Booster | 0 | 950 |
| `BOOSTER_W1` | West Panel Booster | 40 | 700 |
| `BOOSTER_W1` | West Panel Booster | 70 | 300 |

Then in the **`Branches`** sheet, set `fan_id` to `MAIN_AXIAL_250KW` on `MAIN_FAN_CH`, and `BOOSTER_W1` on the West Panel booster branch.

### Method C: In `.mv3d.json`
```json
"fans": [
  {
    "id": "MAIN_AXIAL_250KW",
    "name": "Main Surface Exhaust Fan",
    "points": [
      { "flow_m3s": 0.0, "pressure_pa": 3200.0 },
      { "flow_m3s": 80.0, "pressure_pa": 2800.0 },
      { "flow_m3s": 160.0, "pressure_pa": 2000.0 },
      { "flow_m3s": 220.0, "pressure_pa": 900.0 }
    ]
  }
]
```

---

## 3. Fan Direction Rule (`from_junction` $\rightarrow$ `to_junction`)

A fan pushes air **from `from_junction` toward `to_junction`**:
- **Exhaust Main Fan (most coal mines):**
  - `from_junction` = Underground fan drift (`UC_FAN_IN`)
  - `to_junction` = Surface exhaust collar (`SURF_UC`, `is_surface = TRUE`)
- **Forcing Main Fan:**
  - `from_junction` = Surface intake collar (`SURF_DC`, `is_surface = TRUE`)
  - `to_junction` = Underground intake shaft (`DC_IN`)
- **Underground Booster Fan:**
  - `from_junction` $\rightarrow$ `to_junction` aligned with the panel's desired airflow direction.

> **Tip:** In `plan_digitizer.html`, every branch has a **midpoint arrowhead** showing `from_junction` $\rightarrow$ `to_junction`. Always check that the arrow on your fan branch points in the blowing direction!

---

## 4. The 5 Golden Rules of a Solvable Mine Network

```mermaid
flowchart LR
    SDC["SURF_DC<br/>(is_surface=TRUE, 0 Pa)"] -->|"Downcast Shaft"| IN["Panel Intake"]
    IN -->|"Working Face"| RET["Panel Return"]
    IN -.->|"Stopping (R=1200-2500)"| RET
    RET -->|"Upcast Shaft"| FAN["MAIN_FAN_CH<br/>(fan_id=MAIN_AXIAL_250KW)"]
    FAN -->|"Exhaust"| SUC["SURF_UC<br/>(is_surface=TRUE, 0 Pa)"]
```

1. **At Least Two Surface Portals (`is_surface = TRUE`):**
   - You need an intake portal (e.g., `SURF_DC`) and an exhaust portal (e.g., `SURF_UC`) both marked `is_surface = TRUE` (`0 Pa` datum) so air can enter from atmosphere and exhaust back to atmosphere.
2. **No Dead-End Underground Junctions (Degree $\ge 2$):**
   - Every underground junction must have **at least 2 connected branches** (an air path *in* and a path *out*).
   - If the Solver Log warns about dead-end junctions (e.g., `J_L4_24`), either connect that heading's face to the return airway (forming a loop) or delete the unused stub.
3. **Don't Seal Off Working Faces with Stoppings:**
   - Stoppings (`airway_type = "stopping"`, `resistance_override = 1200` to `2500`) belong on **isolation crosscuts** between intake and return headings.
   - Never put a stopping on the **last open crosscut / working face**—leave at least one open `working` path sweeping the face into the return!
4. **Set Realistic Cross-Sectional Areas (`area_m2`) & Friction (`friction_k`):**
   - Main shafts / trunks: `area_m2 = 16–25 m²`, `friction_k = 0.008–0.012`
   - Panel headings (`30 m × 30 m` pillars): `area_m2 = 12–15 m²`, `friction_k = 0.014–0.018`
   - Stoppings: `resistance_override = 800–1200` (older/leaking) or `1500–2500` (well-plastered)
5. **Check Inter-Seam Connections:**
   - In a multi-seam mine, ensure Seam 2 has both an **intake connection** from Seam 1 / Downcast and a **return connection** back to Seam 1 / Upcast.

---

## 5. Quick Solver Log Troubleshooting Table

| Solver Log Warning / Error | Meaning | How to Fix |
| :--- | :--- | :--- |
| `fan_id="X" is missing from fans list` | Branch `fan_id` doesn't match any `id` in `Fans` | Rename `#fan-id` in Digitizer (or `Fans.id` in Excel) to `X` |
| `No surface portal (is_surface = TRUE)` | Solver has no `0 Pa` atmospheric reference | Mark your downcast & upcast surface collars `is_surface = TRUE` |
| `dead-end / isolated underground junction(s)` | Node has only 1 branch (no return path) | Connect the stub into a return airway or delete it |
| `Airway blocked by stoppings/high-R` | All paths to surface pass through stoppings | Replace at least one face crosscut from `stopping` to `working` |
| `near-zero flow airway(s) (< 0.05 m³/s)` | Balanced bridge, dead-end, or extreme `R` | Check `resistance_override`, regulator value, or loop closure |
| `Did not converge` | Numerical instability or disconnected island | Fix disconnected nodes, or increase Max Iterations / lower Damping (`0.5`) in **Settings** |

