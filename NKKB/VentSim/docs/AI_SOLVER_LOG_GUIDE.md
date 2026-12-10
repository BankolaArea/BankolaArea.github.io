# MineVent3D Studio — AI Context Guide: Reading & Diagnosing the Solver Log

This document is designed both as a **reference for engineers** and as **context you can paste into any AI assistant** alongside your **Solver Log** (or **Get AI Context (.md)** export) to diagnose convergence failures, off-curve fans, and mass-balance errors.

---

## 1. How the Solver Works (What the Numbers Mean)
MineVent3D Studio ([solver_worker-CGXXO3Gs.js](../assets/solver_worker-CGXXO3Gs.js)) solves steady-state underground airflow using a **Nodal Newton-Raphson** method:
1. Every underground junction without `is_surface = true` or `fixed_pressure_pa` has an unknown piezometric pressure $P_i$ ($\text{Pa}$).
2. At each iteration, branch flows $Q$ ($\text{m}^3/\text{s}$) are computed from the pressure difference $\Delta P = P_{\text{from}} - P_{\text{to}}$ using Atkinson's law ($\Delta P = R\,|Q|^{n-1} Q$, default $n = 2$) plus any fan curve $P_{\text{fan}}(Q)$.
3. At each underground junction, the **mass-balance residual** is:
   $$r_i = \sum Q_{\text{in}} - \sum Q_{\text{out}}$$
   When $\max_i |r_i| \le \text{tol}$ (default `1e-7 m³/s`), the solver reports **`Converged`**.
4. Each Newton step updates junction pressures by $\Delta P_{\text{step}}$, clamped to $\pm 2000\text{ Pa}$ and scaled by `damping` (default `0.8`).

---

## 2. Reading the Standard Log vs. Verbose Log
In **MineVent3D Studio** (`index.html`), open **Solver Log** and check **Verbose Log** to see full internal solver telemetry.

### Standard Log Tags
- **`[ERROR]`** — Blocking topology or solver failure (missing surface portal, missing `fan_id`, disconnected island, fan on dead-end, or `Did not converge`).
- **`[WARNING]`** — Non-blocking engineering issue (single surface portal, dead-end stubs carrying `0 m³/s`, airways sealed behind stoppings, near-zero flow `< 0.05 m³/s`, or **fan operating off-curve**).
- **`[OK]` / `[INFO]`** — Convergence status, total intake, and stopping leakage summary.

---

## 3. Reading Every Section of `[VERBOSE]` Mode

### A. `[VERBOSE] Physics & Solver Config`
Example:
`mode=atkinson, ρ=1.2, kScale=1, areaExp=3, flowExp=2, maxIter=200, tol=1e-7, damping=0.8`
- **What to check:** If `flowExp` was changed from `2`, or `kScale` / `rho` was altered, branch resistances scale accordingly. If `maxIter` is too small or `damping` is `1.0` on a stiff network, lowering `damping` to `0.4–0.6` often stabilizes oscillations.
- **Why Bigger Networks Should Use `tol = 1e-7` (Not `1e-12`):**
  In IEEE-754 64-bit floating point (`float64`), a junction at `-1500 Pa` has a minimum representable pressure step (`1 ULP`) of $2.27 \times 10^{-13}\text{ Pa}$. Across a low-resistance gallery ($R \approx 0.0027\text{ N}\cdot\text{s}^2/\text{m}^8$), that tiny rounding limit creates a physical residual floor around `~3e-8 m³/s` where `max_dP = 0.0 Pa`. Setting `tol = 1e-12` (or `1e-10`) on a 1,000+ junction mine forces the solver to run all 200 iterations trying to beat machine-epsilon noise even though the network is already solved to 9+ significant digits. Use **`1e-7 m³/s`** (**Settings → Solver → Reset Defaults**).

### B. `[VERBOSE] Solver Summary`
Example:
`engine=JS WebWorker, converged=false, iterations=200, max_residual=5.835e+0 m³/s, worst_junction=UC_FAN_IN (-5.83e+0 m³/s)`
- **`worst_junction`** is the single most important clue when a solve fails: it tells you **which exact node** has the largest mass-balance error ($\Sigma Q \neq 0$). Almost always, a fan branch, high-R stopping, or tiny-R short-circuit connected to `worst_junction` is causing the instability.

