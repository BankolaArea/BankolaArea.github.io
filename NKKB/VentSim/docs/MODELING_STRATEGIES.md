# MineVent3D Studio — Practical Mine Ventilation Modeling Strategies

Because MineVent3D's Nodal Newton-Raphson solver ([solver_worker-CGXXO3Gs.js](../assets/solver_worker-CGXXO3Gs.js)) models every branch using Atkinson's law ($\Delta P = R\,|Q|\,Q$, or a custom `resistance_override` / `regulator_resistance` / `fan_id` / `fixed_flow_m3s`), you can represent complex underground features by combining these primitives creatively.

---

## 1. Shaft, Airlock & Pit-Bottom Leakage
In real mines, air short-circuits from the downcast shaft or intake trunk into the upcast shaft or fan drift through **pit-bottom airlocks**, **skip/cage shaft doors**, **surface evasee airlocks**, or **shaft-pillar crosscuts**.

- **How to model it:**
  1. Connect a virtual branch between the intake-side junction (e.g., `DC_BOTTOM` or `DC_COLLAR`) and the return-side junction (e.g., `UC_BOTTOM` or `UC_FAN_IN`).
  2. Set `airway_type = "stopping"` (renders as a thin amber line in 3D).
  3. Set `resistance_override` to match the leakage path's effective resistance:
     - **Leaky pit-bottom airlock / shaft doors:** `100 – 500 N·s²/m⁸`
     - **Well-maintained airlock / concrete stopping:** `800 – 2,500 N·s²/m⁸`
- **Field calibration formula:** If you measure pressure difference $\Delta P$ ($\text{Pa}$) across the airlock and leakage flow $Q$ ($\text{m}^3/\text{s}$):
  $$R = \frac{\Delta P}{Q^2}$$
  Enter that $R$ directly into `resistance_override`.

---

## 2. Goaf (Gob) & Caved Zone Modeling
A caved goaf is not a single gallery—it is a porous, fractured zone where air seeps from higher-pressure intake borders toward lower-pressure return or bleeder airways. Since the solver has no dedicated `goaf` airway type, you can model it using **virtual high-resistance `stopping` (or `other`) branches**:

### Strategy A: Lumped Leakage Bridge (Best for Total Air Loss)
If you only need to capture how much air is lost *through* a sealed panel or goaf:
1. Place 1 or 2 virtual `stopping` branches from the **intake-side** boundary junction(s) to the **return/bleeder-side** junction(s).
2. Calibrate `resistance_override = ΔP / Q²` from your ventilation survey across the panel.

### Strategy B: Goaf Fringe / Bleeder Matrix (Best for Multi-Stopping & Bleeder Flow)
If you want to see pressure distribution and fringe leakage along multiple sealed crosscuts:
1. Keep the perimeter isolation stoppings (`airway_type = "stopping"`, `resistance_override = 800–2500`) along the intake and return gate roads.
2. Add internal diagonal or cross-grid virtual `stopping` branches inside the goaf connecting the inbye side of the perimeter stoppings to the return/bleeder junctions:
   - **Freshly caved edge / loose rubble:** `resistance_override = 50 – 300 N·s²/m⁸`
   - **Partially consolidated goaf:** `resistance_override = 300 – 1,500 N·s²/m⁸`
   - **Tightly consolidated core:** `resistance_override = 1,500 – 5,000+ N·s²/m⁸`
3. Ensure every internal goaf junction has **at least two** connections (intake side → goaf → return/bleeder side) so it does not become a `0 m³/s` dead-end.

> **Engineering Note (Turbulent vs. Laminar Seepage):** The solver defaults to turbulent Atkinson flow ($P = R Q^2$). Deep goaf seepage can be closer to laminar/transitional ($P \propto Q^{1\text{–}1.5}$). Calibrating `resistance_override` at your actual operating $\Delta P$ ensures accurate leakage at that fan duty.

---

## 3. Overcasts / Air Crossings (Zero-Mixing Crossovers)
When an intake airway must cross over or under a return airway without mixing:
- **In `plan_digitizer.html`:** Hold **`Alt`** while drawing a branch across an existing gallery to **bypass Auto-Intersect** so no shared junction is created.
- **In 3D (`Z` / RL):** Give the overcast junction(s) a higher `z` (e.g., `+3 m` to `+5 m` above seam RL) so the 3D view and slant length accurately reflect the ramp up and over the crossing. Add `shock_loss_factor` (e.g., `0.5 – 1.5`) for the abrupt bends.

---

## 4. Regulators, Ventilation Doors & Brattice Curtains
- **Regulator on an active airway:** Keep `airway_type = "return"` (or `"working"`), and set **`regulator_resistance`** (`N·s²/m⁸`) rather than `resistance_override`. That way the solver adds the regulator loss on top of the gallery's Atkinson + shock resistance.
- **Ventilation doors (closed with traffic leakage):** Model as `airway_type = "stopping"` with `resistance_override = 50 – 300` (frequent opening/poor seal) or `300 – 800` (well-sealed double doors).
- **Line brattice / temporary curtains:** Add a higher `friction_k` or `shock_loss_factor` on the face branch, or split the heading into intake/return halves with a leaky `stopping` (`R = 50 – 200`) representing curtain leakage.

