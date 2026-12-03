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
})();