### C. `[VERBOSE] Resistance Audit`
Example:
`min R = B_MAIN (4.20e-3) · max R = B_STOP_1 (1.50e+3) N·s²/m⁸`
- **Tiny $R$ (`< 1e-4`):** Usually a very short branch (`length_m` $\approx 0$) or oversized `area_m2`. Near-zero resistance creates huge $\partial Q / \partial P$ sensitivity and can make the Jacobian ill-conditioned.
- **Ultra-Low Fan-Branch $R$ (`< 5e-3`):** A short fan drift or evasee (e.g. `15 m` at `22 m²`, `k = 0.008` → `R = 2.11e-4`) paired with a steep fan curve can lock the Newton-Raphson solver into a **2-cycle oscillation** at the fan junction (`max_dP > 2000 Pa` alternating between two states, e.g. `807` ↔ `973 m³/s`). **Fix:** Set a realistic `resistance_override >= 0.01 N·s²/m⁸` (or `shock_loss_factor`) on the fan branch, or lower Newton damping to `0.25–0.4`.
- **Extreme $R$ (`> 1e4`):** Almost completely blocks flow; if a junction is *only* connected via `R > 1e4` branches, pressure steps there can stall.

### D. `[VERBOSE] Fan Operating Points`
Example:
`B_FAN_DRIFT [FAN_MAIN]: Q=147.46 m³/s, P_fan=1083.9 Pa (curve 0..220, in_range)`
- **`in_range`:** Healthy — the fan is operating inside its defined curve.
- **`above_max`:** **Common cause of non-convergence!** The mine's total resistance is lower than expected, so the fan is pushed past its rightmost curve point (`max_Q`) into linear extrapolation. **Fix:** Extend the fan curve to higher `flow_m3s` (down to `0 Pa`), or check for an unintended short-circuit (missing stopping / open shaft bypass).
- **`below_min`:** The fan is stalled or pushed into reverse flow (`Q < min_Q`). **Fix:** Check if the fan branch direction (`from_junction -> to_junction`) is reversed, or if an airway downstream is blocked by a stopping.

### E. `[VERBOSE] Top Junction Mass-Balance Imbalances (ΣQ)`
Lists up to 6 underground junctions with the largest $|\Sigma Q|$.
- If the solver **converged**, these will all be `< tol` (e.g. `1e-8 m³/s`).
- If it **did not converge**, inspect the listed junctions in the 3D viewport or Plan Digitizer: check their connected branches, `fan_id`, `resistance_override`, and `airway_type`.

### F. `[VERBOSE] Newton-Raphson Trace`
Example:
```text
it   1 | max_res= 2.22e+2 | worst=UC_FAN_IN      | max_dP=    0.0 Pa | damp=0.80
it   5 | max_res= 1.41e+1 | worst=UC_FAN_IN      | max_dP=  214.6 Pa | damp=0.80
it  18 | max_res= 8.02e-8 | worst=UC_FAN_IN      | max_dP=    0.0 Pa | damp=0.80
```
How to diagnose the pattern:
1. **Smooth decay (`1e2 → 1e0 → 1e-4 → 1e-8`):** Healthy quadratic/linear Newton convergence.
2. **Oscillating `max_res` + `max_dP = 2000.0 Pa` (hit clamp) + `damp < 0.80`:** The solver is overshooting between iterations (often due to a steep fan curve slope, `above_max` extrapolation, or a `tiny R` branch). **Fix:** Lower **Newton Damping** in **Settings** (`0.4` or `0.5`) and/or fix the off-curve fan.
3. **Plateau (`max_res` stuck at a constant value like `5.83e+0` for 100+ iterations):** Usually an off-curve fan (`above_max`), a `fixed_flow_m3s` branch conflicting with a closed/sealed loop, or a near-singular island.
4. **Slow linear crawl (`max_res` dropping slowly, `iterations = 200`):** Increase **Max Iterations** in **Settings** (e.g. `400–500`).

### G. `[VERBOSE] Top Flows & Top ΔP`
Shows the 5 highest-flow and 5 highest-pressure-drop branches.
- **What to check:** If a single `stopping` or `working` branch has huge `Q` and tiny `ΔP`, you may have a short-circuit. If a `working` branch has huge `ΔP` (e.g. `> 1500 Pa`), check its `area_m2` or `regulator_resistance`.

---

## 4. Using AI to Debug Your Solver Log
1. **In-App AI:** Open the **MineVent3D AI** drawer in `index.html` and ask: *"Why is the solver not converging?"* (The AI automatically reads `solver_log` and `solver_telemetry` via `get_environment_context()`).
2. **External AI (No API Key):** Click **Get AI Context** in the AI drawer to download/copy a `.md` snapshot containing your network summary, diagnostics, settings, and solver telemetry, then paste it along with this guide.

