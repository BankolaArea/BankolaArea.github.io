// Additive UI enhancements for MineVent3D Studio
(function () {
  const workspace = document.querySelector('.workspace');
  const leftPanel = document.getElementById('left-panel');
  const rightPanel = document.getElementById('right-panel');
  const btnCollapseLeft = document.getElementById('btn-collapse-left');
  const btnCollapseRight = document.getElementById('btn-collapse-right');
  const btnExpandLeft = document.getElementById('btn-expand-left');
  const btnExpandRight = document.getElementById('btn-expand-right');

  function triggerResize() {
    window.dispatchEvent(new Event('resize'));
  }

  function setLeftCollapsed(collapsed) {
    workspace.classList.toggle('left-collapsed', collapsed);
    btnExpandLeft.classList.toggle('hidden', !collapsed);
    setTimeout(triggerResize, 20);
  }

  function setRightCollapsed(collapsed) {
    workspace.classList.toggle('right-collapsed', collapsed);
    btnExpandRight.classList.toggle('hidden', !collapsed);
    setTimeout(triggerResize, 20);
  }

  btnCollapseLeft?.addEventListener('click', () => setLeftCollapsed(true));
  btnExpandLeft?.addEventListener('click', () => setLeftCollapsed(false));
  btnCollapseRight?.addEventListener('click', () => setRightCollapsed(true));
  btnExpandRight?.addEventListener('click', () => setRightCollapsed(false));

  // Branch search filter & live count
  const branchSearch = document.getElementById('branch-search');
  const branchList = document.getElementById('branch-list');
  const countBadge = document.getElementById('branch-count-badge');

  function applyBranchFilter() {
    if (!branchList) return;
    const q = (branchSearch?.value || '').trim().toLowerCase();
    const items = branchList.querySelectorAll('li');
    let visible = 0;
    items.forEach(li => {
      const text = li.textContent.toLowerCase();
      const match = !q || text.includes(q);
      li.style.display = match ? '' : 'none';
      if (match) visible++;
    });
    if (countBadge) {
      countBadge.textContent = q ? `${visible} / ${items.length}` : `${items.length}`;
    }
  }

  branchSearch?.addEventListener('input', applyBranchFilter);
  if (branchList) {
    new MutationObserver(applyBranchFilter).observe(branchList, { childList: true });
  }

  // Derived Velocity & Air Power in Property Inspector
  const inspFlow = document.getElementById('insp-flow');
  const inspDp = document.getElementById('insp-dp');
  const inspArea = document.getElementById('insp-area');
  const inspVelocity = document.getElementById('insp-velocity');
  const inspPower = document.getElementById('insp-power');

  function updateDerivedMetrics() {
    if (!inspVelocity || !inspPower) return;
    const qVal = parseFloat(inspFlow?.textContent);
    const dpVal = parseFloat(inspDp?.textContent);
    const aVal = parseFloat(inspArea?.value);
    if (Number.isFinite(qVal) && Number.isFinite(aVal) && aVal > 0) {
      inspVelocity.textContent = `${(Math.abs(qVal) / aVal).toFixed(2)} m/s`;
    } else {
      inspVelocity.textContent = '—';
    }
    if (Number.isFinite(qVal) && Number.isFinite(dpVal)) {
      inspPower.textContent = `${(Math.abs(qVal * dpVal) / 1000).toFixed(2)} kW`;
    } else {
      inspPower.textContent = '—';
    }
  }

  if (inspFlow) new MutationObserver(updateDerivedMetrics).observe(inspFlow, { childList: true, characterData: true, subtree: true });
  if (inspDp) new MutationObserver(updateDerivedMetrics).observe(inspDp, { childList: true, characterData: true, subtree: true });
  inspArea?.addEventListener('input', updateDerivedMetrics);

  // Handoff receiver from Raster Mine Plan Digitizer
  function loadHandoffNetwork(networkObj) {
    const fileInput = document.getElementById('file-input');
    if (!fileInput || !networkObj) return;
    const file = new File([JSON.stringify(networkObj, null, 2)], 'digitized_mine_network.mv3d.json', { type: 'application/json' });
    const dt = new DataTransfer();
    dt.items.add(file);
    fileInput.files = dt.files;
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    setTimeout(() => {
      document.getElementById('btn-solve')?.click();
    }, 250);
  }

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('handoff') === '1') {
      const raw = localStorage.getItem('mv3d_handoff_network');
      if (raw) {
        const net = JSON.parse(raw);
        setTimeout(() => loadHandoffNetwork(net), 150);
      }
    }
    const bc = new BroadcastChannel('mv3d_handoff');
    bc.addEventListener('message', ev => {
      if (ev.data?.type === 'load_network' && ev.data.network) {
        loadHandoffNetwork(ev.data.network);
      }
    });
  } catch {}

  // Reverse handoff: Studio -> Raster Mine Plan Digitizer
  window.MV3D_OPEN_IN_DIGITIZER = function openInDigitizer() {
    const net = window.MV3D_STUDIO_NET;
    if (!net || !Array.isArray(net.junctions) || net.junctions.length === 0) {
      return { error: 'No active Studio network loaded. Load or generate a .mv3d.json first.' };
    }
    try {
      localStorage.setItem('mv3d_digitizer_handoff_network', JSON.stringify(net));
      const bc = new BroadcastChannel('mv3d_handoff');
      bc.postMessage({ type: 'load_in_digitizer', network: net });
      bc.close();
    } catch {}
    window.open('./plan_digitizer.html?handoff=1', '_blank');
    return { ok: true, handedOff: true, junctions: net.junctions.length, branches: (net.branches || []).length };
  };
  document.getElementById('btn-open-digitizer')?.addEventListener('click', () => {
    const res = window.MV3D_OPEN_IN_DIGITIZER();
    if (res?.error) alert(res.error);
  });

  // Solver Log & Ventilation Network Diagnostics
  let lastLoadedNetwork = null;
  const logDrawer = document.getElementById('solver-log-drawer');
  const logBody = document.getElementById('solver-log-body');
  const logBadge = document.getElementById('log-badge');
  const logSummaryPill = document.getElementById('log-summary-pill');
  const btnSolverLog = document.getElementById('btn-solver-log');

  function toggleLogDrawer(forceOpen) {
    if (!logDrawer) return;
    const open = forceOpen !== undefined ? forceOpen : logDrawer.classList.contains('hidden');
    logDrawer.classList.toggle('hidden', !open);
    btnSolverLog?.classList.toggle('active', open);
  }

  btnSolverLog?.addEventListener('click', () => toggleLogDrawer());
  document.getElementById('btn-log-close')?.addEventListener('click', () => toggleLogDrawer(false));
  document.getElementById('btn-log-clear')?.addEventListener('click', () => {
    if (logBody) logBody.innerHTML = '';
    if (logBadge) { logBadge.textContent = '0'; logBadge.className = 'badge hidden'; }
    if (logSummaryPill) logSummaryPill.textContent = 'Cleared';
  });

  const copyLogBtn = document.getElementById('btn-log-copy');
  copyLogBtn?.addEventListener('click', async () => {
    const entries = Array.from(document.querySelectorAll('#solver-log-body .log-entry'));
    const text = entries.map(el => el.innerText.trim()).filter(Boolean).join('\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    const prev = copyLogBtn.textContent;
    copyLogBtn.textContent = 'Copied!';
    setTimeout(() => { copyLogBtn.textContent = prev; }, 1400);
  });

  const chkLogVerbose = document.getElementById('chk-log-verbose');
  if (chkLogVerbose) {
    chkLogVerbose.checked = localStorage.getItem('mv3d_log_verbose') === '1';
    chkLogVerbose.addEventListener('change', () => {
      localStorage.setItem('mv3d_log_verbose', chkLogVerbose.checked ? '1' : '0');
      runNetworkDiagnostics();
    });
  }
  window.addEventListener('mv3d:solver-done', () => {
    setTimeout(() => runNetworkDiagnostics(), 30);
  });

  function renderDiagnostics(entries) {
    if (!logBody) return;
    logBody.innerHTML = '';
    let errs = 0, warns = 0;
    for (const item of entries) {
      if (item.level === 'err') errs++;
      if (item.level === 'warn') warns++;
      const div = document.createElement('div');
      div.className = `log-entry ${item.level}`;
      const tag = item.level === 'err' ? '[ERROR]' : item.level === 'warn' ? '[WARNING]' : item.level === 'ok' ? '[OK]' : '[INFO]';
      div.innerHTML = `<strong>${tag}</strong> ${item.msg}`;
      logBody.appendChild(div);
    }
    const totalIssues = errs + warns;
    if (logBadge) {
      logBadge.textContent = String(totalIssues);
      logBadge.classList.toggle('hidden', totalIssues === 0);
      logBadge.classList.toggle('log-badge-err', errs > 0);
      logBadge.classList.toggle('log-badge-warn', errs === 0 && warns > 0);
    }
    if (logSummaryPill) {
      logSummaryPill.textContent = errs ? `${errs} error(s), ${warns} warning(s)` : warns ? `${warns} warning(s)` : 'Healthy';
    }
    if (errs > 0) toggleLogDrawer(true);
  }

  function runNetworkDiagnostics(solvedStatusText) {
    const entries = [];
    const net = lastLoadedNetwork;
    const status = solvedStatusText ?? (document.getElementById('sum-status')?.textContent || '');
    const verbose = Boolean(chkLogVerbose?.checked);
    const lastSolve = window.__MV3D_LAST_SOLVE__ || null;
    const solveRes = lastSolve?.ok ? lastSolve.result : null;

    if (lastSolve && !lastSolve.ok && lastSolve.error) {
      entries.push({ level: 'err', msg: `Worker exception: <code>${lastSolve.error}</code>` });
    }

    if (status.startsWith('Error:') || status.includes('Did not converge')) {
      entries.push({ level: 'err', msg: `Solver reported: <b>${status}</b>. Check disconnected loops, missing surface datum, or adjust Max Iterations / Newton Damping in Settings.` });
    } else if (status.startsWith('Converged')) {
      const intake = document.getElementById('sum-intake')?.textContent || '—';
      entries.push({ level: 'ok', msg: `Solver <b>${status}</b> · Total Intake: <b>${intake}</b>.` });
    }

    if (net && Array.isArray(net.junctions) && Array.isArray(net.branches)) {
      const js = net.junctions;
      const bs = net.branches;
      const fans = Array.isArray(net.fans) ? net.fans : [];
      const fanMap = new Map(fans.map(f => [f.id, f]));
      const jMap = new Map(js.map(j => [j.id, j]));

      const datums = js.filter(j => j.is_surface || (j.fixed_pressure_pa !== null && j.fixed_pressure_pa !== undefined));
      if (datums.length === 0) {
        entries.push({ level: 'err', msg: 'No surface portal (<code>is_surface = TRUE</code>) or <code>fixed_pressure_pa</code> datum found — solver has no 0 Pa reference.' });
      } else if (datums.length === 1 && fixedFlowBranches.length === 0) {
        entries.push({ level: 'err', msg: `<b>Only 1 surface portal (<code>${datums[0].id}</code>) is marked <code>is_surface = TRUE</code>!</b> A mine circuit needs at least 2 surface portals (Intake + Exhaust) or a closed underground loop with the fan, otherwise air has nowhere to exit and all flows become 0 m³/s.` });
      }

      const fanBranches = bs.filter(b => (b.fan_id || '').trim());
      const fixedFlowBranches = bs.filter(b => b.fixed_flow_m3s !== null && b.fixed_flow_m3s !== undefined);
      const distinctFixedP = new Set(datums.map(j => j.fixed_pressure_pa ?? 0));
      if (fanBranches.length === 0 && fixedFlowBranches.length === 0 && distinctFixedP.size < 2) {
        entries.push({ level: 'err', msg: '<b>No fan attached!</b> No branch has a <code>fan_id</code> (or fixed flow / pressure difference), so airflow will be 0 m³/s everywhere.' });
      }

      for (const b of fanBranches) {
        const f = fanMap.get(b.fan_id);
        const pts = f?.points || f?.curve || [];
        if (!f) {
          entries.push({ level: 'err', msg: `Branch <code>${b.id}</code> references <code>fan_id="${b.fan_id}"</code>, which is missing from the <code>fans</code> list.` });
        } else if (pts.length < 2) {
          entries.push({ level: 'err', msg: `Fan <code>${b.fan_id}</code> on branch <code>${b.id}</code> has fewer than 2 pressure-flow curve points.` });
        }
      }

      const adj = new Map(js.map(j => [j.id, []]));
      const openAdj = new Map(js.map(j => [j.id, []]));
      for (const b of bs) {
        if (!jMap.has(b.from_junction) || !jMap.has(b.to_junction)) {
          entries.push({ level: 'err', msg: `Branch <code>${b.id}</code> references missing junction (<code>${b.from_junction}</code> &rarr; <code>${b.to_junction}</code>).` });
          continue;
        }
        if (b.from_junction === b.to_junction) {
          entries.push({ level: 'warn', msg: `Branch <code>${b.id}</code> is a self-loop (<code>${b.from_junction}</code>).` });
        }
        adj.get(b.from_junction).push(b.to_junction);
        adj.get(b.to_junction).push(b.from_junction);
        const isHighR = b.airway_type === 'stopping' || (b.resistance_override != null && b.resistance_override >= 500);
        if (!isHighR) {
          openAdj.get(b.from_junction).push(b.to_junction);
          openAdj.get(b.to_junction).push(b.from_junction);
        }
      }

      const deadEnds = js.filter(j => !j.is_surface && j.fixed_pressure_pa == null && (adj.get(j.id)?.length || 0) <= 1);
      if (deadEnds.length > 0) {
        const sample = deadEnds.slice(0, 6).map(j => j.id).join(', ') + (deadEnds.length > 6 ? ` (+${deadEnds.length - 6} more)` : '');
        entries.push({ level: 'warn', msg: `<b>${deadEnds.length} dead-end / isolated underground junction(s)</b> (degree &le; 1): <code>${sample}</code>. Connected branches have no return path and will carry 0 m³/s.` });
      }
      const deadIdSet = new Set(deadEnds.map(j => j.id));
      for (const fb of fanBranches) {
        if (deadIdSet.has(fb.from_junction) || deadIdSet.has(fb.to_junction)) {
          entries.push({ level: 'err', msg: `<b>Fan branch <code>${fb.id}</code> is connected to a dead-end!</b> Mark its surface collar (<code>${fb.to_junction}</code>) as <code>is_surface = TRUE</code> or connect it into a closed loop.` });
        }
      }

      if (datums.length > 0) {
        const reach = new Set(datums.map(d => d.id));
        const q = [...reach];
        while (q.length) {
          const cur = q.shift();
          for (const nxt of adj.get(cur) || []) {
            if (!reach.has(nxt)) { reach.add(nxt); q.push(nxt); }
          }
        }
        const unreach = js.filter(j => !reach.has(j.id));
        if (unreach.length > 0) {
          entries.push({ level: 'err', msg: `<b>Disconnected sub-network:</b> ${unreach.length} junction(s) (e.g. <code>${unreach[0].id}</code>) cannot reach any surface portal.` });
        }

        // Check airways completely sealed behind stoppings (no open non-stopping path to surface)
        const openReach = new Set(datums.map(d => d.id));
        const oq = [...openReach];
        while (oq.length) {
          const cur = oq.shift();
          for (const nxt of openAdj.get(cur) || []) {
            if (!openReach.has(nxt)) { openReach.add(nxt); oq.push(nxt); }
          }
        }
        const blockedByStop = js.filter(j => reach.has(j.id) && !openReach.has(j.id));
        if (blockedByStop.length > 0) {
          const sample = blockedByStop.slice(0, 6).map(j => j.id).join(', ') + (blockedByStop.length > 6 ? ` (+${blockedByStop.length - 6} more)` : '');
          entries.push({ level: 'warn', msg: `<b>Airway blocked by stoppings/high-R:</b> ${blockedByStop.length} junction(s) (<code>${sample}</code>) have no open non-stopping path to surface — check if stoppings sealed off a panel or return.` });
        }
      }

      // Post-solve flow inspection from #branch-list
      if (status.startsWith('Converged') && branchList) {
        const bTypeMap = new Map(bs.map(b => [b.id, b.airway_type]));
        const stagnant = [];
        let stopLeak = 0, stopCount = 0;
        branchList.querySelectorAll('li').forEach(li => {
          const spans = li.querySelectorAll('span');
          if (spans.length < 2) return;
          const bid = spans[0].textContent.trim();
          const qMatch = spans[1].textContent.match(/(-?\d+(?:\.\d+)?)\s*m/);
          if (!qMatch) return;
          const qVal = Math.abs(parseFloat(qMatch[1]));
          const bType = bTypeMap.get(bid) || '';
          if (bType === 'stopping') { stopLeak += qVal; stopCount++; }
          else if (qVal < 0.05) stagnant.push(bid);
        });
        if (stagnant.length > 0) {
          const sample = stagnant.slice(0, 8).join(', ') + (stagnant.length > 8 ? ` (+${stagnant.length - 8} more)` : '');
          entries.push({ level: 'warn', msg: `<b>${stagnant.length} near-zero flow airway(s) (&lt; 0.05 m³/s):</b> <code>${sample}</code>. Check for dead ends, balanced bridges, or blocking stoppings.` });
        }
        if (stopCount > 0) {
          entries.push({ level: 'info', msg: `Stopping leakage across ${stopCount} stopping(s): <b>${stopLeak.toFixed(2)} m³/s</b> total.` });
        }
      }
    }

    // Off-curve fan check & stiff fan-branch / oscillation warnings (always active)
    if (solveRes?.fan_operating_points?.length) {
      for (const fop of solveRes.fan_operating_points) {
        if (fop.status === 'below_min' || fop.status === 'above_max') {
          entries.push({
            level: 'warn',
            msg: `<b>Fan off-curve (${fop.status === 'above_max' ? 'above max Q' : 'below min Q / stall'}):</b> <code>${fop.branch_id}</code> (${fop.fan_id}) is operating at <b>${fop.flow_m3s.toFixed(2)} m³/s</b>, outside curve [${fop.curve_min_q} .. ${fop.curve_max_q}] m³/s.`,
          });
        }
        const fanR = solveRes.branch_resistances?.[fop.branch_id];
        if (fanR != null && fanR < 5e-3) {
          entries.push({
            level: 'warn',
            msg: `<b>Ultra-low fan branch resistance:</b> <code>${fop.branch_id}</code> has R = <code>${fanR.toExponential(2)} N·s²/m⁸</code> (&lt; 5e-3), which can cause Newton-Raphson 2-cycle oscillation. Set <code>resistance_override &ge; 0.01</code> or add shock loss.`,
          });
        }
      }
    }
    if (solveRes && !solveRes.converged && solveRes.trace?.length >= 4) {
      const tail = solveRes.trace.slice(-6);
      const clampingSteps = tail.filter(t => t.max_dp_step >= 2000).length;
      if (clampingSteps >= 3 && solveRes.worst_junction) {
        entries.push({
          level: 'warn',
          msg: `<b>Newton-Raphson oscillation detected at <code>${solveRes.worst_junction.id}</code>:</b> step size hit the 2000 Pa clamp ${clampingSteps} times in the last ${tail.length} checkpoints. Lower <b>Newton Damping</b> (0.25–0.4) in Settings or increase resistance on the attached fan branch.`,
        });
      }
    }

    // Verbose Solver Diagnostics (Newton-Raphson trace, residuals, R audit, top flows/ΔP)
    if (verbose) {
      const gVal = id => document.getElementById(id)?.value ?? '—';
      const sc = solveRes?.solver_config;
      entries.push({
        level: 'info',
        msg: sc
          ? `<b>[VERBOSE] Physics &amp; Solver Config (Worker):</b> mode=<code>${sc.formulaMode}</code>, &rho;=${sc.rho}, kScale=${sc.kScale}, areaExp=${sc.areaExp}, flowExp=${sc.flowExp}, maxIter=${sc.maxIterations}, tol=${sc.tol}${sc.raw_tol !== sc.tol ? ` (clamped from ${sc.raw_tol})` : ''}, damping=${sc.damping}.`
          : `<b>[VERBOSE] Physics &amp; Solver Config:</b> mode=<code>${gVal('set-formula-mode')}</code>, &rho;=${gVal('set-rho')}, kScale=${gVal('set-k-scale')}, areaExp=${gVal('set-area-exp')}, flowExp=${gVal('set-flow-exp')}, maxIter=${gVal('set-max-iter')}, tol=${gVal('set-tol')}, damping=${gVal('set-damping')}.`,
      });

      if (solveRes) {
        entries.push({
          level: solveRes.converged ? 'ok' : 'err',
          msg: `<b>[VERBOSE] Solver Summary:</b> engine=<code>${solveRes.engine}</code>, converged=<b>${solveRes.converged}</b>, iterations=<b>${solveRes.iterations}</b>, max_residual=<code>${Number(solveRes.max_residual).toExponential(3)} m³/s</code>${solveRes.worst_junction ? `, worst_junction=<code>${solveRes.worst_junction.id}</code> (${Number(solveRes.worst_junction.residual_m3s).toExponential(2)} m³/s)` : ''}.`,
        });

        // 1. Branch Resistance Audit
        if (solveRes.branch_resistances) {
          const rEntries = Object.entries(solveRes.branch_resistances).sort((a, b) => a[1] - b[1]);
          if (rEntries.length) {
            const rMin = rEntries[0], rMax = rEntries[rEntries.length - 1];
            const tinyR = rEntries.filter(([, r]) => r < 1e-4).map(([id, r]) => `${id}:${r.toExponential(1)}`);
            const hugeR = rEntries.filter(([, r]) => r > 1e4).map(([id, r]) => `${id}:${r.toFixed(0)}`);
            entries.push({
              level: 'info',
              msg: `<b>[VERBOSE] Resistance Audit (${rEntries.length} branches):</b> min R = <code>${rMin[0]} (${rMin[1].toExponential(2)})</code> · max R = <code>${rMax[0]} (${rMax[1].toFixed(2)})</code> N·s²/m⁸.`
                + (tinyR.length ? `<br/>&nbsp;&nbsp;Tiny R (&lt;1e-4): <code>${tinyR.slice(0, 8).join(', ')}</code>` : '')
                + (hugeR.length ? `<br/>&nbsp;&nbsp;Extreme R (&gt;1e4): <code>${hugeR.slice(0, 8).join(', ')}</code>` : ''),
            });
          }
        }

        // 2. Fan Operating Points
        if (solveRes.fan_operating_points?.length) {
          const lines = solveRes.fan_operating_points.map(f =>
            `<code>${f.branch_id}</code> [${f.fan_id}]: Q=<b>${f.flow_m3s.toFixed(2)} m³/s</b>, P_fan=<b>${f.fan_pressure_pa.toFixed(1)} Pa</b>` +
            (f.curve_min_q != null ? ` (curve ${f.curve_min_q}..${f.curve_max_q}, <b>${f.status}</b>)` : ` (${f.status})`)
          );
          entries.push({ level: 'info', msg: `<b>[VERBOSE] Fan Operating Points:</b><br/>&nbsp;&nbsp;${lines.join('<br/>&nbsp;&nbsp;')}` });
        }

        // 3. Top Junction Mass-Balance Residuals
        if (solveRes.top_residuals?.length) {
          const nonZero = solveRes.top_residuals.filter(x => Math.abs(x.residual_m3s) > 1e-9);
          if (nonZero.length) {
            const resList = nonZero.slice(0, 6).map(x => `<code>${x.id}</code>: ${x.residual_m3s >= 0 ? '+' : ''}${x.residual_m3s.toExponential(2)} m³/s`);
            entries.push({
              level: solveRes.converged ? 'info' : 'warn',
              msg: `<b>[VERBOSE] Top Junction Mass-Balance Imbalances (&Sigma;Q):</b> ${resList.join(' · ')}`,
            });
          }
        }

        // 4. Newton-Raphson Iteration Trace
        if (solveRes.trace?.length) {
          const rows = solveRes.trace.map(t =>
            `it ${String(t.iter).padStart(3, ' ')} | max_res=${t.max_residual.toExponential(2).padStart(9, ' ')} | worst=${(t.worst_junction || '-').padEnd(14, ' ')} | max_dP=${t.max_dp_step.toFixed(1).padStart(7, ' ')} Pa | damp=${t.damping_applied.toFixed(2)}`
          );
          entries.push({
            level: 'info',
            msg: `<b>[VERBOSE] Newton-Raphson Trace (${solveRes.trace.length} checkpoints):</b><pre style="margin:4px 0 0; font-size:10.5px; line-height:1.35; overflow-x:auto; color:#c9d1d9;">${rows.join('\n')}</pre>`,
          });
        }

        // 5. Top Pressure Drops & Highest Flows
        if (solveRes.branch_flows_m3s && solveRes.branch_dp_pa) {
          const topQ = Object.entries(solveRes.branch_flows_m3s)
            .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
            .slice(0, 5)
            .map(([id, q]) => `<code>${id}</code>=${q.toFixed(2)} m³/s`);
          const topDp = Object.entries(solveRes.branch_dp_pa)
            .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
            .slice(0, 5)
            .map(([id, dp]) => `<code>${id}</code>=${dp.toFixed(1)} Pa`);
          entries.push({
            level: 'info',
            msg: `<b>[VERBOSE] Top Flows:</b> ${topQ.join(', ')}<br/><b>[VERBOSE] Top &Delta;P:</b> ${topDp.join(', ')}`,
          });
        }
      } else {
        entries.push({ level: 'info', msg: '<b>[VERBOSE]</b> No WebWorker solve telemetry captured yet — click <b>Solve Airflow</b> to populate iteration trace and junction residuals.' });
      }
    }

    if (!entries.length) {
      entries.push({ level: 'info', msg: 'Network loaded. Click <b>Solve Airflow</b> to run steady-state simulation.' });
    }
    renderDiagnostics(entries);
  }

  // Capture network JSON from all load paths without touching core bundle
  document.getElementById('file-input')?.addEventListener('change', async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { lastLoadedNetwork = JSON.parse(await f.text()); window.MV3D_STUDIO_NET = lastLoadedNetwork; runNetworkDiagnostics('Ready (Not Solved)'); } catch {}
  });
  document.getElementById('btn-gen-upload')?.addEventListener('click', () => {
    try {
      const raw = document.getElementById('gen-preview')?.value;
      if (raw) { lastLoadedNetwork = JSON.parse(raw); window.MV3D_STUDIO_NET = lastLoadedNetwork; setTimeout(() => runNetworkDiagnostics(), 300); }
    } catch {}
  });
  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await origFetch.apply(this, args);
    try {
      const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
      if (url.includes('.mv3d.json')) {
        res.clone().json().then(data => { lastLoadedNetwork = data; window.MV3D_STUDIO_NET = lastLoadedNetwork; runNetworkDiagnostics('Ready (Not Solved)'); }).catch(() => {});
      }
    } catch {}
    return res;
  };

  const sumStatusEl = document.getElementById('sum-status');
  if (sumStatusEl) {
    new MutationObserver(() => {
      const txt = sumStatusEl.textContent || '';
      if (txt !== 'Solving...') setTimeout(() => runNetworkDiagnostics(txt), 50);
    }).observe(sumStatusEl, { childList: true, characterData: true, subtree: true });
  }

  window.MV3D_STUDIO_CONTEXT = function getStudioContext() {
    const val = id => document.getElementById(id)?.value ?? null;
    const txt = id => document.getElementById(id)?.textContent?.trim() ?? null;
    const branchEls = Array.from(document.querySelectorAll('#branch-list > *'));
    const solvedBranches = branchEls.slice(0, 120).map(el => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const logEls = Array.from(document.querySelectorAll('#solver-log-body > *'));
    const solverLog = logEls.map(el => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    return {
      summary: {
        mine: txt('sum-mine'),
        junctions: txt('sum-junctions'),
        branches: txt('sum-branches'),
        total_intake: txt('sum-intake'),
        solver_status: txt('sum-status'),
      },
      settings: {
        formula_mode: val('set-formula-mode'),
        rho: val('set-rho'),
        rho_ref: val('set-rho-ref'),
        k_scale: val('set-k-scale'),
        perim_c: val('set-perim-c'),
        area_exp: val('set-area-exp'),
        flow_exp: val('set-flow-exp'),
        custom_expr: val('set-custom-expr'),
        max_iter: val('set-max-iter'),
        tol: val('set-tol'),
        damping: val('set-damping'),
      },
      selected: {
        id: txt('insp-id'),
        flow: txt('insp-flow'),
        dp: txt('insp-dp'),
        velocity: txt('insp-vel'),
        air_power_kw: txt('insp-power'),
      },
      solved_branches_count: branchEls.length,
      solved_branches_preview: solvedBranches,
      solver_log: solverLog,
      solver_telemetry: window.__MV3D_LAST_SOLVE__?.ok ? {
        converged: window.__MV3D_LAST_SOLVE__.result.converged,
        iterations: window.__MV3D_LAST_SOLVE__.result.iterations,
        max_residual: window.__MV3D_LAST_SOLVE__.result.max_residual,
        worst_junction: window.__MV3D_LAST_SOLVE__.result.worst_junction,
        top_residuals: window.__MV3D_LAST_SOLVE__.result.top_residuals,
        fan_operating_points: window.__MV3D_LAST_SOLVE__.result.fan_operating_points,
        trace: window.__MV3D_LAST_SOLVE__.result.trace,
      } : (window.__MV3D_LAST_SOLVE__?.error ? { error: window.__MV3D_LAST_SOLVE__.error } : null),
    };
  };

  // Modernised Tutorial Sample Dropdown: auto-load on change, support .xlsx samples, and discover extra local samples
  (function initSampleDropdown() {
    const sel = document.getElementById('sample-select');
    const loadBtn = document.getElementById('btn-load-sample');
    const hint = document.getElementById('tut-sample-hint');
    const descEl = document.getElementById('tut-sample-desc');
    if (!sel || !loadBtn) return;

    const SAMPLE_NOTES = {
      'bp_shaft_leakage_overcast.mv3d.json': '4-heading × 5-crosscut B&P panel with pit-bottom & surface airlock leakage, 4 m overcast ramp, and return regulator.',
      'bp_goaf_bleeder_leakage.mv3d.json': 'Active B&P development panel + sealed depillaring goaf with perimeter stoppings, internal caved-zone matrix, and surface subsidence crack.',
      'bp_aux_duct_dev_heading.mv3d.json': '4-heading × 4-crosscut B&P panel with haulage door leakage plus forcing & exhausting auxiliary fan + 600 mm duct loops.',
      'simple_split_fan.mv3d.json': 'Simple 4-junction parallel split circuit with a surface exhaust fan and curved bypass airway.',
      'multilevel_mine.mv3d.json': '2-level decline & shaft mine with 4 working panels, return raise, and primary exhaust fan.',
      'multi_seam_coal_mine.xlsx': 'Multi-seam coal mine Excel workbook imported directly into 3D.',
      'realistic_2seam_bp_30x30.xlsx': 'Realistic 2-seam 30 m × 30 m B&P mine (547J/934B) with 4-heading pillar trunk, 90° overcast turn-offs, brattice/doors, and 2 depillaring goaf panels.',
      'huge_2seam_multipanel_30x30.xlsx': 'Large 2-seam 30 m × 30 m multi-panel Bord-and-Pillar network (1,111 junctions, 1,771 branches).',
    };

    function updateSampleDesc(val) {
      const name = (val || '').split('/').pop();
      if (descEl && SAMPLE_NOTES[name]) {
        descEl.textContent = SAMPLE_NOTES[name];
      }
    }

    document.getElementById('tut-quick-solve')?.addEventListener('click', () => {
      document.getElementById('btn-solve')?.click();
    });
    document.getElementById('tut-quick-log')?.addEventListener('click', () => {
      document.getElementById('btn-solver-log')?.click();
    });
    document.getElementById('tut-quick-digitizer')?.addEventListener('click', () => {
      document.getElementById('btn-open-digitizer')?.click();
    });

    async function loadXlsxSample(url) {
      const xlsxInput = document.getElementById('gen-xlsx-input');
      const uploadBtn = document.getElementById('btn-gen-upload');
      const previewEl = document.getElementById('gen-preview');
      if (!xlsxInput || !uploadBtn || !previewEl) return;

      if (hint) hint.textContent = 'Loading .xlsx...';
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed to fetch ${url}`);
        const buf = await res.arrayBuffer();
        const fileName = url.split('/').pop() || 'sample.xlsx';
        const dt = new DataTransfer();
        dt.items.add(new File([buf], fileName, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
        previewEl.value = '';
        xlsxInput.files = dt.files;
        xlsxInput.dispatchEvent(new Event('change', { bubbles: true }));

        // Wait briefly for synchronous/async xlsx parse to populate gen-preview, then click Load into 3D
        const start = Date.now();
        const timer = setInterval(() => {
          if (previewEl.value && previewEl.value.trim().startsWith('{')) {
            clearInterval(timer);
            uploadBtn.click();
            if (hint) hint.textContent = 'Loaded';
          } else if (Date.now() - start > 5000) {
            clearInterval(timer);
            if (hint) hint.textContent = 'Parse timeout';
          }
        }, 60);
      } catch (err) {
        if (hint) hint.textContent = err.message || 'Load failed';
      }
    }

    function triggerSelectedSample() {
      const val = sel.value;
      if (!val) return;
      updateSampleDesc(val);
      if (val.toLowerCase().endsWith('.xlsx')) {
        loadXlsxSample(val);
        return;
      }
      if (hint) hint.textContent = 'Loaded';
      loadBtn.click();
    }

    // Intercept Load button in capture phase for .xlsx or empty selection
    loadBtn.addEventListener('click', ev => {
      const val = sel.value;
      if (!val) {
        ev.stopImmediatePropagation();
        return;
      }
      if (val.toLowerCase().endsWith('.xlsx')) {
        ev.stopImmediatePropagation();
        loadXlsxSample(val);
      } else if (hint) {
        hint.textContent = 'Loaded';
      }
    }, true);

    sel.addEventListener('change', triggerSelectedSample);

    // Best-effort discovery of any extra files in ./samples/ when served by a local dev server
    fetch('./samples/').then(r => (r.ok ? r.text() : '')).then(html => {
      if (!html) return;
      const existing = new Set(Array.from(sel.options).map(o => o.value.split('/').pop()));
      const matches = Array.from(html.matchAll(/href=["']([^"']+\.(?:mv3d\.json|xlsx))["']/gi))
        .map(m => decodeURIComponent(m[1].split('/').pop()))
        .filter((name, idx, arr) => name && !existing.has(name) && arr.indexOf(name) === idx);
      if (!matches.length) return;
      const grp = document.createElement('optgroup');
      grp.label = 'Additional Samples (samples/)';
      for (const name of matches) {
        const opt = document.createElement('option');
        opt.value = `./samples/${name}`;
        opt.textContent = name;
        grp.appendChild(opt);
      }
      sel.appendChild(grp);
    }).catch(() => {});
  })();

  // Auto-Size Regulator (Suggest-First for Case 1 Direct & Case 2 Cross-Branch Regulation)
  (function initRegulatorSizer() {
    const inspForm = document.getElementById('inspector-form');
    const inspIdEl = document.getElementById('insp-id');
    const inspRegEl = document.getElementById('insp-regulator');
    const targetSel = document.getElementById('reg-target-branch');
    const targetFlowEl = document.getElementById('reg-target-flow');
    const calcBtn = document.getElementById('btn-calc-regulator');
    const resultBox = document.getElementById('reg-sizer-result');
    if (!inspForm || !inspIdEl || !inspRegEl || !targetSel || !targetFlowEl || !calcBtn || !resultBox) return;

    function getPhysicsConfig() {
      const num = (id, fb) => {
        const v = Number(document.getElementById(id)?.value);
        return Number.isFinite(v) ? v : fb;
      };
      return {
        formulaMode: document.getElementById('set-formula-mode')?.value || 'atkinson',
        rho: num('set-rho', 1.2),
        rhoRef: num('set-rho-ref', 1.2),
        kScale: num('set-k-scale', 1.0),
        perimC: num('set-perim-c', 4.0),
        areaExp: num('set-area-exp', 3.0),
        flowExp: num('set-flow-exp', 2.0),
        customExpr: document.getElementById('set-custom-expr')?.value || '',
        maxIterations: num('set-max-iter', 200),
        tol: num('set-tol', 1e-4),
        damping: num('set-damping', 0.6),
      };
    }

    function solveInTempWorker(netObj, physicsConfig) {
      return new Promise((resolve, reject) => {
        const w = new Worker('./assets/solver_worker-CGXXO3Gs.js');
        const reqId = `reg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const timer = setTimeout(() => {
          w.terminate();
          reject(new Error('Regulator solver timed out.'));
        }, 15000);
        w.onmessage = ev => {
          if (!ev.data || ev.data.id !== reqId) return;
          clearTimeout(timer);
          w.terminate();
          if (ev.data.ok) resolve(ev.data.result);
          else reject(new Error(ev.data.error || 'Solver error'));
        };
        w.onerror = err => {
          clearTimeout(timer);
          w.terminate();
          reject(new Error(err?.message || 'Worker error'));
        };
        w.postMessage({ id: reqId, type: 'solveSteady', network: netObj, physicsConfig });
      });
    }

    function showResult(kind, html) {
      resultBox.className = `reg-sizer-result ${kind}`;
      resultBox.innerHTML = html;
      resultBox.classList.remove('hidden');
    }

    function populateTargetBranches() {
      const curId = (inspIdEl.value || '').trim();
      const prevVal = targetSel.value;
      targetSel.innerHTML = '<option value="__self__">This Branch (Direct Regulation)</option>';
      const branches = window.MV3D_STUDIO_NET?.branches || [];
      for (const b of branches) {
        if (!b?.id || b.id === curId) continue;
        const opt = document.createElement('option');
        opt.value = b.id;
        opt.textContent = `${b.id} (${b.airway_type || 'branch'})`;
        targetSel.appendChild(opt);
      }
      if (prevVal && Array.from(targetSel.options).some(o => o.value === prevVal)) {
        targetSel.value = prevVal;
      } else {
        targetSel.value = '__self__';
      }
      resultBox.classList.add('hidden');
      resultBox.innerHTML = '';
    }

    let lastInspId = '';
    setInterval(() => {
      const cur = (inspIdEl.value || '').trim();
      if (cur && cur !== lastInspId) {
        lastInspId = cur;
        populateTargetBranches();
      }
    }, 200);

    // Keep MV3D_STUDIO_NET synced when user clicks Apply & Re-Solve in Property Inspector
    inspForm.addEventListener('submit', () => {
      const curId = (inspIdEl.value || '').trim();
      const b = window.MV3D_STUDIO_NET?.branches?.find(x => x.id === curId);
      if (!b) return;
      const gNum = id => Number(document.getElementById(id)?.value);
      const l = gNum('insp-length'); if (Number.isFinite(l) && l > 0) b.length_m = l;
      const a = gNum('insp-area'); if (Number.isFinite(a) && a > 0) b.area_m2 = a;
      const k = gNum('insp-k'); if (Number.isFinite(k) && k >= 0) b.friction_k = k;
      const x = gNum('insp-shock'); if (Number.isFinite(x) && x >= 0) b.shock_loss_factor = x;
      const roRaw = document.getElementById('insp-resistance')?.value?.trim();
      b.resistance_override = roRaw ? Number(roRaw) : null;
      const reg = gNum('insp-regulator');
      b.regulator_resistance = Number.isFinite(reg) && reg >= 0 ? reg : 0;
    });

    function estimateOpeningArea(rReg, rho) {
      if (!(rReg > 0)) return Infinity;
      const cd = 0.65;
      return Math.sqrt(Math.max(0.1, rho || 1.2) / (2 * cd * cd * rReg));
    }

    function attachApplyHandler(rSuggested) {
      const applyBtn = document.getElementById('btn-apply-reg-suggestion');
      if (!applyBtn) return;
      applyBtn.addEventListener('click', () => {
        inspRegEl.value = rSuggested.toFixed(4);
        const submitBtn = inspForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.click();
        else inspForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
    }

    calcBtn.addEventListener('click', async () => {
      const net = window.MV3D_STUDIO_NET;
      const regBranchId = (inspIdEl.value || '').trim();
      if (!net || !regBranchId) {
        showResult('err', 'Load a mine network and select a branch first.');
        return;
      }
      const qTarget = Number(targetFlowEl.value);
      if (!Number.isFinite(qTarget) || qTarget <= 0) {
        showResult('err', 'Enter a positive Target Flow Q (m³/s).');
        return;
      }

      const selTarget = targetSel.value;
      const isDirect = !selTarget || selTarget === '__self__' || selTarget === regBranchId;
      const targetBranchId = isDirect ? regBranchId : selTarget;
      const physics = getPhysicsConfig();

      calcBtn.disabled = true;
      const origLabel = calcBtn.textContent;
      calcBtn.textContent = 'Solving...';
      showResult('ok', 'Running steady-state solver to size regulator...');

      try {
        const lastFlows = window.__MV3D_LAST_SOLVE__?.result?.branch_flows_m3s || {};
        const curRegQ = Number(lastFlows[regBranchId] ?? parseFloat(inspFlow?.textContent) ?? 0);

        if (isDirect) {
          // Case 1: Direct Regulation (Put regulator on regBranchId to get qTarget on regBranchId)
          const clone = JSON.parse(JSON.stringify(net));
          const bReg = clone.branches.find(b => b.id === regBranchId);
          if (!bReg) throw new Error(`Branch '${regBranchId}' not found.`);
          const sign = curRegQ < -1e-6 ? -1 : 1;
          bReg.regulator_resistance = 0;
          bReg.fixed_flow_m3s = sign * qTarget;

          const res = await solveInTempWorker(clone, physics);
          if (!res.converged) {
            showResult('warn', `Solver did not fully converge (max residual ${Number(res.max_residual).toExponential(2)} m³/s). Try a flow closer to current flow.`);
            return;
          }
          const pFrom = res.junction_pressures_pa?.[bReg.from_junction] ?? 0;
          const pTo = res.junction_pressures_pa?.[bReg.to_junction] ?? 0;
          const dpAvail = sign * (pFrom - pTo);
          const rGallery = res.branch_resistances?.[regBranchId] ?? 0;
          const dpGallery = rGallery * qTarget * qTarget;
          const dpReg = dpAvail - dpGallery;

          if (dpReg <= 0.1) {
            showResult(
              'warn',
              `<b>Passive regulator cannot achieve ${qTarget.toFixed(2)} m³/s here.</b><br/>` +
              `Available ΔP = <code>${dpAvail.toFixed(1)} Pa</code> ≤ Gallery loss = <code>${dpGallery.toFixed(1)} Pa</code>.<br/>` +
              `You need a <b>booster fan</b> (≥ <code>${Math.abs(dpReg).toFixed(0)} Pa</code>) or lower airway resistance.`
            );
            return;
          }

          const rSuggested = dpReg / (qTarget * qTarget);
          const openArea = estimateOpeningArea(rSuggested, physics.rho);
          const curMag = Math.abs(curRegQ);
          showResult(
            'ok',
            `<b>Suggested Regulator (Direct):</b><br/>` +
            `• Recommended <code>R_reg</code>: <b>${rSuggested.toFixed(3)} N·s²/m⁸</b><br/>` +
            `• Est. Opening Area: <b>${openArea.toFixed(2)} m²</b> (branch area ${bReg.area_m2} m²)<br/>` +
            `• Predicted Flow on <code>${regBranchId}</code>: <b>${qTarget.toFixed(2)} m³/s</b> (currently ${Number.isFinite(curMag) ? curMag.toFixed(2) : '—'} m³/s)<br/>` +
            `<button type="button" id="btn-apply-reg-suggestion" class="btn btn-primary" style="width:100%; margin-top:6px;">Apply R_reg &amp; Re-Solve</button>`
          );
          attachApplyHandler(rSuggested);
        } else {
          // Case 2: Cross-Branch Regulation (Put regulator on regBranchId to increase targetBranchId to qTarget)
          const evalWithR = async rVal => {
            const clone = JSON.parse(JSON.stringify(net));
            const bReg = clone.branches.find(b => b.id === regBranchId);
            if (!bReg) throw new Error(`Branch '${regBranchId}' not found.`);
            bReg.regulator_resistance = rVal;
            bReg.fixed_flow_m3s = null;
            const res = await solveInTempWorker(clone, physics);
            return {
              qTgt: Math.abs(res.branch_flows_m3s?.[targetBranchId] ?? 0),
              qReg: Math.abs(res.branch_flows_m3s?.[regBranchId] ?? 0),
            };
          };

          const base = await evalWithR(0);
          if (qTarget <= base.qTgt + 0.02) {
            showResult(
              'warn',
              `<b>No restriction needed on <code>${regBranchId}</code>:</b><br/>` +
              `With <code>R_reg = 0</code>, target <code>${targetBranchId}</code> already receives <b>${base.qTgt.toFixed(2)} m³/s</b> (≥ ${qTarget.toFixed(2)} m³/s).`
            );
            return;
          }

          const sealed = await evalWithR(1e5);
          if (qTarget > sealed.qTgt - 0.02) {
            showResult(
              'warn',
              `<b>Target ${qTarget.toFixed(2)} m³/s is infeasible via passive regulator on <code>${regBranchId}</code>.</b><br/>` +
              `Unregulated: <b>${base.qTgt.toFixed(2)} m³/s</b> → Even sealing <code>${regBranchId}</code> only raises <code>${targetBranchId}</code> to <b>${sealed.qTgt.toFixed(2)} m³/s</b>.<br/>` +
              `Consider a booster fan or enlarging <code>${targetBranchId}</code>.`
            );
            return;
          }

          // Logarithmic bracket search followed by bisection
          let rLo = 0, rHi = 1e5;
          const steps = [0.05, 0.2, 1, 5, 25, 100, 500, 2500, 15000, 1e5];
          for (const rTest of steps) {
            const ev = await evalWithR(rTest);
            if (ev.qTgt >= qTarget) {
              rHi = rTest;
              break;
            }
            rLo = rTest;
          }

          let bestR = (rLo + rHi) / 2;
          let bestEv = await evalWithR(bestR);
          for (let i = 0; i < 14; i++) {
            if (Math.abs(bestEv.qTgt - qTarget) < 0.03) break;
            if (bestEv.qTgt < qTarget) rLo = bestR;
            else rHi = bestR;
            bestR = (rLo + rHi) / 2;
            bestEv = await evalWithR(bestR);
          }

          const bRegOrig = net.branches.find(b => b.id === regBranchId);
          const openArea = estimateOpeningArea(bestR, physics.rho);
          showResult(
            'ok',
            `<b>Suggested Regulator (Cross-Branch):</b><br/>` +
            `• Recommended <code>R_reg</code> on <code>${regBranchId}</code>: <b>${bestR.toFixed(3)} N·s²/m⁸</b><br/>` +
            `• Est. Opening Area: <b>${openArea.toFixed(2)} m²</b>${bRegOrig ? ` (branch area ${bRegOrig.area_m2} m²)` : ''}<br/>` +
            `• <code>${regBranchId}</code> flow: ${Math.abs(curRegQ).toFixed(2)} → <b>${bestEv.qReg.toFixed(2)} m³/s</b><br/>` +
            `• <code>${targetBranchId}</code> flow: ${base.qTgt.toFixed(2)} → <b>${bestEv.qTgt.toFixed(2)} m³/s</b><br/>` +
            `<button type="button" id="btn-apply-reg-suggestion" class="btn btn-primary" style="width:100%; margin-top:6px;">Apply R_reg &amp; Re-Solve</button>`
          );
          attachApplyHandler(bestR);
        }
      } catch (err) {
        showResult('err', `Calculation failed: ${err?.message || err}`);
      } finally {
        calcBtn.disabled = false;
        calcBtn.textContent = origLabel;
      }
    });
  })();

  // =========================================================================
  // MOBILE MODE NAVIGATION & BOTTOM SHEETS
  // =========================================================================
  (function setupStudioMobileUI() {
    const nav = document.getElementById('m-studio-nav');
    const menuBtn = document.getElementById('m-studio-menu-btn');
    const menuPop = document.getElementById('m-studio-menu');
    const logBadge = document.getElementById('log-badge');
    const mLogBadge = document.getElementById('m-log-badge');
    if (!nav) return;

    function getLogDrawer() {
      return document.getElementById('solver-log-drawer');
    }

    function setMobileTab(tab) {
      const buttons = nav.querySelectorAll('.m-nav-btn');
      buttons.forEach(b => b.classList.toggle('active', b.dataset.mTab === tab));

      leftPanel?.classList.toggle('m-sheet-open', tab === 'explorer');
      rightPanel?.classList.toggle('m-sheet-open', tab === 'inspector');

      const logDrawer = getLogDrawer();
      if (logDrawer) {
        if (tab === 'log') {
          logDrawer.classList.remove('hidden');
        } else if (document.documentElement.dataset.viewMode === 'mobile') {
          logDrawer.classList.add('hidden');
        }
      }
    }

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('.m-nav-btn');
      if (!btn) return;
      const tab = btn.dataset.mTab;
      // Tapping an already-open sheet tab returns to 3D View
      const isAlreadyOpen =
        (tab === 'explorer' && leftPanel?.classList.contains('m-sheet-open')) ||
        (tab === 'inspector' && rightPanel?.classList.contains('m-sheet-open')) ||
        (tab === 'log' && getLogDrawer() && !getLogDrawer().classList.contains('hidden'));

      setMobileTab(isAlreadyOpen && tab !== 'viewport' ? 'viewport' : tab);
    });

    // Return to 3D view when user taps Focus 3D in Inspector
    document.getElementById('btn-focus-branch')?.addEventListener('click', () => {
      if (document.documentElement.dataset.viewMode === 'mobile') {
        setMobileTab('viewport');
      }
    });

    // Overflow menu
    if (menuBtn && menuPop) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = menuPop.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      menuPop.addEventListener('click', (e) => {
        const proxy = e.target.closest('[data-proxy-click]');
        if (proxy) {
          const targetId = proxy.getAttribute('data-proxy-click');
          menuPop.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
          document.getElementById(targetId)?.click();
        } else if (e.target.closest('a')) {
          menuPop.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('click', (e) => {
        if (!menuPop.contains(e.target) && e.target !== menuBtn) {
          menuPop.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    // Sync solver log badge count to mobile nav
    if (logBadge && mLogBadge) {
      const syncBadge = () => {
        mLogBadge.textContent = logBadge.textContent;
        mLogBadge.classList.toggle('hidden', logBadge.classList.contains('hidden'));
      };
      syncBadge();
      new MutationObserver(syncBadge).observe(logBadge, {
        attributes: true,
        childList: true,
        characterData: true,
        subtree: true,
      });
    }

    // Reset mobile sheets when switching back to desktop
    window.addEventListener('mv3d:viewmodechange', (e) => {
      if (e.detail?.mode === 'desktop') {
        leftPanel?.classList.remove('m-sheet-open');
        rightPanel?.classList.remove('m-sheet-open');
        menuPop?.classList.remove('open');
        nav.querySelectorAll('.m-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.mTab === 'viewport'));
      }
    });
  })();
})();

