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
    };
  };
})();