---

## 5. Auxiliary Fan & Duct Loops (Blind Development Headings)
In a steady-state network solver, a single dead-end heading (degree 1) always carries `0.00 m³/s`. To model a **blind heading ventilated by an auxiliary fan and duct**:
1. Draw the heading from the outbye junction `J_OUT` to the face `J_FACE` (`airway_type = "working"`, normal gallery area).
2. Draw a **parallel return/duct branch** between `J_OUT` and `J_FACE` with:
   - `area_m2` = duct cross-sectional area (e.g. `0.28 m²` for a `0.6 m` diameter duct, or `0.50 m²` for `0.8 m`).
   - `friction_k` = duct friction (e.g. `0.003 – 0.005`).
   - `fan_id` = your auxiliary fan curve (e.g. `AUX_FAN_30KW`), oriented `J_OUT -> J_FACE` for a **forcing** duct or `J_FACE -> J_OUT` for an **exhausting** duct.
3. Now `J_FACE` has degree 2 and forms a closed loop, so the solver computes the exact face airflow and duct pressure!

---

## 6. Fixed-Quantity Sizing (`fixed_flow_m3s`) for Regulator Design
When planning a new district and you know the **required airflow** (e.g. `25 m³/s`), you can let the solver tell you how much regulator resistance is needed:
1. Set `fixed_flow_m3s = 25` on the district's return/regulator branch (in `.mv3d.json` or via script).
2. Run the solver and inspect the junction pressures across that branch.
3. If the branch shows excess available pressure $\Delta P_{\text{excess}}$, compute the required regulator resistance:
   $$R_{\text{reg}} = \frac{\Delta P_{\text{excess}}}{Q^2}$$
4. Clear `fixed_flow_m3s` and enter $R_{\text{reg}}$ into **`regulator_resistance`** to verify the natural operating point.

---

## 7. Subsidence Cracks, Boreholes & Surface Leakage
To model air leaking through **shallow overburden cracks**, **old outcrop workings**, or **unsealed surface boreholes**:
1. Place a surface junction at `z = 0` with **`is_surface = true`** (`0 Pa` atmospheric datum).
2. Connect it to the nearest underground junction using `airway_type = "stopping"` (or `"shaft"` for a cased borehole) with a calibrated `resistance_override` (e.g. `500 – 5,000 N·s²/m⁸` for subsidence cracks, or actual borehole diameter/length).

---

## 8. Pre-Solver Validation Checklist
Before clicking **Send to MineVent3D** in [plan_digitizer.html](../plan_digitizer.html), click the **Check Network** button in the top toolbar to automatically catch:
- Disconnected joints (`0` branches) or isolated underground islands unreachable from surface portals.
- Missing surface portals (`is_surface = true`) or single-portal circuits.
- Misplaced fans (fan attached to a dead-end, missing/incomplete fan curve, or fan on a `stopping` branch).
- Self-loops or invalid branch dimensions.

---

## 9. Ready-to-Run Bord-and-Pillar Sample Networks
You can import any of these `.mv3d.json` models into **MineVent3D Studio** (`index.html`) or **Plan Digitizer** (`plan_digitizer.html`) to inspect the geometry and solved airflows:

| Sample File | Strategy Demonstrated | Size |
| :--- | :--- | :--- |
| [bp_shaft_leakage_overcast.mv3d.json](../samples/bp_shaft_leakage_overcast.mv3d.json) | 4-heading × 5-crosscut B&P panel (`30 m × 30 m` pillars), pit-bottom & surface airlock leakage, 4 m overcast ramp (`z = -176 m`), and return regulator | 29 junctions, 45 branches |
| [bp_goaf_bleeder_leakage.mv3d.json](../samples/bp_goaf_bleeder_leakage.mv3d.json) | Active B&P development panel + sealed depillaring goaf with perimeter stoppings, internal caved-zone resistance matrix, and surface subsidence crack | 25 junctions, 35 branches |
| [bp_aux_duct_dev_heading.mv3d.json](../samples/bp_aux_duct_dev_heading.mv3d.json) | 4-heading × 4-crosscut B&P panel with haulage door leakage plus forcing & exhausting auxiliary fan + 600 mm duct loops in 60 m blind advance headings | 23 junctions, 35 branches |
| [realistic_2seam_bp_30x30.xlsx](../samples/realistic_2seam_bp_30x30.xlsx) | 2-seam 30 m × 30 m B&P mine with 4-heading pillar trunk (no spider lines), 90° overcast turn-offs, brattice/doors, pit-bottom airlocks, and 2 depillaring goaf panels | 547 junctions, 934 branches |

