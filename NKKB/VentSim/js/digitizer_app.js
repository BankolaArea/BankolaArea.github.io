const TYPE_COLORS = {
  intake: '#38bdf8', shaft: '#0ea5e9', working: '#4ade80',
  return: '#fb923c', exhaust: '#f43f5e', stopping: '#eab308', other: '#94a3b8'
};

const STORAGE_KEY = 'mv3d_digitizer_session_v1';
const state = {
  layers: [
    { id: 'L1', name: 'Seam 1 (Upper)', z: -120, visible: true, image: null, dxfLines: null, opacity: 0.85, ox: 0, oy: 0, dipEnabled: false, dipRefRL: -120, dipAz: 90, dipAngle: 5, dipRefX: 0, dipRefY: 0 },
    { id: 'L2', name: 'Seam 2 (Lower)', z: -240, visible: true, image: null, dxfLines: null, opacity: 0.85, ox: 0, oy: 0, dipEnabled: false, dipRefRL: -240, dipAz: 90, dipAngle: 5, dipRefX: 0, dipRefY: 0 },
  ],
  activeLayerId: 'L1',
  metersPerPixel: 1.0,
  junctions: [],
  branches: [],
  mode: 'junction',
  selected: null,
  multiSelected: { junctions: new Set(), branches: new Set() },
  marquee: null,
  dragStartJ: null,
  dragMouse: null,
  polyPrevJ: null,
  panelPts: [],
  draggingJ: null,
  dragMoved: false,
  scalePts: [],
  cam: { x: 80, y: 80, zoom: 1.0 },
  viewMode: 'top', // 'top' | 'xz' | 'yz' | 'iso'
  viewCams: { top: { x: 80, y: 80, zoom: 1.0 }, xz: null, yz: null, iso: null },
  panning: false,
  panLast: null,
  panStart: null,
  panMoved: false,
  spaceDown: false,
  trackpadPan: false,
  autoIntersect: true,
  undoStack: [],
  redoStack: [],
  extraFans: [],
  fanRows: [
    { id: 'FAN_MAIN', name: 'FAN_MAIN', flow_m3s: 0, pressure_pa: 2800 },
    { id: 'FAN_MAIN', name: 'FAN_MAIN', flow_m3s: 50, pressure_pa: 2300 },
    { id: 'FAN_MAIN', name: 'FAN_MAIN', flow_m3s: 100, pressure_pa: 1500 },
    { id: 'FAN_MAIN', name: 'FAN_MAIN', flow_m3s: 140, pressure_pa: 500 },
  ],
  importedMeta: null,
};

function showToast(msg, kind = '') {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ` ${kind}` : '');
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function serializeLayerMeta(l, includeDrawDefaults = false) {
  const base = {
    id: l.id,
    name: l.name,
    visible: l.visible !== false,
    opacity: Number(l.opacity ?? 0.85),
    ox: Number(l.ox ?? 0),
    oy: Number(l.oy ?? 0),
    ...(l.imageName ? { imageName: l.imageName } : {}),
  };
  if (includeDrawDefaults) {
    if (l.z != null && Number.isFinite(Number(l.z))) base.z = Number(l.z);
    base.dipEnabled = Boolean(l.dipEnabled);
    if (l.dipRefRL != null && Number.isFinite(Number(l.dipRefRL))) base.dipRefRL = Number(l.dipRefRL);
    base.dipAz = Number(l.dipAz ?? 90);
    base.dipAngle = Number(l.dipAngle ?? 5);
    base.dipRefX = Number(l.dipRefX ?? 0);
    base.dipRefY = Number(l.dipRefY ?? 0);
  }
  return base;
}

function normalizeLayerMeta(raw, prevMedia = null) {
  const rawZ = raw.z ?? raw.defaultZ;
  const parsedZ = (rawZ !== undefined && rawZ !== null && rawZ !== '') ? Number(rawZ) : null;
  const safeZ = (parsedZ !== null && Number.isFinite(parsedZ)) ? parsedZ : null;
  return {
    id: String(raw.id),
    name: String(raw.name || raw.id),
    z: safeZ,
    visible: raw.visible !== false && String(raw.visible).toLowerCase() !== 'false',
    opacity: Number.isFinite(Number(raw.opacity)) ? Number(raw.opacity) : 0.85,
    ox: Number.isFinite(Number(raw.ox)) ? Number(raw.ox) : 0,
    oy: Number.isFinite(Number(raw.oy)) ? Number(raw.oy) : 0,
    dipEnabled: raw.dipEnabled === true || String(raw.dipEnabled).toLowerCase() === 'true',
    dipRefRL: Number.isFinite(Number(raw.dipRefRL)) ? Number(raw.dipRefRL) : safeZ,
    dipAz: Number.isFinite(Number(raw.dipAz)) ? Number(raw.dipAz) : 90,
    dipAngle: Number.isFinite(Number(raw.dipAngle)) ? Number(raw.dipAngle) : 5,
    dipRefX: Number.isFinite(Number(raw.dipRefX)) ? Number(raw.dipRefX) : 0,
    dipRefY: Number.isFinite(Number(raw.dipRefY)) ? Number(raw.dipRefY) : 0,
    image: prevMedia?.image || null,
    imageName: raw.imageName || prevMedia?.imageName || '',
    dxfLines: prevMedia?.dxfLines || null,
  };
}

function snapshotData() {
  return JSON.stringify({
    layers: state.layers.map(l => serializeLayerMeta(l, true)),
    activeLayerId: state.activeLayerId,
    metersPerPixel: state.metersPerPixel,
    junctions: state.junctions,
    branches: state.branches,
    fanRows: state.fanRows,
  });
}

function pushHistory() {
  state.undoStack.push(snapshotData());
  if (state.undoStack.length > 50) state.undoStack.shift();
  state.redoStack = [];
  updateHistoryButtons();
}

function applySnapshot(jsonStr) {
  const data = JSON.parse(jsonStr);
  const imgMap = new Map(state.layers.map(l => [l.id, { image: l.image, imageName: l.imageName, dxfLines: l.dxfLines }]));
  state.layers = data.layers.map(l => {
    const prev = imgMap.get(l.id);
    return { ...l, visible: l.visible !== false, image: prev?.image || null, imageName: prev?.imageName || '', dxfLines: prev?.dxfLines || null };
  });
  state.activeLayerId = state.layers.some(l => l.id === data.activeLayerId) ? data.activeLayerId : (state.layers[0]?.id || 'L1');
  state.metersPerPixel = data.metersPerPixel;
  state.junctions = data.junctions;
  state.branches = data.branches;
  if (Array.isArray(data.fanRows)) {
    state.fanRows = data.fanRows;
    syncFanSidebarFromRows();
  }
  state.selected = null;
  document.getElementById('scale-readout').textContent = `${state.metersPerPixel.toFixed(4)} m/px`;
  refreshUI(false);
}

function undo() {
  if (!state.undoStack.length) return;
  state.redoStack.push(snapshotData());
  applySnapshot(state.undoStack.pop());
  updateHistoryButtons();
  showToast('Undone');
}

function redo() {
  if (!state.redoStack.length) return;
  state.undoStack.push(snapshotData());
  applySnapshot(state.redoStack.pop());
  updateHistoryButtons();
  showToast('Redone');
}

function updateHistoryButtons() {
  document.getElementById('btn-undo').disabled = state.undoStack.length === 0;
  document.getElementById('btn-redo').disabled = state.redoStack.length === 0;
}

function saveSession() {
  try { localStorage.setItem(STORAGE_KEY, snapshotData()); } catch { }
}

function restoreSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) applySnapshot(raw);
  } catch { }
}

const canvas = document.getElementById('plan-canvas');
const ctx = canvas.getContext('2d');
const statusPill = document.getElementById('status-pill');

function activeLayer() {
  let l = state.layers.find(x => x.id === state.activeLayerId);
  if (!l && state.layers.length) {
    l = state.layers[0];
    state.activeLayerId = l.id;
  }
  return l;
}

function worldToScreen(wx, wy) {
  return { x: wx * state.cam.zoom + state.cam.x, y: wy * state.cam.zoom + state.cam.y };
}
function screenToWorld(sx, sy) {
  return { x: (sx - state.cam.x) / state.cam.zoom, y: (sy - state.cam.y) / state.cam.zoom };
}

function projectToPlane(wx, wy, z = 0) {
  const mpp = state.metersPerPixel || 1.0;
  const zPx = (Number(z) || 0) / mpp;
  if (state.viewMode === 'xz') return { x: wx, y: -zPx };
  if (state.viewMode === 'yz') return { x: -wy, y: -zPx };
  if (state.viewMode === 'iso') {
    const COS30 = 0.8660254037844386;
    const SIN30 = 0.5;
    return { x: (wx - wy) * COS30, y: (wx + wy) * SIN30 - zPx };
  }
  return { x: wx, y: wy };
}

function point3DToScreen(wx, wy, z = 0) {
  const p = projectToPlane(wx, wy, z);
  return worldToScreen(p.x, p.y);
}

function junctionToScreen(j) {
  return point3DToScreen(j.wx, j.wy, j.z ?? 0);
}

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  draw();
}
window.addEventListener('resize', resizeCanvas);

function findNearestJunction(sx, sy, layerOnly = true, maxDistPx = 18) {
  let best = null, bestD = maxDistPx;
  for (const j of state.junctions) {
    if (layerOnly && j.layerId !== state.activeLayerId) continue;
    const p = junctionToScreen(j);
    const d = Math.hypot(p.x - sx, p.y - sy);
    if (d < bestD) { bestD = d; best = j; }
  }
  return best;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function findNearestBranch(sx, sy, maxDistPx = 10) {
  const jMap = new Map(state.junctions.map(j => [j.id, j]));
  let best = null, bestD = maxDistPx;
  const restrictLayer = state.viewMode === 'top';
  for (const b of state.branches) {
    const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
    if (!u || !v) continue;
    if (restrictLayer && u.layerId !== state.activeLayerId && v.layerId !== state.activeLayerId) continue;
    const p1 = junctionToScreen(u), p2 = junctionToScreen(v);
    const d = distToSegment(sx, sy, p1.x, p1.y, p2.x, p2.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function drawElevationGrid() {
  const mpp = state.metersPerPixel || 1.0;
  const topW = screenToWorld(0, 0);
  const botW = screenToWorld(canvas.width, canvas.height);
  const zMax = -topW.y * mpp;
  const zMin = -botW.y * mpp;
  const zSpan = Math.max(1, zMax - zMin);
  const targetSteps = Math.max(3, Math.floor(canvas.height / 70));
  const rawStep = zSpan / targetSteps;
  const pow10 = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / pow10;
  const niceStep = (norm <= 1.5 ? 1 : norm <= 3 ? 2 : norm <= 7 ? 5 : 10) * pow10;

  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = '11px monospace';
  const startZ = Math.floor(zMin / niceStep) * niceStep;
  for (let z = startZ; z <= zMax + niceStep * 0.01; z += niceStep) {
    const sy = worldToScreen(0, -(z / mpp)).y;
    if (sy < -10 || sy > canvas.height + 10) continue;
    ctx.strokeStyle = Math.abs(z) < 1e-6 ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(canvas.width, sy);
    ctx.stroke();
    ctx.fillStyle = '#8b949e';
    ctx.fillText(`${Number(z.toFixed(1))} m`, 8, sy - 4);
  }

  for (const layer of state.layers) {
    if (layer.visible === false || layer.z == null || !Number.isFinite(Number(layer.z))) continue;
    const lz = Number(layer.z);
    const sy = worldToScreen(0, -(lz / mpp)).y;
    if (sy < -10 || sy > canvas.height + 10) continue;
    const isCur = layer.id === state.activeLayerId;
    ctx.strokeStyle = isCur ? 'rgba(56, 189, 248, 0.55)' : 'rgba(148, 163, 184, 0.3)';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(canvas.width, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = isCur ? '#38bdf8' : '#8b949e';
    const label = `${layer.name} (${lz}m)`;
    const tw = ctx.measureText(label).width;
    ctx.fillText(label, Math.max(8, canvas.width - tw - 12), sy - 4);
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const showGhost = document.getElementById('chk-ghost-layers').checked;
  const curLayer = activeLayer();
  const visibleMap = new Map(state.layers.map(l => [l.id, l.visible !== false]));

  if (state.viewMode === 'xz' || state.viewMode === 'yz') {
    drawElevationGrid();
  }

  for (const layer of state.layers) {
    if (layer.visible === false) continue;
    if (layer.id !== curLayer.id && !showGhost) continue;
    const alpha = layer.id === curLayer.id ? layer.opacity : Math.min(layer.opacity, 0.45);
    if (layer.image && state.viewMode === 'top') {
      ctx.save();
      ctx.globalAlpha = alpha;
      const p = worldToScreen(layer.ox || 0, layer.oy || 0);
      ctx.drawImage(layer.image, p.x, p.y, layer.image.width * state.cam.zoom, layer.image.height * state.cam.zoom);
      ctx.restore();
    }
    if (Array.isArray(layer.dxfLines) && layer.dxfLines.length) {
      const mpp = state.metersPerPixel || 1.0;
      const lz = Number.isFinite(Number(layer.z)) ? Number(layer.z) : 0;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = layer.id === curLayer.id ? '#64748b' : '#475569';
      ctx.lineWidth = 1;
      for (const poly of layer.dxfLines) {
        ctx.beginPath();
        for (let i = 0; i < poly.length; i++) {
          const sp = point3DToScreen(poly[i][0] / mpp + (layer.ox || 0), -poly[i][1] / mpp + (layer.oy || 0), lz);
          if (i === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  const jMap = new Map(state.junctions.map(j => [j.id, j]));

  for (const b of state.branches) {
    const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
    if (!u || !v) continue;
    if (!visibleMap.get(u.layerId) && !visibleMap.get(v.layerId)) continue;
    const isActiveLayer = (u.layerId === curLayer.id || v.layerId === curLayer.id);
    if (!isActiveLayer && !showGhost) continue;

    const p1 = junctionToScreen(u), p2 = junctionToScreen(v);
    const isSelB = (state.selected?.kind === 'branch' && state.selected.id === b.id) || state.multiSelected.branches.has(b.id);
    ctx.save();
    ctx.globalAlpha = isActiveLayer ? 0.95 : 0.22;
    ctx.strokeStyle = isSelB ? '#ffffff' : (TYPE_COLORS[b.airway_type] || '#94a3b8');
    ctx.lineWidth = isSelB ? 5.5 : (b.airway_type === 'stopping' ? 2.5 : 4);
    if (u.layerId !== v.layerId) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    if (state.viewMode === 'top' && Array.isArray(b.visual_waypoints) && b.visual_waypoints.length > 2) {
      const mpp = state.metersPerPixel || 1.0;
      for (let i = 1; i < b.visual_waypoints.length - 1; i++) {
        const wp = b.visual_waypoints[i];
        const sp = worldToScreen(wp[0] / mpp, -wp[1] / mpp);
        ctx.lineTo(sp.x, sp.y);
      }
    }
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const sz = 6;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(ang) * sz, my + Math.sin(ang) * sz);
    ctx.lineTo(mx + Math.cos(ang + 2.5) * sz, my + Math.sin(ang + 2.5) * sz);
    ctx.lineTo(mx + Math.cos(ang - 2.5) * sz, my + Math.sin(ang - 2.5) * sz);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if ((state.mode === 'edge' && state.dragStartJ && state.dragMouse) || (state.mode === 'polyline' && state.polyPrevJ && state.dragMouse)) {
    const startJ = state.mode === 'edge' ? state.dragStartJ : state.polyPrevJ;
    const p1 = junctionToScreen(startJ);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(state.dragMouse.x, state.dragMouse.y);
    ctx.stroke();
    ctx.restore();
  }

  if (state.mode === 'panel' && state.panelPts.length >= 1) {
    const p0 = state.panelPts[0];
    const p1 = state.panelPts[1] || (state.dragMouse ? screenToWorld(state.dragMouse.x, state.dragMouse.y) : null);
    const p2 = state.panelPts[2] || (state.panelPts.length === 2 && state.dragMouse ? screenToWorld(state.dragMouse.x, state.dragMouse.y) : null);
    if (p1 && !p2) {
      const s0 = worldToScreen(p0.wx, p0.wy), s1 = worldToScreen(p1.wx, p1.wy);
      ctx.save();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.stroke();
      ctx.restore();
    } else if (p1 && p2) {
      const grid = computePanelGridPoints(p0, p1, p2,
        Math.max(2, Number(document.getElementById('pan-headings').value) || 4),
        Math.max(2, Number(document.getElementById('pan-crosscuts').value) || 8)
      );
      ctx.save();
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      for (let h = 0; h < grid.length; h++) {
        ctx.beginPath();
        for (let c = 0; c < grid[h].length; c++) {
          const sp = worldToScreen(grid[h][c].wx, grid[h][c].wy);
          if (c === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
        }
        ctx.stroke();
      }
      for (let c = 0; c < grid[0].length; c++) {
        ctx.beginPath();
        for (let h = 0; h < grid.length; h++) {
          const sp = worldToScreen(grid[h][c].wx, grid[h][c].wy);
          if (h === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  for (const j of state.junctions) {
    if (visibleMap.get(j.layerId) === false) continue;
    const isCur = j.layerId === curLayer.id;
    if (!isCur && !showGhost) continue;
    const p = junctionToScreen(j);
    const isSel = (state.selected?.kind === 'junction' && state.selected.id === j.id) || state.multiSelected.junctions.has(j.id);
    ctx.save();
    ctx.globalAlpha = isCur ? 1 : 0.25;
    if (j.rl_locked) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isSel ? 10 : 8.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = isSel ? '#ffffff' : (j.is_surface ? '#facc15' : '#38bdf8');
    ctx.beginPath();
    ctx.arc(p.x, p.y, isSel ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (isCur) {
      ctx.fillStyle = '#e6edf3';
      ctx.font = '11px sans-serif';
      const label = (state.draggingJ?.id === j.id && (state.viewMode === 'xz' || state.viewMode === 'yz'))
        ? `${j.id} (RL ${j.z}m)`
        : (j.rl_locked ? `${j.id} [RL]` : j.id);
      ctx.fillText(label, p.x + 8, p.y - 6);
    }
    ctx.restore();
  }

  if (state.scalePts.length === 2) {
    const a = worldToScreen(state.scalePts[0].wx, state.scalePts[0].wy);
    const b = worldToScreen(state.scalePts[1].wx, state.scalePts[1].wy);
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
  }
  for (const pt of state.scalePts) {
    const p = worldToScreen(pt.wx, pt.wy);
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.marquee) {
    const x = Math.min(state.marquee.x1, state.marquee.x2);
    const y = Math.min(state.marquee.y1, state.marquee.y2);
    const w = Math.abs(state.marquee.x2 - state.marquee.x1);
    const h = Math.abs(state.marquee.y2 - state.marquee.y1);
    ctx.save();
    ctx.fillStyle = 'rgba(47, 129, 247, 0.14)';
    ctx.strokeStyle = '#2f81f7';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }
}

function nextJunctionId(layer) {
  const used = new Set(state.junctions.map(j => j.id));
  let idx = state.junctions.length + 1;
  while (used.has(`J_${layer.id}_${idx}`)) idx++;
  return `J_${layer.id}_${idx}`;
}

function nextBranchId() {
  const used = new Set(state.branches.map(b => b.id));
  let idx = state.branches.length + 1;
  while (used.has(`B_${idx}`)) idx++;
  return `B_${idx}`;
}

function computeDipRL(x, y, layer) {
  const baseZ = (layer.z != null && Number.isFinite(Number(layer.z))) ? Number(layer.z) : 0;
  if (!layer.dipEnabled) return baseZ;
  const alpha = ((layer.dipAz ?? 90) * Math.PI) / 180;
  const theta = ((layer.dipAngle ?? 0) * Math.PI) / 180;
  const rl0 = (layer.dipRefRL != null && Number.isFinite(Number(layer.dipRefRL))) ? Number(layer.dipRefRL) : baseZ;
  const rx = Number(layer.dipRefX ?? 0);
  const ry = Number(layer.dipRefY ?? 0);
  const rl = rl0 - ((x - rx) * Math.sin(alpha) + (y - ry) * Math.cos(alpha)) * Math.tan(theta);
  return Number(rl.toFixed(2));
}

function recomputeBranchLength(b, jMap) {
  const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
  if (!u || !v) return;
  if (Array.isArray(b.visual_waypoints) && b.visual_waypoints.length >= 2) {
    let total = 0;
    for (let i = 0; i + 1 < b.visual_waypoints.length; i++) {
      const a = b.visual_waypoints[i], c = b.visual_waypoints[i + 1];
      total += Math.hypot(c[0] - a[0], c[1] - a[1], (c[2] ?? u.z) - (a[2] ?? u.z));
    }
    b.length_m = Math.max(1, Math.round(total * 100) / 100);
  } else {
    b.length_m = Math.max(1, Math.round(Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z) * 100) / 100);
  }
}

function recomputeConnectedBranchLengths(jIdSet) {
  const jMap = new Map(state.junctions.map(j => [j.id, j]));
  for (const b of state.branches) {
    if (jIdSet.has(b.from_junction) || jIdSet.has(b.to_junction)) {
      recomputeBranchLength(b, jMap);
    }
  }
}

function currentGalleryTag() {
  const kind = document.getElementById('gallery-tag')?.value || '';
  if (!kind) return '';
  const num = Math.max(1, Number(document.getElementById('gallery-num')?.value) || 1);
  return `${kind}${num}`;
}

function uniqueJunctionName(base) {
  const used = new Set(state.junctions.map(j => j.id));
  if (!used.has(base)) return base;
  let k = 2;
  while (used.has(`${base}_${k}`)) k++;
  return `${base}_${k}`;
}

function createJunctionAtWorld(wx, wy, opts = {}) {
  const layer = opts.layer || activeLayer();
  const x = Number((wx * state.metersPerPixel).toFixed(2));
  const y = Number((-wy * state.metersPerPixel).toFixed(2));
  const z = opts.z !== undefined ? opts.z : computeDipRL(x, y, layer);
  const j = {
    id: opts.id ? uniqueJunctionName(opts.id) : nextJunctionId(layer),
    layerId: layer.id,
    wx, wy, x, y, z,
    is_surface: z === 0,
    rl_locked: Boolean(opts.rl_locked),
  };
  state.junctions.push(j);
  return j;
}

function createBranchObject(j1, j2, airwayType, extra = {}) {
  const dx = j2.x - j1.x, dy = j2.y - j1.y, dz = j2.z - j1.z;
  const len = extra.length_m ?? Math.max(1, Math.round(Math.hypot(dx, dy, dz) * 100) / 100);
  const isStopping = airwayType === 'stopping';
  return {
    id: nextBranchId(),
    from_junction: j1.id,
    to_junction: j2.id,
    length_m: len,
    area_m2: extra.area_m2 ?? (isStopping ? 10.0 : 12.0),
    perimeter_m: extra.perimeter_m ?? null,
    friction_k: extra.friction_k ?? 0.015,
    resistance_override: extra.resistance_override !== undefined ? extra.resistance_override : (isStopping ? 1200 : null),
    shock_loss_factor: extra.shock_loss_factor ?? 0.0,
    regulator_resistance: extra.regulator_resistance ?? 0,
    fan_id: extra.fan_id ?? '',
    airway_type: airwayType,
    ...(extra.galleryTag ? { galleryTag: extra.galleryTag } : {}),
    ...(extra.visual_waypoints ? { visual_waypoints: extra.visual_waypoints } : {}),
  };
}

function segmentIntersection2D(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax, rY = by - ay;
  const sX = dx - cx, sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = cx - ax, qpy = cy - ay;
  const tS = (qpx * sY - qpy * sX) / denom;
  const tB = (qpx * rY - qpy * rX) / denom;
  if (tS > 0.01 && tS < 0.99 && tB > 0.01 && tB < 0.99) {
    return { tS, tB, wx: ax + tS * rX, wy: ay + tS * rY };
  }
  return null;
}

function addBranchBetween(j1, j2, airwayType, skipHistory = false, bypassIntersect = false) {
  if (!j1 || !j2 || j1.id === j2.id) return null;
  if (!skipHistory) pushHistory();
  const tag = currentGalleryTag();
  if (!state.autoIntersect || bypassIntersect || j1.layerId !== j2.layerId) {
    const b = createBranchObject(j1, j2, airwayType, { galleryTag: tag });
    state.branches.push(b);
    if (!skipHistory) refreshUI();
    return b;
  }

  const jMap = new Map(state.junctions.map(j => [j.id, j]));
  const hits = [];
  for (const b of state.branches) {
    if (b.from_junction === j1.id || b.to_junction === j1.id || b.from_junction === j2.id || b.to_junction === j2.id) continue;
    const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
    if (!u || !v || u.layerId !== j1.layerId || v.layerId !== j1.layerId) continue;
    const hit = segmentIntersection2D(j1.wx, j1.wy, j2.wx, j2.wy, u.wx, u.wy, v.wx, v.wy);
    if (hit) hits.push({ branch: b, u, v, ...hit });
  }
  hits.sort((a, b) => a.tS - b.tS);

  let prevJ = j1;
  let splitCount = 0;
  for (const h of hits) {
    const sp = worldToScreen(h.wx, h.wy);
    let midJ = findNearestJunction(sp.x, sp.y, true, 8);
    if (!midJ) {
      let customId = null;
      const tA = tag, tB = h.branch.galleryTag || '';
      if (tA && tB && tA[0] !== tB[0]) {
        customId = tA[0] === 'L' ? `${tA}_${tB}` : `${tB}_${tA}`;
      }
      const midZ = Number((j1.z + h.tS * (j2.z - j1.z)).toFixed(2));
      midJ = createJunctionAtWorld(h.wx, h.wy, { z: midZ, id: customId });
      splitBranchAt({ branch: h.branch, u: h.u, v: h.v, t: h.tB }, midJ);
      splitCount++;
    }
    if (midJ.id !== prevJ.id) {
      state.branches.push(createBranchObject(prevJ, midJ, airwayType, { galleryTag: tag }));
      prevJ = midJ;
    }
  }
  const lastB = prevJ.id !== j2.id ? createBranchObject(prevJ, j2, airwayType, { galleryTag: tag }) : null;
  if (lastB) state.branches.push(lastB);
  if (!skipHistory) refreshUI();
  if (splitCount > 0) showToast(`Auto-intersected ${splitCount} crossing gallery(s)`, 'ok');
  return lastB;
}

function findBranchSplitCandidate(sx, sy, excludeIds = new Set(), maxDistPx = 10) {
  const jMap = new Map(state.junctions.map(j => [j.id, j]));
  let best = null, bestD = maxDistPx;
  for (const b of state.branches) {
    if (excludeIds.has(b.from_junction) || excludeIds.has(b.to_junction)) continue;
    const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
    if (!u || !v) continue;
    if (u.layerId !== state.activeLayerId || v.layerId !== state.activeLayerId) continue;
    const p1 = worldToScreen(u.wx, u.wy), p2 = worldToScreen(v.wx, v.wy);
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 4) continue;
    const t = ((sx - p1.x) * dx + (sy - p1.y) * dy) / len2;
    if (t <= 0.03 || t >= 0.97) continue;
    const px = p1.x + t * dx, py = p1.y + t * dy;
    const d = Math.hypot(sx - px, sy - py);
    if (d < bestD) {
      bestD = d;
      best = { branch: b, u, v, t, projWx: u.wx + t * (v.wx - u.wx), projWy: u.wy + t * (v.wy - u.wy) };
    }
  }
  return best;
}

function splitBranchAt(cand, midJ) {
  const b = cand.branch;
  const idx = state.branches.findIndex(x => x.id === b.id);
  if (idx < 0) return;
  const origLen = b.length_m || Math.max(1, Math.hypot(cand.v.x - cand.u.x, cand.v.y - cand.u.y, cand.v.z - cand.u.z));
  const len1 = Math.max(1, Math.round(origLen * cand.t * 100) / 100);
  const len2 = Math.max(1, Math.round(origLen * (1 - cand.t) * 100) / 100);
  const shared = {
    area_m2: b.area_m2,
    perimeter_m: b.perimeter_m ?? null,
    friction_k: b.friction_k,
    shock_loss_factor: b.shock_loss_factor ?? 0.0,
    regulator_resistance: b.regulator_resistance ?? 0,
    resistance_override: b.resistance_override ?? null,
    fan_id: b.fan_id || '',
    galleryTag: b.galleryTag || '',
  };
  const b1 = createBranchObject(cand.u, midJ, b.airway_type, { ...shared, length_m: len1 });
  const b2 = createBranchObject(midJ, cand.v, b.airway_type, { ...shared, length_m: len2 });
  state.branches.splice(idx, 1, b1, b2);
}

function resolveOrCreateJunctionAtScreen(sx, sy, wx, wy, excludeIds = new Set()) {
  const snapJ = findNearestJunction(sx, sy, true, 12);
  if (snapJ) return { j: snapJ, action: 'snap' };
  const split = findBranchSplitCandidate(sx, sy, excludeIds, 10);
  if (split) {
    const midZ = Number((split.u.z + split.t * (split.v.z - split.u.z)).toFixed(2));
    const midJ = createJunctionAtWorld(split.projWx, split.projWy, { z: midZ });
    splitBranchAt(split, midJ);
    return { j: midJ, action: 'split' };
  }
  return { j: createJunctionAtWorld(wx, wy), action: 'new' };
}

function computePanelGridPoints(p0, p1, p2, nHeadings, nCrosscuts) {
  const ux = p1.wx - p0.wx, uy = p1.wy - p0.wy;
  const uLen = Math.hypot(ux, uy) || 1;
  const nx = -uy / uLen, ny = ux / uLen;
  const vx = p2.wx - p0.wx, vy = p2.wy - p0.wy;
  const widthSigned = vx * nx + vy * ny;
  const grid = [];
  for (let h = 0; h < nHeadings; h++) {
    const fH = nHeadings > 1 ? h / (nHeadings - 1) : 0;
    const row = [];
    for (let c = 0; c < nCrosscuts; c++) {
      const fC = nCrosscuts > 1 ? c / (nCrosscuts - 1) : 0;
      row.push({ wx: p0.wx + fC * ux + fH * widthSigned * nx, wy: p0.wy + fC * uy + fH * widthSigned * ny });
    }
    grid.push(row);
  }
  return grid;
}

function generatePanelFromPts() {
  if (state.panelPts.length < 3) return;
  const nH = Math.max(2, Math.min(20, Number(document.getElementById('pan-headings').value) || 4));
  const nC = Math.max(2, Math.min(60, Number(document.getElementById('pan-crosscuts').value) || 8));
  const area = Math.max(1, Number(document.getElementById('pan-area').value) || 12.0);
  const fk = Math.max(0, Number(document.getElementById('pan-k').value) || 0.012);
  const intakeCnt = Math.max(1, Math.min(nH - 1, Number(document.getElementById('pan-intake-cnt').value) || 2));
  const autoStop = document.getElementById('pan-stoppings').checked;

  const grid = computePanelGridPoints(state.panelPts[0], state.panelPts[1], state.panelPts[2], nH, nC);
  pushHistory();
  const jGrid = [];
  for (let h = 0; h < nH; h++) {
    const row = [];
    for (let c = 0; c < nC; c++) {
      const sp = worldToScreen(grid[h][c].wx, grid[h][c].wy);
      const snap = findNearestJunction(sp.x, sp.y, true, 12);
      row.push(snap || createJunctionAtWorld(grid[h][c].wx, grid[h][c].wy));
    }
    jGrid.push(row);
  }
  for (let h = 0; h < nH; h++) {
    const hType = h < intakeCnt ? 'intake' : 'return';
    for (let c = 0; c < nC - 1; c++) {
      const u = hType === 'return' ? jGrid[h][c + 1] : jGrid[h][c];
      const v = hType === 'return' ? jGrid[h][c] : jGrid[h][c + 1];
      state.branches.push(createBranchObject(u, v, hType, { area_m2: area, friction_k: fk }));
    }
  }
  for (let c = 0; c < nC; c++) {
    const isFace = c === nC - 1;
    for (let h = 0; h < nH - 1; h++) {
      const isIso = h === intakeCnt - 1;
      if (isFace) {
        state.branches.push(createBranchObject(jGrid[h][c], jGrid[h + 1][c], 'working', { area_m2: area, friction_k: fk }));
      } else if (isIso && autoStop) {
        state.branches.push(createBranchObject(jGrid[h][c], jGrid[h + 1][c], 'stopping', { area_m2: 10.0, friction_k: fk, resistance_override: 1200 }));
      } else {
        const xcType = h < intakeCnt - 1 ? 'intake' : (isIso ? 'working' : 'return');
        state.branches.push(createBranchObject(jGrid[h][c], jGrid[h + 1][c], xcType, { area_m2: area, friction_k: fk }));
      }
    }
  }
  state.panelPts = [];
  document.getElementById('panel-popover').classList.add('hidden');
  refreshUI();
  showToast(`Stamped ${nH}×${nC} panel (${nH * nC} nodes)`, 'ok');
}

function interpolateUnlockedRLs() {
  const layer = activeLayer();
  const layerJs = state.junctions.filter(j => j.layerId === layer.id);
  const lockedAll = layerJs.filter(j => j.rl_locked);
  const unlocked = layerJs.filter(j => !j.rl_locked);
  if (!lockedAll.length) { showToast('Lock at least 1 junction RL on this seam first.', 'err'); return; }
  if (!unlocked.length) { showToast('All junctions on this seam are already RL-locked.', 'ok'); return; }

  const jMap = new Map(layerJs.map(j => [j.id, j]));
  const adj = new Map(layerJs.map(j => [j.id, []]));
  for (const b of state.branches) {
    if (b.airway_type === 'shaft') continue;
    const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
    if (!u || !v) continue;
    const dxy = Math.hypot(v.x - u.x, v.y - u.y);
    if (dxy > 1e-6 && Math.abs(v.z - u.z) / dxy > 0.25) continue;
    adj.get(u.id).push(v.id);
    adj.get(v.id).push(u.id);
  }

  function componentLockedFor(startId) {
    const visited = new Set([startId]);
    const q = [startId];
    const locks = [];
    while (q.length) {
      const cur = q.shift();
      const j = jMap.get(cur);
      if (j?.rl_locked) locks.push(j);
      for (const nxt of adj.get(cur) || []) {
        if (!visited.has(nxt)) { visited.add(nxt); q.push(nxt); }
      }
    }
    return locks.length ? locks : lockedAll;
  }

  function interpPoint(px, py, ctrls) {
    if (ctrls.length >= 3) {
      const sorted = [...ctrls].sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
      const maxCheck = Math.min(sorted.length, 10);
      for (let i = 0; i < maxCheck - 2; i++) {
        for (let j = i + 1; j < maxCheck - 1; j++) {
          for (let k = j + 1; k < maxCheck; k++) {
            const a = sorted[i], b = sorted[j], c = sorted[k];
            const det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
            if (Math.abs(det) < 1e-6) continue;
            const w1 = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / det;
            const w2 = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / det;
            const w3 = 1 - w1 - w2;
            if (w1 >= -1e-4 && w2 >= -1e-4 && w3 >= -1e-4) {
              return Number((w1 * a.z + w2 * b.z + w3 * c.z).toFixed(2));
            }
          }
        }
      }
    }
    let num = 0, den = 0;
    for (const c of ctrls) {
      const d2 = (c.x - px) ** 2 + (c.y - py) ** 2;
      if (d2 < 1e-6) return c.z;
      const w = 1 / d2;
      num += w * c.z;
      den += w;
    }
    return Number((num / den).toFixed(2));
  }

  pushHistory();
  const changed = new Set();
  for (const j of unlocked) {
    j.z = interpPoint(j.x, j.y, componentLockedFor(j.id));
    j.is_surface = j.z === 0;
    changed.add(j.id);
  }
  recomputeConnectedBranchLengths(changed);
  refreshUI();
  showToast(`Interpolated RL for ${changed.size} unlocked junction(s)`, 'ok');
}

let _skelWorker = null;
let _skelReqId = 0;
const _skelPending = new Map();

const INLINE_SKEL_SRC = `
self.onmessage = function(e) {
  const { id, width, height, rgbaBuffer, seedX, seedY, tolerance } = e.data;
  try {
    const rgba = new Uint8ClampedArray(rgbaBuffer);
    const mask = new Uint8Array(width * height);
    const idx0 = (seedY * width + seedX) * 4;
    const r0 = rgba[idx0], g0 = rgba[idx0+1], b0 = rgba[idx0+2], maxD2 = tolerance * tolerance * 3;
    const q = new Int32Array(width * height); let h = 0, t = 0;
    mask[seedY * width + seedX] = 1; q[t++] = seedY * width + seedX;
    while (h < t) {
      const p = q[h++], x = p % width, y = (p - x) / width;
      const push = np => { if (!mask[np]) { const i = np*4, dr=rgba[i]-r0, dg=rgba[i+1]-g0, db=rgba[i+2]-b0; if (dr*dr+dg*dg+db*db<=maxD2) { mask[np]=1; q[t++]=np; } } };
      if (x > 0) push(p-1); if (x+1 < width) push(p+1); if (y > 0) push(p-width); if (y+1 < height) push(p+width);
    }
    const dil = new Uint8Array(width*height), img = new Uint8Array(width*height);
    for (let y=1; y<height-1; y++) for (let x=1; x<width-1; x++) { const p=y*width+x; if (mask[p]||mask[p-1]||mask[p+1]||mask[p-width]||mask[p+width]) dil[p]=1; }
    for (let y=1; y<height-1; y++) for (let x=1; x<width-1; x++) { const p=y*width+x; if (dil[p]&&dil[p-1]&&dil[p+1]&&dil[p-width]&&dil[p+width]) img[p]=1; }
    const rem=[]; let ch=true, it=0;
    while (ch && it++<200) { ch=false; for (let s=0; s<2; s++) { rem.length=0; for (let y=1; y<height-1; y++) for (let x=1; x<width-1; x++) {
      const p=y*width+x; if (!img[p]) continue;
      const p2=img[p-width],p3=img[p-width+1],p4=img[p+1],p5=img[p+width+1],p6=img[p+width],p7=img[p+width-1],p8=img[p-1],p9=img[p-width-1];
      const B=p2+p3+p4+p5+p6+p7+p8+p9; if (B<2||B>6) continue;
      const A=(!p2&&p3)+(!p3&&p4)+(!p4&&p5)+(!p5&&p6)+(!p6&&p7)+(!p7&&p8)+(!p8&&p9)+(!p9&&p2); if (A!==1) continue;
      if (s===0?(p2*p4*p6===0&&p4*p6*p8===0):(p2*p4*p8===0&&p2*p6*p8===0)) rem.push(p);
    } if (rem.length) { ch=true; for (const p of rem) img[p]=0; } } }
    const dirs=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]], kps=[], spx=[];
    for (let y=1; y<height-1; y++) for (let x=1; x<width-1; x++) { const p=y*width+x; if (!img[p]) continue; spx.push(p); let n=0; for (const [dx,dy] of dirs) if (img[(y+dy)*width+x+dx]) n++; if (n===1||n>=3) kps.push({x,y,p}); }
    if (spx.length<3) { self.postMessage({id,ok:true,graph:{nodes:[],edges:[]}}); return; }
    if (!kps.length) { const a=spx[0],b=spx[(spx.length/2)|0]; kps.push({x:a%width,y:(a/width)|0,p:a},{x:b%width,y:(b/width)|0,p:b}); }
    const cid=new Int32Array(width*height).fill(-1), nodes=[], used=new Uint8Array(kps.length);
    for (let i=0; i<kps.length; i++) { if (used[i]) continue; const cl=[kps[i]]; used[i]=1;
      for (let m=0; m<cl.length; m++) for (let j=0; j<kps.length; j++) if (!used[j]&&Math.hypot(kps[j].x-cl[m].x,kps[j].y-cl[m].y)<=6) { used[j]=1; cl.push(kps[j]); }
      const ni=nodes.length; let sx=0,sy=0; for (const k of cl) { sx+=k.x; sy+=k.y; cid[k.p]=ni; } nodes.push({x:sx/cl.length,y:sy/cl.length,members:cl});
    }
    const vis=new Uint8Array(width*height), edges=[], seen=new Set();
    const rdp=(pts,eps)=>{ if (pts.length<=2) return pts; let md=0,ix=0,a=pts[0],b=pts[pts.length-1],dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
      for (let i=1;i<pts.length-1;i++){ const d=l2===0?Math.hypot(pts[i].x-a.x,pts[i].y-a.y):Math.hypot(pts[i].x-(a.x+((pts[i].x-a.x)*dx+(pts[i].y-a.y)*dy)/l2*dx),pts[i].y-(a.y+((pts[i].x-a.x)*dx+(pts[i].y-a.y)*dy)/l2*dy)); if(d>md){md=d;ix=i;} }
      return md>eps ? rdp(pts.slice(0,ix+1),eps).slice(0,-1).concat(rdp(pts.slice(ix),eps)) : [a,b];
    };
    for (let u=0; u<nodes.length; u++) for (const kp of nodes[u].members) for (const [dx,dy] of dirs) {
      const nx=kp.x+dx, ny=kp.y+dy, np=ny*width+nx; if (nx<=0||ny<=0||nx>=width-1||ny>=height-1||!img[np]||vis[np]||cid[np]===u) continue;
      const ch=[{x:nodes[u].x,y:nodes[u].y}]; let cur=np, tgt=cid[cur];
      while (cur>=0 && tgt<0) { vis[cur]=1; const cx=cur%width, cy=(cur-cx)/width; ch.push({x:cx,y:cy}); let nxt=-1;
        for (const [ddx,ddy] of dirs) { const tx=cx+ddx,ty=cy+ddy,tp=ty*width+tx; if (tx<=0||ty<=0||tx>=width-1||ty>=height-1||!img[tp]) continue;
          if (cid[tp]>=0&&cid[tp]!==u){ tgt=cid[tp]; nxt=tp; break; } if (!vis[tp]&&cid[tp]<0){ nxt=tp; break; } }
        if (tgt>=0) break; cur=nxt;
      }
      if (tgt>=0 && tgt!==u) { ch.push({x:nodes[tgt].x,y:nodes[tgt].y}); const key=u<tgt?u+':'+tgt:tgt+':'+u;
        if (!seen.has(key)){ seen.add(key); edges.push({fromIdx:u,toIdx:tgt,waypoints:rdp(ch,3.0)}); } }
    }
    self.postMessage({id,ok:true,graph:{nodes:nodes.map(n=>({x:n.x,y:n.y})),edges}});
  } catch (err) { self.postMessage({id,ok:false,error:String(err)}); }
};`;

function getSkeletonWorker() {
  if (_skelWorker) return _skelWorker;
  const attach = w => {
    w.onmessage = e => {
      const cb = _skelPending.get(e.data.id);
      if (cb) { _skelPending.delete(e.data.id); cb(e.data); }
    };
    return w;
  };
  try {
    _skelWorker = attach(new Worker('./js/skeleton_worker.js'));
  } catch {
    const blob = new Blob([INLINE_SKEL_SRC], { type: 'application/javascript' });
    _skelWorker = attach(new Worker(URL.createObjectURL(blob)));
  }
  return _skelWorker;
}

function runMagicWandAt(wx, wy) {
  const layer = activeLayer();
  if (!layer.image) { showToast('Load a raster plan image on the active layer first.', 'err'); return; }
  const ix = Math.round(wx - (layer.ox || 0));
  const iy = Math.round(wy - (layer.oy || 0));
  if (ix < 0 || iy < 0 || ix >= layer.image.width || iy >= layer.image.height) {
    showToast('Click inside the raster plan image.', 'err');
    return;
  }
  const half = 600;
  const x0 = Math.max(0, ix - half), y0 = Math.max(0, iy - half);
  const x1 = Math.min(layer.image.width, ix + half), y1 = Math.min(layer.image.height, iy + half);
  const w = x1 - x0, h = y1 - y0;
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const octx = off.getContext('2d');
  octx.drawImage(layer.image, x0, y0, w, h, 0, 0, w, h);
  const imgData = octx.getImageData(0, 0, w, h);
  const tol = Number(document.getElementById('wand-tol').value) || 32;
  const reqId = ++_skelReqId;
  showToast('Skeletonizing corridor...');

  _skelPending.set(reqId, res => {
    if (!res.ok) { showToast(`Magic Wand error: ${res.error}`, 'err'); return; }
    const { nodes, edges } = res.graph;
    if (!nodes.length || !edges.length) { showToast('No corridor skeleton found — try adjusting Tolerance.', 'err'); return; }
    pushHistory();
    const createdJ = nodes.map(n => {
      const nwx = x0 + n.x + (layer.ox || 0);
      const nwy = y0 + n.y + (layer.oy || 0);
      const sp = worldToScreen(nwx, nwy);
      return findNearestJunction(sp.x, sp.y, true, 12) || createJunctionAtWorld(nwx, nwy, { layer });
    });
    const edgeType = document.getElementById('default-edge-type').value;
    const mpp = state.metersPerPixel || 1.0;
    let addedE = 0;
    for (const ed of edges) {
      const u = createdJ[ed.fromIdx], v = createdJ[ed.toIdx];
      if (!u || !v || u.id === v.id) continue;
      const wps = (ed.waypoints || []).map((pt, idx) => {
        const pwx = x0 + pt.x + (layer.ox || 0), pwy = y0 + pt.y + (layer.oy || 0);
        const px = Number((pwx * mpp).toFixed(2)), py = Number((-pwy * mpp).toFixed(2));
        const t = ed.waypoints.length > 1 ? idx / (ed.waypoints.length - 1) : 0;
        const pz = Number((u.z + t * (v.z - u.z)).toFixed(2));
        return [px, py, pz];
      });
      const b = createBranchObject(u, v, edgeType, { visual_waypoints: wps.length > 2 ? wps : null });
      recomputeBranchLength(b, new Map([[u.id, u], [v.id, v]]));
      state.branches.push(b);
      addedE++;
    }
    refreshUI();
    showToast(`Traced ${createdJ.length} nodes, ${addedE} branch(es)`, 'ok');
  });

  const buf = imgData.data.buffer;
  getSkeletonWorker().postMessage({
    id: reqId, width: w, height: h, rgbaBuffer: buf,
    seedX: ix - x0, seedY: iy - y0, tolerance: tol,
  }, [buf]);
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (!e.ctrlKey && (state.trackpadPan || e.shiftKey)) {
    state.cam.x -= e.deltaX || (e.shiftKey && Math.abs(e.deltaY) > 0 && !state.trackpadPan ? e.deltaY : 0);
    state.cam.y -= (e.shiftKey && !state.trackpadPan) ? 0 : e.deltaY;
    draw();
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
  const wBefore = screenToWorld(sx, sy);
  const factor = e.deltaY < 0 ? 1.12 : 0.89;
  state.cam.zoom = Math.max(0.1, Math.min(10, state.cam.zoom * factor));
  state.cam.x = sx - wBefore.x * state.cam.zoom;
  state.cam.y = sy - wBefore.y * state.cam.zoom;
  draw();
}, { passive: false });

function finishPolyline() {
  state.polyPrevJ = null;
  state.dragMouse = null;
  if (document.getElementById('gallery-tag')?.value) {
    const numEl = document.getElementById('gallery-num');
    numEl.value = (Number(numEl.value) || 1) + 1;
  }
  draw();
  showToast('Polyline finished');
}

canvas.addEventListener('dblclick', () => {
  if (state.mode === 'polyline' && state.polyPrevJ) finishPolyline();
});

canvas.addEventListener('pointerdown', e => {
  if (state.pinchActive) return;
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
  if (e.button === 1 || e.button === 2 || (e.button === 0 && (state.spaceDown || state.mode === 'pan'))) {
    state.panning = true;
    state.panMoved = false;
    state.panStart = { x: e.clientX, y: e.clientY, sx, sy, button: e.button };
    state.panLast = { x: e.clientX, y: e.clientY };
    canvas.style.cursor = 'grabbing';
    return;
  }
  const w = screenToWorld(sx, sy);

  if (state.viewMode !== 'top' && (state.mode === 'junction' || state.mode === 'polyline' || state.mode === 'panel' || state.mode === 'wand' || state.mode === 'scale')) {
    showToast('Switch to Top (X-Y) view to place or trace', 'err');
    return;
  }

  if (state.mode === 'junction') {
    pushHistory();
    const res = resolveOrCreateJunctionAtScreen(sx, sy, w.x, w.y);
    state.selected = { kind: 'junction', id: res.j.id };
    refreshUI();
    if (res.action === 'split') showToast(`Split branch at ${res.j.id}`, 'ok');
  } else if (state.mode === 'polyline') {
    pushHistory();
    const excl = state.polyPrevJ ? new Set([state.polyPrevJ.id]) : new Set();
    const res = resolveOrCreateJunctionAtScreen(sx, sy, w.x, w.y, excl);
    if (state.polyPrevJ && res.j.id !== state.polyPrevJ.id) {
      addBranchBetween(state.polyPrevJ, res.j, document.getElementById('default-edge-type').value, true, e.altKey);
    }
    state.polyPrevJ = res.j;
    state.dragMouse = { x: sx, y: sy };
    state.selected = { kind: 'junction', id: res.j.id };
    refreshUI();
  } else if (state.mode === 'panel') {
    if (state.panelPts.length >= 3) {
      state.panelPts = [];
      document.getElementById('panel-popover').classList.add('hidden');
    }
    state.panelPts.push({ wx: w.x, wy: w.y });
    if (state.panelPts.length === 3) document.getElementById('panel-popover').classList.remove('hidden');
    draw();
  } else if (state.mode === 'wand') {
    runMagicWandAt(w.x, w.y);
  } else if (state.mode === 'edge') {
    const hitJ = findNearestJunction(sx, sy, state.viewMode === 'top');
    if (hitJ) { state.dragStartJ = hitJ; state.dragMouse = { x: sx, y: sy }; }
  } else if (state.mode === 'select') {
    const additive = e.ctrlKey || e.metaKey || !!state.multiSelectTouch;
    const hitJ = findNearestJunction(sx, sy, false);
    if (hitJ) {
      if (additive) {
        if (state.selected?.kind === 'junction') state.multiSelected.junctions.add(state.selected.id);
        if (state.selected?.kind === 'branch') state.multiSelected.branches.add(state.selected.id);
        state.selected = null;
        if (state.multiSelected.junctions.has(hitJ.id)) state.multiSelected.junctions.delete(hitJ.id);
        else state.multiSelected.junctions.add(hitJ.id);
      } else {
        state.multiSelected.junctions.clear();
        state.multiSelected.branches.clear();
        state.selected = { kind: 'junction', id: hitJ.id };
        if (state.viewMode !== 'iso') {
          state.draggingJ = hitJ;
          state.dragMoved = false;
        }
      }
    } else {
      const hitB = findNearestBranch(sx, sy);
      if (hitB) {
        if (additive) {
          if (state.selected?.kind === 'junction') state.multiSelected.junctions.add(state.selected.id);
          if (state.selected?.kind === 'branch') state.multiSelected.branches.add(state.selected.id);
          state.selected = null;
          if (state.multiSelected.branches.has(hitB.id)) state.multiSelected.branches.delete(hitB.id);
          else state.multiSelected.branches.add(hitB.id);
        } else {
          state.multiSelected.junctions.clear();
          state.multiSelected.branches.clear();
          state.selected = { kind: 'branch', id: hitB.id };
        }
      } else {
        state.marquee = { x1: sx, y1: sy, x2: sx, y2: sy, additive };
        if (!additive) {
          state.selected = null;
          state.multiSelected.junctions.clear();
          state.multiSelected.branches.clear();
        }
      }
    }
    refreshUI();
  } else if (state.mode === 'scale') {
    if (state.scalePts.length >= 2) state.scalePts = [];
    state.scalePts.push({ wx: w.x, wy: w.y });
    if (state.scalePts.length === 2) {
      const pxDist = Math.hypot(state.scalePts[1].wx - state.scalePts[0].wx, state.scalePts[1].wy - state.scalePts[0].wy);
      document.getElementById('scale-px-info').textContent = `Measured: ${pxDist.toFixed(1)} px`;
      document.getElementById('scale-popover').classList.remove('hidden');
      document.getElementById('scale-real-m').focus();
    }
    draw();
  }
});

window.addEventListener('pointermove', e => {
  if (state.panning && state.panLast) {
    if (!state.panMoved && state.panStart && Math.hypot(e.clientX - state.panStart.x, e.clientY - state.panStart.y) >= 4) {
      state.panMoved = true;
    }
    if (state.panMoved) {
      state.cam.x += e.clientX - state.panLast.x;
      state.cam.y += e.clientY - state.panLast.y;
      draw();
    }
    state.panLast = { x: e.clientX, y: e.clientY };
    return;
  }
  if ((state.mode === 'edge' && state.dragStartJ) || (state.mode === 'polyline' && state.polyPrevJ) || (state.mode === 'panel' && state.panelPts.length > 0 && state.panelPts.length < 3)) {
    const rect = canvas.getBoundingClientRect();
    state.dragMouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    draw();
  }
  if (state.mode === 'select' && state.marquee) {
    const rect = canvas.getBoundingClientRect();
    state.marquee.x2 = e.clientX - rect.left;
    state.marquee.y2 = e.clientY - rect.top;
    draw();
  }
  if (state.mode === 'select' && state.draggingJ) {
    if (state.viewMode === 'iso') return;
    if (!state.dragMoved) { pushHistory(); state.dragMoved = true; }
    const rect = canvas.getBoundingClientRect();
    const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const j = state.draggingJ;
    const mpp = state.metersPerPixel || 1.0;
    if (state.viewMode === 'top') {
      j.wx = w.x; j.wy = w.y;
      j.x = Number((w.x * mpp).toFixed(2));
      j.y = Number((-w.y * mpp).toFixed(2));
    } else if (state.viewMode === 'xz') {
      j.z = Number((-w.y * mpp).toFixed(2));
      j.is_surface = j.z === 0;
      j.rl_locked = true;
      if (e.shiftKey) {
        j.wx = w.x;
        j.x = Number((w.x * mpp).toFixed(2));
      }
    } else if (state.viewMode === 'yz') {
      j.z = Number((-w.y * mpp).toFixed(2));
      j.is_surface = j.z === 0;
      j.rl_locked = true;
      if (e.shiftKey) {
        j.wy = -w.x;
        j.y = Number((w.x * mpp).toFixed(2));
      }
    }
    recomputeConnectedBranchLengths(new Set([j.id]));
    renderInspector();
    draw();
  }
});

window.addEventListener('pointerup', e => {
  if (state.panning) {
    const wasClickRight = !state.panMoved && state.panStart?.button === 2;
    const sx = state.panStart?.sx ?? 0, sy = state.panStart?.sy ?? 0;
    state.panning = false;
    state.panLast = null;
    state.panStart = null;
    canvas.style.cursor = state.spaceDown ? 'grab' : 'crosshair';
    if (wasClickRight) {
      const hitJ = findNearestJunction(sx, sy, false, 14);
      if (hitJ) {
        state.selected = { kind: 'junction', id: hitJ.id };
        refreshUI(false);
        document.getElementById('ij-z')?.focus();
        showToast(`Inspecting ${hitJ.id}`);
        return;
      }
      const hitB = findNearestBranch(sx, sy, 10);
      if (hitB) {
        state.selected = { kind: 'branch', id: hitB.id };
        refreshUI(false);
        document.getElementById('ib-type')?.focus();
        showToast(`Inspecting ${hitB.id}`);
        return;
      }
      if (state.mode === 'polyline' && state.polyPrevJ) finishPolyline();
    }
    return;
  }
  if (state.marquee) {
    const m = state.marquee;
    state.marquee = null;
    if (Math.hypot(m.x2 - m.x1, m.y2 - m.y1) >= 5) {
      const minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2);
      const minY = Math.min(m.y1, m.y2), maxY = Math.max(m.y1, m.y2);
      const visMap = new Map(state.layers.map(l => [l.id, l.visible !== false]));
      const jMap = new Map(state.junctions.map(j => [j.id, j]));
      for (const j of state.junctions) {
        if (visMap.get(j.layerId) === false) continue;
        const p = junctionToScreen(j);
        if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) state.multiSelected.junctions.add(j.id);
      }
      for (const b of state.branches) {
        const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
        if (!u || !v) continue;
        if (visMap.get(u.layerId) === false && visMap.get(v.layerId) === false) continue;
        const p1 = junctionToScreen(u), p2 = junctionToScreen(v);
        const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
        if ((mx >= minX && mx <= maxX && my >= minY && my <= maxY) ||
            (state.multiSelected.junctions.has(u.id) && state.multiSelected.junctions.has(v.id))) {
          state.multiSelected.branches.add(b.id);
        }
      }
      const tot = state.multiSelected.junctions.size + state.multiSelected.branches.size;
      if (tot > 0) showToast(`Selected ${state.multiSelected.junctions.size}J, ${state.multiSelected.branches.size}B`);
    }
    refreshUI(false);
    return;
  }
  if (state.draggingJ) {
    if (state.dragMoved) saveSession();
    state.draggingJ = null;
    state.dragMoved = false;
    return;
  }
  if (state.mode === 'edge' && state.dragStartJ) {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    let targetJ = findNearestJunction(sx, sy, state.viewMode === 'top', 14);
    if (!targetJ && state.viewMode === 'top') {
      const split = findBranchSplitCandidate(sx, sy, new Set([state.dragStartJ.id]), 10);
      if (split) {
        pushHistory();
        const midZ = Number((split.u.z + split.t * (split.v.z - split.u.z)).toFixed(2));
        targetJ = createJunctionAtWorld(split.projWx, split.projWy, { z: midZ });
        splitBranchAt(split, targetJ);
        addBranchBetween(state.dragStartJ, targetJ, document.getElementById('default-edge-type').value, true, e.altKey);
        refreshUI();
        showToast(`Connected & split branch at ${targetJ.id}`, 'ok');
        targetJ = null;
      }
    }
    if (targetJ && targetJ.id !== state.dragStartJ.id) {
      addBranchBetween(state.dragStartJ, targetJ, document.getElementById('default-edge-type').value, false, e.altKey);
    }
    state.dragStartJ = null;
    state.dragMouse = null;
    draw();
  }
});

function updateStatusPill() {
  const labels = {
    pan: 'Mode: Pan / Move View (1-finger drag to pan; 2-finger pinch to zoom)',
    junction: 'Mode: + Junction (Click to place; snaps 12px or splits branch 10px)',
    edge: 'Mode: Connect Edge (Drag Junction A to Junction B or branch)',
    polyline: 'Mode: Polyline (Click chain; Esc / Right-Click / Dbl-Click to finish)',
    panel: 'Mode: Stamp Panel (Click 1: Origin, Click 2: Heading end, Click 3: Width)',
    wand: 'Mode: Magic Wand (Click inside a raster gallery corridor to auto-trace)',
    select: 'Mode: Select / Move (Click or drag junction, click branch)',
    scale: 'Mode: Calibrate Scale (Click 2 known points on raster plan)',
  };
  if (state.viewMode === 'xz') {
    statusPill.textContent = 'Front (X–Z): Drag Z only (Shift+Drag for X+Z) • Branch connect OK • Placement locked';
  } else if (state.viewMode === 'yz') {
    statusPill.textContent = 'Side (Y–Z): Drag Z only (Shift+Drag for Y+Z) • Branch connect OK • Placement locked';
  } else if (state.viewMode === 'iso') {
    statusPill.textContent = 'Isometric: Movement locked • Select & Branch connect OK';
  } else {
    statusPill.textContent = labels[state.mode] || '';
  }
}

function setMode(mode) {
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  state.mode = mode;
  state.polyPrevJ = null;
  state.panelPts = [];
  document.getElementById('panel-popover').classList.add('hidden');
  document.getElementById('wand-tol-wrap').classList.toggle('hidden', mode !== 'wand');
  updateStatusPill();
  if (typeof updateMobileDigitizerPills === 'function') updateMobileDigitizerPills();
  draw();
}

document.getElementById('wand-tol').addEventListener('input', e => {
  document.getElementById('wand-tol-val').textContent = e.target.value;
});
document.getElementById('pan-apply').addEventListener('click', generatePanelFromPts);
document.getElementById('pan-cancel').addEventListener('click', () => {
  state.panelPts = [];
  document.getElementById('panel-popover').classList.add('hidden');
  draw();
});
['pan-headings', 'pan-crosscuts'].forEach(id => {
  document.getElementById(id).addEventListener('input', draw);
});
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});
document.getElementById('btn-undo').addEventListener('click', undo);
document.getElementById('btn-redo').addEventListener('click', redo);

document.getElementById('scale-apply').addEventListener('click', () => {
  if (state.scalePts.length !== 2) return;
  const pxDist = Math.hypot(state.scalePts[1].wx - state.scalePts[0].wx, state.scalePts[1].wy - state.scalePts[0].wy);
  const realM = Number(document.getElementById('scale-real-m').value);
  if (realM > 0 && pxDist > 1) {
    pushHistory();
    state.metersPerPixel = realM / pxDist;
    for (const j of state.junctions) {
      j.x = Number((j.wx * state.metersPerPixel).toFixed(2));
      j.y = Number((-j.wy * state.metersPerPixel).toFixed(2));
    }
    const jMap = new Map(state.junctions.map(n => [n.id, n]));
    for (const b of state.branches) recomputeBranchLength(b, jMap);
    document.getElementById('scale-readout').textContent = `${state.metersPerPixel.toFixed(4)} m/px`;
    showToast(`Scale calibrated: ${state.metersPerPixel.toFixed(4)} m/px`, 'ok');
    refreshUI();
  }
  state.scalePts = [];
  document.getElementById('scale-popover').classList.add('hidden');
  draw();
});
document.getElementById('scale-cancel').addEventListener('click', () => {
  state.scalePts = [];
  document.getElementById('scale-popover').classList.add('hidden');
  draw();
});

document.getElementById('btn-add-layer').addEventListener('click', () => {
  pushHistory();
  const used = new Set(state.layers.map(l => l.id));
  let n = state.layers.length + 1;
  while (used.has(`L${n}`)) n++;
  const layer = {
    id: `L${n}`, name: `Seam ${n}`, z: -120 * n, visible: true, image: null, dxfLines: null, imageName: '',
    opacity: 0.85, ox: 0, oy: 0, dipEnabled: false, dipRefRL: -120 * n, dipAz: 90, dipAngle: 5, dipRefX: 0, dipRefY: 0,
  };
  state.layers.push(layer);
  state.activeLayerId = layer.id;
  refreshUI();
});

document.getElementById('btn-del-layer').addEventListener('click', () => {
  if (state.layers.length <= 1) { showToast('Cannot delete the only seam layer.', 'err'); return; }
  const cur = activeLayer();
  pushHistory();
  const delIds = new Set(state.junctions.filter(j => j.layerId === cur.id).map(j => j.id));
  state.junctions = state.junctions.filter(j => j.layerId !== cur.id);
  state.branches = state.branches.filter(b => !delIds.has(b.from_junction) && !delIds.has(b.to_junction));
  state.layers = state.layers.filter(l => l.id !== cur.id);
  state.activeLayerId = state.layers[0].id;
  state.selected = null;
  refreshUI();
  showToast(`Deleted layer ${cur.name}`);
});

document.getElementById('btn-move-layer-items').addEventListener('click', () => {
  const cur = activeLayer();
  const targetId = document.getElementById('move-layer-target').value;
  const target = state.layers.find(l => l.id === targetId);
  if (!target || target.id === cur.id) return;
  const moving = state.junctions.filter(j => j.layerId === cur.id);
  if (!moving.length) { showToast(`No junctions in ${cur.name} to move`); return; }
  pushHistory();
  for (const j of moving) j.layerId = target.id;
  refreshUI();
  showToast(`Moved ${moving.length} junction(s) from ${cur.name} to ${target.name}`, 'ok');
});

document.getElementById('layer-name').addEventListener('input', e => { activeLayer().name = e.target.value; renderLayerList(); saveSession(); });
document.getElementById('layer-z').addEventListener('change', e => {
  const cur = activeLayer();
  const newZ = Number(e.target.value) || 0;
  pushHistory();
  cur.z = newZ;
  if (!cur.dipEnabled) {
    const changed = new Set();
    for (const j of state.junctions) {
      if (j.layerId === cur.id && !j.rl_locked) { j.z = newZ; j.is_surface = newZ === 0; changed.add(j.id); }
    }
    if (changed.size) recomputeConnectedBranchLengths(changed);
  }
  refreshUI();
});
document.getElementById('layer-opacity').addEventListener('input', e => { activeLayer().opacity = Number(e.target.value); renderLayerList(); draw(); });
document.getElementById('layer-ox').addEventListener('input', e => { activeLayer().ox = Number(e.target.value) || 0; saveSession(); draw(); });
document.getElementById('layer-oy').addEventListener('input', e => { activeLayer().oy = Number(e.target.value) || 0; saveSession(); draw(); });
document.getElementById('dip-enabled').addEventListener('change', e => { activeLayer().dipEnabled = e.target.checked; saveSession(); });
document.getElementById('dip-ref-rl').addEventListener('input', e => { activeLayer().dipRefRL = Number(e.target.value); saveSession(); });
document.getElementById('dip-az').addEventListener('input', e => { activeLayer().dipAz = Number(e.target.value) || 0; saveSession(); });
document.getElementById('dip-angle').addEventListener('input', e => { activeLayer().dipAngle = Number(e.target.value) || 0; saveSession(); });
document.getElementById('dip-rx').addEventListener('input', e => { activeLayer().dipRefX = Number(e.target.value) || 0; saveSession(); });
document.getElementById('dip-ry').addEventListener('input', e => { activeLayer().dipRefY = Number(e.target.value) || 0; saveSession(); });
document.getElementById('btn-interp-rl').addEventListener('click', interpolateUnlockedRLs);
document.getElementById('chk-ghost-layers').addEventListener('change', draw);

function parseAsciiDxfPolylines(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const polys = [];
  let i = 0, inEnt = false;
  while (i + 1 < lines.length) {
    const code = lines[i].trim(), val = lines[i + 1].trim();
    i += 2;
    if (code === '2' && val === 'ENTITIES') { inEnt = true; continue; }
    if (inEnt && code === '0' && val === 'ENDSEC') break;
    if (!inEnt) continue;
    if (code === '0' && val === 'LINE') {
      const a = [0, 0], b = [0, 0];
      while (i + 1 < lines.length && lines[i].trim() !== '0') {
        const c = lines[i].trim(), v = Number(lines[i + 1].trim());
        i += 2;
        if (c === '10') a[0] = v; else if (c === '20') a[1] = v;
        else if (c === '11') b[0] = v; else if (c === '21') b[1] = v;
      }
      polys.push([a, b]);
    } else if (code === '0' && val === 'LWPOLYLINE') {
      const pts = []; let cur = null;
      while (i + 1 < lines.length && lines[i].trim() !== '0') {
        const c = lines[i].trim(), v = Number(lines[i + 1].trim());
        i += 2;
        if (c === '10') { if (cur) pts.push(cur); cur = [v, 0]; }
        else if (c === '20' && cur) cur[1] = v;
      }
      if (cur) pts.push(cur);
      if (pts.length >= 2) polys.push(pts);
    } else if (code === '0' && val === 'POLYLINE') {
      const pts = [];
      while (i + 1 < lines.length) {
        const c = lines[i].trim(), v = lines[i + 1].trim();
        i += 2;
        if (c === '0' && v === 'SEQEND') break;
        if (c === '0' && v === 'VERTEX') {
          const pt = [0, 0];
          while (i + 1 < lines.length && lines[i].trim() !== '0') {
            const vc = lines[i].trim(), vv = Number(lines[i + 1].trim());
            i += 2;
            if (vc === '10') pt[0] = vv; else if (vc === '20') pt[1] = vv;
          }
          pts.push(pt);
        }
      }
      if (pts.length >= 2) polys.push(pts);
    }
  }
  return polys;
}

document.getElementById('layer-img-input').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const targetLayer = activeLayer();
  if (file.name.toLowerCase().endsWith('.dxf')) {
    try {
      const polys = parseAsciiDxfPolylines(await file.text());
      if (!polys.length) throw new Error('No LINE/LWPOLYLINE/POLYLINE entities found.');
      targetLayer.dxfLines = polys;
      targetLayer.image = null;
      targetLayer.imageName = file.name;
      targetLayer.visible = true;
      renderLayerList();
      draw();
      showToast(`Loaded ${file.name} (${polys.length} entities)`, 'ok');
      window.MV3D_TELEMETRY?.trackEvent('dxf_imported', '/digitizer', { entities: polys.length });
    } catch (err) {
      showToast(`DXF load error: ${err.message}`, 'err');
    }
    e.target.value = '';
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    targetLayer.image = img;
    targetLayer.dxfLines = null;
    targetLayer.imageName = file.name;
    targetLayer.visible = true;
    renderLayerList();
    draw();
    showToast(`Loaded ${file.name} (${img.width}×${img.height})`, 'ok');
  };
  img.src = url;
  e.target.value = '';
});

document.getElementById('btn-clear-layer-img').addEventListener('click', () => {
  const cur = activeLayer();
  cur.image = null; cur.dxfLines = null; cur.imageName = '';
  renderLayerList();
  draw();
  showToast(`Cleared underlay from ${cur.name}`);
});

const leftSb = document.getElementById('left-sidebar');
const rightSb = document.getElementById('right-sidebar');
const resizerL = document.getElementById('resizer-left');
const resizerR = document.getElementById('resizer-right');
const btnExpL = document.getElementById('btn-expand-left');
const btnExpR = document.getElementById('btn-expand-right');

function setLeftCollapsed(c) { leftSb.classList.toggle('collapsed', c); resizerL.classList.toggle('hidden', c); btnExpL.classList.toggle('hidden', !c); resizeCanvas(); }
function setRightCollapsed(c) { rightSb.classList.toggle('collapsed', c); resizerR.classList.toggle('hidden', c); btnExpR.classList.toggle('hidden', !c); resizeCanvas(); }
document.getElementById('btn-collapse-left').addEventListener('click', () => setLeftCollapsed(true));
btnExpL.addEventListener('click', () => setLeftCollapsed(false));
document.getElementById('btn-collapse-right').addEventListener('click', () => setRightCollapsed(true));
btnExpR.addEventListener('click', () => setRightCollapsed(false));

function initResizer(resizerEl, sidebarEl, isLeft) {
  let active = false, startX = 0, startW = 0;
  resizerEl.addEventListener('pointerdown', e => {
    active = true; startX = e.clientX; startW = sidebarEl.getBoundingClientRect().width;
    resizerEl.classList.add('dragging');
    resizerEl.setPointerCapture(e.pointerId);
  });
  resizerEl.addEventListener('pointermove', e => {
    if (!active) return;
    const dx = e.clientX - startX;
    const nw = Math.max(180, Math.min(520, isLeft ? startW + dx : startW - dx));
    sidebarEl.style.width = `${nw}px`;
    resizeCanvas();
  });
  const stop = () => { active = false; resizerEl.classList.remove('dragging'); };
  resizerEl.addEventListener('pointerup', stop);
  resizerEl.addEventListener('pointercancel', stop);
}
initResizer(resizerL, leftSb, true);
initResizer(resizerR, rightSb, false);

document.getElementById('btn-cross-connect').addEventListener('click', () => {
  const fId = document.getElementById('cross-from').value;
  const tId = document.getElementById('cross-to').value;
  const type = document.getElementById('cross-type').value;
  addBranchBetween(state.junctions.find(j => j.id === fId), state.junctions.find(j => j.id === tId), type);
});

document.getElementById('ij-z').addEventListener('input', () => { document.getElementById('ij-rl-locked').checked = true; });
document.getElementById('ij-save').addEventListener('click', () => {
  const j = state.junctions.find(x => x.id === state.selected?.id);
  if (!j) return;
  pushHistory();
  j.x = Number(document.getElementById('ij-x').value);
  j.y = Number(document.getElementById('ij-y').value);
  j.z = Number(document.getElementById('ij-z').value);
  j.rl_locked = document.getElementById('ij-rl-locked').checked;
  j.is_surface = document.getElementById('ij-surf').checked;
  recomputeConnectedBranchLengths(new Set([j.id]));
  refreshUI();
  showToast(`Updated ${j.id}`, 'ok');
});
document.getElementById('ij-del').addEventListener('click', () => {
  const id = state.selected?.id;
  if (!id) return;
  pushHistory();
  state.junctions = state.junctions.filter(x => x.id !== id);
  state.branches = state.branches.filter(b => b.from_junction !== id && b.to_junction !== id);
  state.selected = null;
  refreshUI();
  showToast(`Deleted ${id}`);
});
document.getElementById('ib-save').addEventListener('click', () => {
  const b = state.branches.find(x => x.id === state.selected?.id);
  if (!b) return;
  pushHistory();
  b.airway_type = document.getElementById('ib-type').value;
  b.length_m = Number(document.getElementById('ib-len').value) || b.length_m;
  b.area_m2 = Number(document.getElementById('ib-area').value) || b.area_m2;
  b.friction_k = Number(document.getElementById('ib-k').value) || 0.015;
  b.regulator_resistance = Number(document.getElementById('ib-reg').value) || 0;
  const ro = document.getElementById('ib-rovr').value;
  b.resistance_override = ro === '' ? null : Number(ro);
  b.fan_id = document.getElementById('ib-fan').value.trim();
  refreshUI();
  showToast(`Updated ${b.id}`, 'ok');
});
document.getElementById('ib-del').addEventListener('click', () => {
  const id = state.selected?.id;
  if (!id) return;
  pushHistory();
  state.branches = state.branches.filter(b => b.id !== id);
  state.selected = null;
  refreshUI();
  showToast(`Deleted ${id}`);
});

function fitViewForCurrentMode() {
  const pts = state.junctions.map(j => projectToPlane(j.wx, j.wy, j.z ?? 0));
  if (state.viewMode === 'top') {
    const layer = activeLayer();
    if (layer.image) {
      const ox = layer.ox || 0, oy = layer.oy || 0;
      pts.push({ x: ox, y: oy }, { x: ox + layer.image.width, y: oy + layer.image.height });
    }
  }
  if (!pts.length) { state.cam = { x: 80, y: 80, zoom: 1.0 }; draw(); return; }
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = Math.max(100, maxX - minX), h = Math.max(100, maxY - minY);
  const pad = 60;
  state.cam.zoom = Math.max(0.1, Math.min(5, Math.min((canvas.width - pad * 2) / w, (canvas.height - pad * 2) / h)));
  state.cam.x = (canvas.width - w * state.cam.zoom) / 2 - minX * state.cam.zoom;
  state.cam.y = (canvas.height - h * state.cam.zoom) / 2 - minY * state.cam.zoom;
  draw();
}

function setViewMode(nextView) {
  if (!['top', 'xz', 'yz', 'iso'].includes(nextView) || nextView === state.viewMode) return;
  state.viewCams[state.viewMode] = { ...state.cam };
  state.viewMode = nextView;
  state.dragStartJ = null;
  state.dragMouse = null;
  state.polyPrevJ = null;
  state.panelPts = [];
  state.draggingJ = null;
  state.marquee = null;
  document.querySelectorAll('#view-switcher .view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === nextView));
  if (nextView !== 'top' && !['select', 'edge', 'pan'].includes(state.mode)) {
    setMode('select');
  } else {
    updateStatusPill();
  }
  if (state.viewCams[nextView]) {
    state.cam = { ...state.viewCams[nextView] };
    draw();
  } else {
    fitViewForCurrentMode();
  }
}

document.querySelectorAll('#view-switcher .view-btn').forEach(btn => {
  btn.addEventListener('click', () => setViewMode(btn.dataset.view));
});

document.getElementById('btn-fit-view').addEventListener('click', fitViewForCurrentMode);

document.getElementById('btn-save-proj').addEventListener('click', () => {
  const blob = new Blob([snapshotData()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'digitizer_project.json';
  a.click();
  showToast('Project saved', 'ok');
});

document.getElementById('proj-file-input').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    pushHistory();
    applySnapshot(await file.text());
    saveSession();
    showToast(`Loaded ${file.name}`, 'ok');
  } catch (err) {
    showToast(`Invalid project file: ${err.message}`, 'err');
  }
  e.target.value = '';
});

function importMv3dJson(data) {
  if (!Array.isArray(data.junctions) || !Array.isArray(data.branches)) {
    throw new Error('File must contain "junctions" and "branches" arrays.');
  }
  pushHistory();
  const prevMediaMap = new Map(state.layers.map(l => [l.id, { image: l.image, imageName: l.imageName, dxfLines: l.dxfLines }]));
  if (Array.isArray(data.layers) && data.layers.length > 0) {
    const restored = data.layers.filter(l => l && l.id != null && String(l.id).trim() !== '').map(l => {
      const id = String(l.id).trim();
      return normalizeLayerMeta({ ...l, id }, prevMediaMap.get(id));
    });
    if (restored.length > 0) {
      state.layers = restored;
      state.activeLayerId = state.layers.some(l => l.id === data.activeLayerId) ? data.activeLayerId : state.layers[0].id;
    }
  }
  const validLayerIds = new Set(state.layers.map(l => l.id));
  const fallbackLayerId = activeLayer().id;
  const mpp = state.metersPerPixel || 1.0;

  state.junctions = data.junctions.map(j => {
    const x = Number(j.x ?? 0), y = Number(j.y ?? 0), z = Number(j.z ?? 0);
    const rawLid = j.layerId != null ? String(j.layerId).trim() : '';
    if (rawLid && !validLayerIds.has(rawLid)) {
      state.layers.push(normalizeLayerMeta({ id: rawLid, name: rawLid }, prevMediaMap.get(rawLid)));
      validLayerIds.add(rawLid);
    }
    const lid = rawLid && validLayerIds.has(rawLid) ? rawLid : fallbackLayerId;
    return {
      id: String(j.id), layerId: lid,
      wx: x / mpp, wy: -y / mpp, x, y, z,
      is_surface: Boolean(j.is_surface),
      rl_locked: Boolean(j.rl_locked),
      fixed_pressure_pa: j.fixed_pressure_pa ?? null,
      temperature_c: j.temperature_c ?? 22.0,
      relative_humidity: j.relative_humidity ?? 0.6,
    };
  });

  state.branches = data.branches.map(b => ({
    id: String(b.id),
    from_junction: String(b.from_junction),
    to_junction: String(b.to_junction),
    length_m: Number(b.length_m ?? 100),
    area_m2: Number(b.area_m2 ?? 12.0),
    perimeter_m: b.perimeter_m ?? null,
    friction_k: Number(b.friction_k ?? 0.015),
    resistance_override: b.resistance_override ?? null,
    shock_loss_factor: Number(b.shock_loss_factor ?? 0),
    regulator_resistance: Number(b.regulator_resistance ?? 0),
    fan_id: b.fan_id || '',
    fixed_flow_m3s: b.fixed_flow_m3s ?? null,
    airway_type: b.airway_type || 'working',
    visual_waypoints: b.visual_waypoints || null,
  }));

  const fans = Array.isArray(data.fans) ? data.fans : [];
  if (fans.length > 0) {
    state.fanRows = [];
    for (const f of fans) {
      const pts = f.points || f.curve || [];
      for (const p of pts) {
        state.fanRows.push({
          id: String(f.id || 'FAN_MAIN'),
          name: String(f.name || f.id || 'FAN_MAIN'),
          flow_m3s: Number(p.flow_m3s ?? 0),
          pressure_pa: Number(p.pressure_pa ?? 0),
        });
      }
    }
    syncFanSidebarFromRows();
  }
  state.importedMeta = data.metadata || null;
  state.selected = null;
  document.getElementById('cnt-f').textContent = new Set(state.fanRows.map(r => r.id)).size || 1;
  refreshUI();
  document.getElementById('btn-fit-view').click();
}

document.getElementById('mv3d-file-input').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    importMv3dJson(JSON.parse(await file.text()));
    showToast(`Imported ${file.name} (${state.junctions.length}J, ${state.branches.length}B)`, 'ok');
  } catch (err) {
    showToast(`Invalid .mv3d.json: ${err.message}`, 'err');
  }
  e.target.value = '';
});

document.getElementById('btn-clear-all').addEventListener('click', () => {
  if (!state.junctions.length && !state.branches.length) return;
  pushHistory();
  state.junctions = [];
  state.branches = [];
  state.selected = null;
  refreshUI();
  showToast('Cleared junctions and branches');
});

document.getElementById('btn-auto-intersect').addEventListener('click', e => {
  state.autoIntersect = !state.autoIntersect;
  e.target.textContent = `Auto-Intersect: ${state.autoIntersect ? 'ON' : 'OFF'}`;
  e.target.classList.toggle('active', state.autoIntersect);
  showToast(state.autoIntersect ? 'Crossing galleries will auto-split into junctions' : 'Auto-Intersect OFF (Air-crossing / overcast mode)');
});

document.getElementById('btn-trackpad-pan').addEventListener('click', e => {
  state.trackpadPan = !state.trackpadPan;
  e.target.textContent = `Trackpad Pan: ${state.trackpadPan ? 'ON' : 'OFF'}`;
  e.target.classList.toggle('active', state.trackpadPan);
  showToast(state.trackpadPan ? 'Two-finger scroll pans; Pinch / Ctrl+Scroll zooms' : 'Scroll zooms; Space+Drag or Arrows pan');
});

window.addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!state.spaceDown) { state.spaceDown = true; canvas.style.cursor = 'grab'; }
    return;
  }
  const panStep = e.shiftKey ? 140 : 60;
  if (e.key === 'ArrowLeft') { e.preventDefault(); state.cam.x += panStep; draw(); return; }
  if (e.key === 'ArrowRight') { e.preventDefault(); state.cam.x -= panStep; draw(); return; }
  if (e.key === 'ArrowUp') { e.preventDefault(); state.cam.y += panStep; draw(); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); state.cam.y -= panStep; draw(); return; }
  if (e.key === 'Enter' && state.mode === 'polyline' && state.polyPrevJ) { finishPolyline(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  const k = e.key.toLowerCase();
  if (k === 'j') setMode('junction');
  else if (k === 'e') setMode('edge');
  else if (k === 'p') setMode('polyline');
  else if (k === 'g') setMode('panel');
  else if (k === 'w') setMode('wand');
  else if (k === 's') setMode('select');
  else if (k === 'c') setMode('scale');
  else if (k === 't') toggleSheetDrawer();
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (state.multiSelected.junctions.size + state.multiSelected.branches.size > 0) document.getElementById('batch-del').click();
    else if (state.selected?.kind === 'junction') document.getElementById('ij-del').click();
    else if (state.selected?.kind === 'branch') document.getElementById('ib-del').click();
  } else if (e.key === 'Escape') {
    state.dragStartJ = null; state.dragMouse = null; state.scalePts = [];
    state.polyPrevJ = null; state.panelPts = []; state.marquee = null;
    document.getElementById('scale-popover').classList.add('hidden');
    document.getElementById('panel-popover').classList.add('hidden');
    document.getElementById('preview3d-modal')?.classList.add('hidden');
    document.getElementById('check-net-modal')?.classList.add('hidden');
    state.selected = null;
    state.multiSelected.junctions.clear();
    state.multiSelected.branches.clear();
    refreshUI(false);
  }
});

window.addEventListener('keyup', e => {
  if (e.code === 'Space') {
    state.spaceDown = false;
    if (!state.panning) canvas.style.cursor = 'crosshair';
  }
});

function syncFanSidebarFromRows() {
  if (!state.fanRows.length) return;
  const f0Id = state.fanRows[0].id;
  const f0Pts = state.fanRows.filter(r => r.id === f0Id);
  document.getElementById('fan-id').value = f0Id;
  document.getElementById('fan-pts').value = f0Pts.map(p => `${p.flow_m3s}:${p.pressure_pa}`).join(', ');
  document.getElementById('cnt-f').textContent = new Set(state.fanRows.map(r => r.id)).size || 1;
}

function syncFanRowsFromSidebar() {
  const fanId = document.getElementById('fan-id').value.trim() || 'FAN_MAIN';
  const pts = document.getElementById('fan-pts').value.split(',').map(pair => {
    const [q, p] = pair.split(':').map(Number);
    return { flow_m3s: q, pressure_pa: p };
  }).filter(pt => Number.isFinite(pt.flow_m3s) && Number.isFinite(pt.pressure_pa));
  const oldFirstId = state.fanRows[0]?.id;
  const others = oldFirstId ? state.fanRows.filter(r => r.id !== oldFirstId) : [];
  state.fanRows = [...pts.map(pt => ({ id: fanId, name: fanId, flow_m3s: pt.flow_m3s, pressure_pa: pt.pressure_pa })), ...others];
  document.getElementById('cnt-f').textContent = new Set(state.fanRows.map(r => r.id)).size || 1;
  renderSpreadsheet();
  saveSession();
}

document.getElementById('fan-id').addEventListener('input', syncFanRowsFromSidebar);
document.getElementById('fan-pts').addEventListener('change', syncFanRowsFromSidebar);

function getGroupedFans() {
  const map = new Map();
  for (const r of state.fanRows) {
    const id = (r.id || '').trim();
    if (!id) continue;
    if (!map.has(id)) map.set(id, { id, name: (r.name || id).trim(), points: [] });
    map.get(id).points.push({ flow_m3s: Number(r.flow_m3s ?? 0), pressure_pa: Number(r.pressure_pa ?? 0) });
  }
  const fans = [];
  for (const f of map.values()) {
    f.points.sort((a, b) => a.flow_m3s - b.flow_m3s);
    if (f.points.length >= 2) fans.push(f);
  }
  return fans;
}

function buildMv3dJson() {
  const fans = getGroupedFans();
  return {
    schema_version: '1.0.0',
    metadata: state.importedMeta || { name: 'Digitized Mine Network', source: 'Raster Mine Plan Digitizer' },
    layers: state.layers.map(l => serializeLayerMeta(l)),
    activeLayerId: state.activeLayerId,
    junctions: state.junctions.map(j => ({
      id: j.id, x: j.x, y: j.y, z: j.z,
      ...(j.layerId ? { layerId: j.layerId } : {}),
      is_surface: Boolean(j.is_surface),
      ...(j.rl_locked ? { rl_locked: true } : {}),
      ...(j.fixed_pressure_pa != null ? { fixed_pressure_pa: j.fixed_pressure_pa } : {}),
      temperature_c: j.temperature_c ?? 22.0,
      relative_humidity: j.relative_humidity ?? 0.6,
    })),
    branches: state.branches.map(b => ({
      id: b.id, from_junction: b.from_junction, to_junction: b.to_junction,
      length_m: b.length_m, area_m2: b.area_m2,
      ...(b.perimeter_m != null ? { perimeter_m: b.perimeter_m } : {}),
      friction_k: b.friction_k,
      resistance_override: b.resistance_override ?? null,
      shock_loss_factor: b.shock_loss_factor ?? 0.0,
      regulator_resistance: b.regulator_resistance || 0,
      fan_id: b.fan_id || null,
      ...(b.fixed_flow_m3s != null ? { fixed_flow_m3s: b.fixed_flow_m3s } : {}),
      airway_type: b.airway_type,
      ...(b.visual_waypoints ? { visual_waypoints: b.visual_waypoints } : {}),
    })),
    fans,
  };
}

document.getElementById('btn-export-mv3d').addEventListener('click', () => {
  if (state.junctions.length < 2 || state.branches.length < 1) {
    showToast('Place at least 2 junctions and 1 branch before exporting.', 'err');
    return;
  }
  const blob = new Blob([JSON.stringify(buildMv3dJson(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'network.mv3d.json';
  a.click();
  showToast('Exported network.mv3d.json', 'ok');
});

function runNetworkCheck() {
  const net = buildMv3dJson();
  const js = net.junctions, bs = net.branches, fans = net.fans;
  const jMap = new Map(js.map(j => [j.id, j]));
  const fanMap = new Map(fans.map(f => [f.id, f]));
  const errors = [];
  const warnings = [];
  const addIssue = (arr, msg, items = []) => arr.push({ msg, items });

  if (js.length < 2 || bs.length < 1) {
    addIssue(errors, 'Network needs at least 2 junctions and 1 branch before solving.');
  }

  // 1. Surface portals / pressure datums
  const datums = js.filter(j => j.is_surface || j.fixed_pressure_pa != null);
  if (datums.length === 0) {
    addIssue(errors, 'No surface portal (is_surface=true) or fixed_pressure_pa datum defined.');
  } else if (datums.length === 1) {
    addIssue(warnings, `Only 1 surface portal (${datums[0].id}) marked is_surface=true; return/exhaust portal may be missing.`, [
      { kind: 'junction', id: datums[0].id },
    ]);
  }

  // 2. Fans & fan curves
  const fanBranches = bs.filter(b => (b.fan_id || '').trim());
  const fixedFlow = bs.filter(b => b.fixed_flow_m3s != null);
  if (fanBranches.length === 0 && fixedFlow.length === 0) {
    addIssue(errors, 'No branch has a Fan ID or fixed flow; solved airflow will be 0 m³/s.');
  }

  for (const b of fanBranches) {
    const f = fanMap.get(b.fan_id);
    if (!f) {
      addIssue(errors, `Branch ${b.id} references Fan ID "${b.fan_id}" which is missing or has < 2 curve points.`, [
        { kind: 'branch', id: b.id },
      ]);
    } else {
      const pts = f.points || [];
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].flow_m3s <= pts[i - 1].flow_m3s) {
          addIssue(errors, `Fan "${b.fan_id}" on ${b.id} has non-increasing flow_m3s curve points.`, [
            { kind: 'branch', id: b.id },
          ]);
          break;
        }
      }
    }
    if (b.airway_type === 'stopping' || (b.resistance_override != null && b.resistance_override >= 500)) {
      addIssue(warnings, `Fan branch ${b.id} is marked as stopping/high-R; verify fan placement.`, [
        { kind: 'branch', id: b.id },
      ]);
    }
    const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
    if (u?.is_surface && v && !v.is_surface) {
      addIssue(warnings, `Fan ${b.id} blows FROM surface (${u.id}) INTO mine (${v.id}) — verify direction if this is an exhaust fan.`, [
        { kind: 'branch', id: b.id },
      ]);
    }
    const estR = b.resistance_override != null
      ? Number(b.resistance_override) + Math.max(0, b.regulator_resistance || 0)
      : ((b.friction_k ?? 0.012) * (b.perimeter_m > 0 ? b.perimeter_m : 4 * Math.sqrt(Math.max(1e-6, b.area_m2))) * Math.max(0, b.length_m)) / Math.pow(Math.max(1e-6, b.area_m2), 3) + Math.max(0, b.regulator_resistance || 0);
    if (Number.isFinite(estR) && estR < 5e-3) {
      addIssue(warnings, `Fan branch ${b.id} has very low resistance (R=${estR.toExponential(2)} N·s²/m⁸ < 5e-3), which can cause Newton-Raphson oscillation. Consider setting resistance_override >= 0.01.`, [
        { kind: 'branch', id: b.id },
      ]);
    }
  }

  // 3. Branch geometry & topology
  const adj = new Map(js.map(j => [j.id, []]));
  const openAdj = new Map(js.map(j => [j.id, []]));
  for (const b of bs) {
    if (!jMap.has(b.from_junction) || !jMap.has(b.to_junction)) {
      addIssue(errors, `Branch ${b.id} references missing junction (${b.from_junction} -> ${b.to_junction}).`, [
        { kind: 'branch', id: b.id },
      ]);
      continue;
    }
    if (b.from_junction === b.to_junction) {
      addIssue(errors, `Branch ${b.id} is a self-loop on ${b.from_junction}.`, [
        { kind: 'branch', id: b.id },
      ]);
      continue;
    }
    if (b.resistance_override == null && (!(b.area_m2 > 0) || b.length_m < 0)) {
      addIssue(errors, `Branch ${b.id} has invalid area_m2 (${b.area_m2}) or length_m (${b.length_m}).`, [
        { kind: 'branch', id: b.id },
      ]);
    }
    adj.get(b.from_junction).push(b.to_junction);
    adj.get(b.to_junction).push(b.from_junction);
    const highR = b.airway_type === 'stopping' || (b.resistance_override != null && b.resistance_override >= 500);
    if (!highR) {
      openAdj.get(b.from_junction).push(b.to_junction);
      openAdj.get(b.to_junction).push(b.from_junction);
    }
  }

  // 4. Disconnected joints & dead-ends
  const isolated = js.filter(j => (adj.get(j.id)?.length || 0) === 0).map(j => j.id);
  if (isolated.length) {
    addIssue(
      errors,
      `${isolated.length} completely disconnected joint(s) with 0 branches:`,
      isolated.slice(0, 20).map(id => ({ kind: 'junction', id }))
    );
  }

  const deadEnds = js
    .filter(j => !j.is_surface && j.fixed_pressure_pa == null && (adj.get(j.id)?.length || 0) === 1)
    .map(j => j.id);
  if (deadEnds.length) {
    addIssue(
      warnings,
      `${deadEnds.length} dead-end underground stub(s) (degree 1, 0.00 m³/s in steady-state):`,
      deadEnds.slice(0, 20).map(id => ({ kind: 'junction', id }))
    );
  }

  const deadSet = new Set(deadEnds);
  for (const fb of fanBranches) {
    if (deadSet.has(fb.from_junction) || deadSet.has(fb.to_junction)) {
      addIssue(errors, `Misplaced fan: ${fb.id} (${fb.from_junction} -> ${fb.to_junction}) is connected to a dead-end.`, [
        { kind: 'branch', id: fb.id },
      ]);
    }
  }

  if (datums.length > 0) {
    const reach = new Set(datums.map(d => d.id)), q = [...reach];
    while (q.length) {
      const c = q.shift();
      for (const n of adj.get(c) || []) if (!reach.has(n)) { reach.add(n); q.push(n); }
    }
    const unreach = js.filter(j => !reach.has(j.id) && (adj.get(j.id)?.length || 0) > 0).map(j => j.id);
    if (unreach.length) {
      addIssue(
        errors,
        `${unreach.length} island joint(s) unreachable from any surface portal:`,
        unreach.slice(0, 20).map(id => ({ kind: 'junction', id }))
      );
    }

    const openReach = new Set(datums.map(d => d.id)), oq = [...openReach];
    while (oq.length) {
      const c = oq.shift();
      for (const n of openAdj.get(c) || []) if (!openReach.has(n)) { openReach.add(n); oq.push(n); }
    }
    const sealed = js.filter(j => reach.has(j.id) && !openReach.has(j.id)).map(j => j.id);
    if (sealed.length) {
      addIssue(
        warnings,
        `${sealed.length} joint(s) sealed behind stoppings / high-R branches:`,
        sealed.slice(0, 20).map(id => ({ kind: 'junction', id }))
      );
    }
  }

  return {
    ok: errors.length === 0,
    junctionCount: js.length,
    branchCount: bs.length,
    fanCount: fans.length,
    surfaceCount: datums.length,
    errors,
    warnings,
  };
}

function focusNetworkItem(kind, id) {
  let wx = null, wy = null, layerId = null;
  if (kind === 'junction') {
    const j = state.junctions.find(x => x.id === id);
    if (!j) return;
    wx = j.wx; wy = j.wy; layerId = j.layerId;
  } else if (kind === 'branch') {
    const b = state.branches.find(x => x.id === id);
    if (!b) return;
    const u = state.junctions.find(x => x.id === b.from_junction);
    const v = state.junctions.find(x => x.id === b.to_junction);
    if (u && v) { wx = (u.wx + v.wx) / 2; wy = (u.wy + v.wy) / 2; layerId = u.layerId; }
  }
  if (layerId && layerId !== state.activeLayerId) {
    state.activeLayerId = layerId;
    renderLayerList();
  }
  state.multiSelected.junctions.clear();
  state.multiSelected.branches.clear();
  state.selected = { kind, id };
  if (wx != null && wy != null) {
    state.cam.x = canvas.width / 2 - wx * state.cam.zoom;
    state.cam.y = canvas.height / 2 - wy * state.cam.zoom;
  }
  renderInspector();
  draw();
}

function renderNetworkCheckModal() {
  const res = runNetworkCheck();
  const badge = document.getElementById('check-net-badge');
  const stats = document.getElementById('check-net-stats');
  const body = document.getElementById('check-net-body');

  stats.textContent = `${res.junctionCount} junctions · ${res.branchCount} branches · ${res.surfaceCount} portal(s) · ${res.fanCount} fan curve(s)`;
  badge.className = 'check-badge ' + (res.errors.length ? 'err' : (res.warnings.length ? 'warn' : 'ok'));
  badge.textContent = res.errors.length ? `${res.errors.length} ERROR(S)` : (res.warnings.length ? `${res.warnings.length} WARNING(S)` : 'READY FOR SOLVER');

  body.innerHTML = '';
  const appendSection = (title, items, cls) => {
    const sec = document.createElement('div');
    sec.className = 'check-section';
    const h = document.createElement('h4');
    h.textContent = title;
    sec.appendChild(h);
    const list = document.createElement('div');
    list.className = 'check-list';
    for (const it of items) {
      const card = document.createElement('div');
      card.className = `check-item ${cls}`;
      const txt = document.createElement('div');
      txt.textContent = it.msg;
      card.appendChild(txt);
      if (it.items?.length) {
        const jumps = document.createElement('div');
        jumps.className = 'check-jumps';
        for (const ref of it.items) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'check-jump';
          btn.textContent = ref.id;
          btn.title = `Locate ${ref.kind} ${ref.id}`;
          btn.addEventListener('click', () => {
            document.getElementById('check-net-modal').classList.add('hidden');
            focusNetworkItem(ref.kind, ref.id);
          });
          jumps.appendChild(btn);
        }
        card.appendChild(jumps);
      }
      list.appendChild(card);
    }
    sec.appendChild(list);
    body.appendChild(sec);
  };

  if (res.errors.length) appendSection(`Errors (${res.errors.length})`, res.errors, 'err');
  if (res.warnings.length) appendSection(`Warnings (${res.warnings.length})`, res.warnings, 'warn');
  if (!res.errors.length && !res.warnings.length) {
    appendSection('Status', [{ msg: 'No disconnected joints, misplaced fans, or topology blockers found. Ready to send to MineVent3D Studio!' }], 'ok');
  }
}

function openNetworkCheckModal() {
  renderNetworkCheckModal();
  document.getElementById('check-net-modal').classList.remove('hidden');
}

document.getElementById('btn-check-network').addEventListener('click', openNetworkCheckModal);
document.getElementById('check-net-recheck').addEventListener('click', renderNetworkCheckModal);
document.getElementById('check-net-close').addEventListener('click', () => {
  document.getElementById('check-net-modal').classList.add('hidden');
});
document.getElementById('check-net-modal').addEventListener('click', ev => {
  if (ev.target.id === 'check-net-modal') ev.currentTarget.classList.add('hidden');
});

function sendNetworkToStudio() {
  if (state.junctions.length < 2 || state.branches.length < 1) {
    showToast('Place at least 2 junctions and 1 branch first.', 'err');
    return { error: 'Need at least 2 junctions and 1 branch first.' };
  }
  const mv3d = buildMv3dJson();
  try {
    localStorage.setItem('mv3d_handoff_network', JSON.stringify(mv3d));
    const bc = new BroadcastChannel('mv3d_handoff');
    bc.postMessage({ type: 'load_network', network: mv3d });
    bc.close();
  } catch { }
  window.open('./index.html?handoff=1', '_blank');
  showToast('Sent network to MineVent3D Studio!', 'ok');
  window.MV3D_TELEMETRY?.trackEvent('send_to_studio', '/digitizer', { junctions: state.junctions.length, branches: state.branches.length }, { keepalive: true });
  return { ok: true, junctions: state.junctions.length, branches: state.branches.length };
}

document.getElementById('btn-send-studio').addEventListener('click', sendNetworkToStudio);

document.getElementById('btn-export-xlsx').addEventListener('click', () => {
  if (state.junctions.length < 2 || state.branches.length < 1) {
    showToast('Place at least 2 junctions and 1 branch before exporting.', 'err');
    return;
  }
  const wb = XLSX.utils.book_new();
  const jRows = state.junctions.map(j => ({
    id: j.id, x: j.x, y: j.y, z: j.z,
    is_surface: j.is_surface, rl_locked: Boolean(j.rl_locked), layerId: j.layerId,
    temperature_c: 22.0, relative_humidity: 0.6,
  }));
  const bRows = state.branches.map(b => ({
    id: b.id, from_junction: b.from_junction, to_junction: b.to_junction,
    length_m: b.length_m, area_m2: b.area_m2, friction_k: b.friction_k,
    resistance_override: b.resistance_override ?? '',
    shock_loss_factor: 0.0, regulator_resistance: b.regulator_resistance,
    fan_id: b.fan_id || '', airway_type: b.airway_type,
  }));
  const fRows = state.fanRows
    .filter(r => (r.id || '').trim() && Number.isFinite(Number(r.flow_m3s)) && Number.isFinite(Number(r.pressure_pa)))
    .map(r => ({ id: r.id.trim(), name: (r.name || r.id).trim(), flow_m3s: Number(r.flow_m3s), pressure_pa: Number(r.pressure_pa) }));

  const lRows = state.layers.map(l => serializeLayerMeta(l));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(jRows), 'Junctions');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bRows), 'Branches');
  if (fRows.length >= 2) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fRows), 'Fans');
  if (lRows.length > 0) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lRows), 'Layers');
  XLSX.writeFile(wb, 'digitized_mine_network.xlsx');
});

function renderLayerList() {
  const list = document.getElementById('layer-list');
  list.innerHTML = '';
  for (const l of state.layers) {
    const div = document.createElement('div');
    div.className = 'layer-item' + (l.id === state.activeLayerId ? ' active' : '');
    const vis = l.visible !== false;
    const zBadge = (l.z != null && Number.isFinite(Number(l.z))) ? `Z=${l.z}m · ` : '';
    div.innerHTML = `
      <label class="row" style="gap:6px; cursor:pointer; flex:1; min-width:0;" onclick="event.stopPropagation()">
        <input type="checkbox" data-vis="${l.id}" ${vis ? 'checked' : ''} title="Toggle layer visibility" />
        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${l.name}</span>
      </label>
      <span class="muted" style="font-size:10px;">${zBadge}${Math.round((l.opacity ?? 0.85) * 100)}%</span>
      <button type="button" class="btn" data-sel-layer="${l.id}" style="padding:1px 5px; font-size:10px;" title="Select all junctions & branches in ${l.name} for batch edit" onclick="event.stopPropagation()">Sel</button>`;
    div.querySelector('input[data-vis]').addEventListener('change', e => {
      l.visible = e.target.checked;
      saveSession();
      draw();
    });
    div.querySelector('button[data-sel-layer]').addEventListener('click', () => {
      state.selected = null;
      state.multiSelected.junctions.clear();
      state.multiSelected.branches.clear();
      const jInLayer = new Set();
      for (const j of state.junctions) {
        if (j.layerId === l.id) {
          state.multiSelected.junctions.add(j.id);
          jInLayer.add(j.id);
        }
      }
      for (const b of state.branches) {
        if (jInLayer.has(b.from_junction) && jInLayer.has(b.to_junction)) {
          state.multiSelected.branches.add(b.id);
        }
      }
      if (state.mode !== 'select') setMode('select');
      refreshUI(false);
      showToast(`Selected ${state.multiSelected.junctions.size}J, ${state.multiSelected.branches.size}B in ${l.name}`);
    });
    div.addEventListener('click', () => { state.activeLayerId = l.id; refreshUI(); });
    list.appendChild(div);
  }
  const moveSel = document.getElementById('move-layer-target');
  if (moveSel) {
    const others = state.layers.filter(l => l.id !== state.activeLayerId);
    moveSel.innerHTML = others.length
      ? others.map(l => `<option value="${l.id}">To: ${l.name}</option>`).join('')
      : '<option value="">(Add another layer)</option>';
    document.getElementById('btn-move-layer-items').disabled = others.length === 0;
  }
  const cur = activeLayer();
  document.getElementById('layer-name').value = cur.name;
  document.getElementById('layer-z').value = cur.z ?? '';
  document.getElementById('layer-opacity').value = cur.opacity;
  document.getElementById('layer-ox').value = cur.ox || 0;
  document.getElementById('layer-oy').value = cur.oy || 0;
  document.getElementById('dip-enabled').checked = Boolean(cur.dipEnabled);
  document.getElementById('dip-ref-rl').value = cur.dipRefRL ?? cur.z ?? '';
  document.getElementById('dip-az').value = cur.dipAz ?? 90;
  document.getElementById('dip-angle').value = cur.dipAngle ?? 5;
  document.getElementById('dip-rx').value = cur.dipRefX ?? 0;
  document.getElementById('dip-ry').value = cur.dipRefY ?? 0;
  document.getElementById('btn-del-layer').disabled = state.layers.length <= 1;
  const imgStat = document.getElementById('layer-img-status');
  const btnClrImg = document.getElementById('btn-clear-layer-img');
  if (cur.image) {
    imgStat.textContent = `${cur.imageName || 'Image'} (${cur.image.width}×${cur.image.height})`;
    btnClrImg.classList.remove('hidden');
  } else if (Array.isArray(cur.dxfLines) && cur.dxfLines.length) {
    imgStat.textContent = `${cur.imageName || 'DXF'} (${cur.dxfLines.length} entities)`;
    btnClrImg.classList.remove('hidden');
  } else {
    imgStat.textContent = 'No underlay loaded';
    btnClrImg.classList.add('hidden');
  }
}

function renderInspector() {
  const none = document.getElementById('insp-none');
  const ij = document.getElementById('insp-junction');
  const ib = document.getElementById('insp-branch');
  const ibatch = document.getElementById('insp-batch');
  none.classList.add('hidden'); ij.classList.add('hidden'); ib.classList.add('hidden'); ibatch.classList.add('hidden');

  const mj = state.multiSelected.junctions.size;
  const mb = state.multiSelected.branches.size;
  if (mj + mb >= 2 || (mj + mb === 1 && !state.selected)) {
    ibatch.classList.remove('hidden');
    document.getElementById('batch-summary').textContent = `Batch Selected: ${mj} Junction(s), ${mb} Branch(es)`;
    document.getElementById('batch-j-box').classList.toggle('hidden', mj === 0);
    document.getElementById('batch-b-box').classList.toggle('hidden', mb === 0);
    document.getElementById('bj-cnt').textContent = mj;
    document.getElementById('bb-cnt').textContent = mb;
    const bjL = document.getElementById('bj-layer');
    bjL.innerHTML = '<option value="">No Change</option>' + state.layers.map(l => `<option value="${l.id}">${l.name}</option>`).join('');
    return;
  }

  if (state.selected?.kind === 'junction') {
    const j = state.junctions.find(x => x.id === state.selected.id);
    if (j) {
      ij.classList.remove('hidden');
      document.getElementById('ij-id').value = j.id;
      document.getElementById('ij-x').value = j.x;
      document.getElementById('ij-y').value = j.y;
      document.getElementById('ij-z').value = j.z;
      document.getElementById('ij-rl-locked').checked = Boolean(j.rl_locked);
      document.getElementById('ij-surf').checked = j.is_surface;
      return;
    }
  } else if (state.selected?.kind === 'branch') {
    const b = state.branches.find(x => x.id === state.selected.id);
    if (b) {
      ib.classList.remove('hidden');
      document.getElementById('ib-id').value = b.id;
      document.getElementById('ib-type').value = b.airway_type;
      document.getElementById('ib-len').value = b.length_m;
      document.getElementById('ib-area').value = b.area_m2;
      document.getElementById('ib-k').value = b.friction_k;
      document.getElementById('ib-reg').value = b.regulator_resistance;
      document.getElementById('ib-rovr').value = b.resistance_override ?? '';
      document.getElementById('ib-fan').value = b.fan_id || '';
      return;
    }
  }
  none.classList.remove('hidden');
}

// Batch Inspector Handlers
document.getElementById('bj-apply').addEventListener('click', () => {
  const ids = state.multiSelected.junctions;
  if (!ids.size) return;
  const zRaw = document.getElementById('bj-z').value;
  const zOffRaw = document.getElementById('bj-z-off').value;
  const lockVal = document.getElementById('bj-rl-lock').value;
  const surfVal = document.getElementById('bj-surf').value;
  const layerVal = document.getElementById('bj-layer').value;
  const syncLayerZ = document.getElementById('bj-layer-z').checked;
  const targetLayer = layerVal ? state.layers.find(l => l.id === layerVal) : null;
  pushHistory();
  const changedZ = new Set();
  for (const j of state.junctions) {
    if (!ids.has(j.id)) continue;
    if (layerVal) {
      j.layerId = layerVal;
      if (syncLayerZ && targetLayer) {
        j.z = computeDipRL(j.x, j.y, targetLayer);
        j.is_surface = j.z === 0;
        changedZ.add(j.id);
      }
    }
    if (zRaw !== '' && Number.isFinite(Number(zRaw))) {
      j.z = Number(zRaw);
      j.is_surface = j.z === 0;
      j.rl_locked = true;
      changedZ.add(j.id);
    } else if (zOffRaw !== '' && Number.isFinite(Number(zOffRaw)) && Number(zOffRaw) !== 0) {
      j.z = Number(((Number(j.z) || 0) + Number(zOffRaw)).toFixed(2));
      j.is_surface = j.z === 0;
      j.rl_locked = true;
      changedZ.add(j.id);
    }
    if (lockVal === 'true') j.rl_locked = true;
    else if (lockVal === 'false') j.rl_locked = false;
    if (surfVal === 'true') j.is_surface = true;
    else if (surfVal === 'false') j.is_surface = false;
  }
  if (changedZ.size) recomputeConnectedBranchLengths(changedZ);
  document.getElementById('bj-z-off').value = '';
  refreshUI();
  showToast(`Updated ${ids.size} junction(s)`, 'ok');
});

document.getElementById('bj-sel-branches').addEventListener('click', () => {
  const jIds = state.multiSelected.junctions;
  if (!jIds.size) return;
  let added = 0;
  for (const b of state.branches) {
    if (jIds.has(b.from_junction) && jIds.has(b.to_junction) && !state.multiSelected.branches.has(b.id)) {
      state.multiSelected.branches.add(b.id);
      added++;
    }
  }
  refreshUI(false);
  showToast(added ? `Added ${added} connected branch(es)` : 'No additional internal branches found');
});

document.getElementById('bb-apply').addEventListener('click', () => {
  const ids = state.multiSelected.branches;
  if (!ids.size) return;
  const typeVal = document.getElementById('bb-type').value;
  const areaRaw = document.getElementById('bb-area').value;
  const kRaw = document.getElementById('bb-k').value;
  const rovrRaw = document.getElementById('bb-rovr').value;
  const regRaw = document.getElementById('bb-reg').value;
  pushHistory();
  for (const b of state.branches) {
    if (!ids.has(b.id)) continue;
    if (typeVal) {
      b.airway_type = typeVal;
      if (typeVal === 'stopping' && rovrRaw === '' && (b.resistance_override === null || b.resistance_override === undefined)) {
        b.resistance_override = 1200;
      }
    }
    if (areaRaw !== '' && Number.isFinite(Number(areaRaw))) b.area_m2 = Number(areaRaw);
    if (kRaw !== '' && Number.isFinite(Number(kRaw))) b.friction_k = Number(kRaw);
    if (rovrRaw !== '' && Number.isFinite(Number(rovrRaw))) b.resistance_override = Number(rovrRaw);
    if (regRaw !== '' && Number.isFinite(Number(regRaw))) b.regulator_resistance = Number(regRaw);
  }
  refreshUI();
  showToast(`Updated ${ids.size} branch(es)`, 'ok');
});

document.getElementById('batch-clear').addEventListener('click', () => {
  state.multiSelected.junctions.clear();
  state.multiSelected.branches.clear();
  state.selected = null;
  refreshUI(false);
});

document.getElementById('batch-del').addEventListener('click', () => {
  const jIds = state.multiSelected.junctions;
  const bIds = state.multiSelected.branches;
  if (!jIds.size && !bIds.size) return;
  pushHistory();
  state.junctions = state.junctions.filter(j => !jIds.has(j.id));
  state.branches = state.branches.filter(b => !bIds.has(b.id) && !jIds.has(b.from_junction) && !jIds.has(b.to_junction));
  const jC = jIds.size, bC = bIds.size;
  jIds.clear(); bIds.clear(); state.selected = null;
  refreshUI();
  showToast(`Deleted ${jC} junction(s), ${bC} branch(es)`);
});

// Parallel Spreadsheet / Excel Data Table
let activeSheet = 'junctions';
const sheetDrawer = document.getElementById('sheet-drawer');
const sheetSort = { junctions: { key: null, dir: 1 }, branches: { key: null, dir: 1 } };

function toggleSheetDrawer() {
  const open = sheetDrawer.classList.contains('hidden');
  sheetDrawer.classList.toggle('hidden', !open);
  document.getElementById('btn-toggle-sheet').classList.toggle('active', open);
  document.getElementById('canvas-hud')?.classList.toggle('hidden', open);
  if (open) renderSpreadsheet();
}

document.getElementById('btn-toggle-sheet').addEventListener('click', toggleSheetDrawer);
document.getElementById('btn-sheet-close').addEventListener('click', toggleSheetDrawer);
document.getElementById('btn-sheet-max').addEventListener('click', e => {
  const isMax = sheetDrawer.classList.toggle('maximized');
  e.target.classList.toggle('active', isMax);
});
(function initSheetResizer() {
  const resizer = document.getElementById('sheet-resizer');
  let active = false, startY = 0, startH = 0;
  resizer.addEventListener('pointerdown', e => {
    active = true; startY = e.clientY; startH = sheetDrawer.getBoundingClientRect().height;
    resizer.classList.add('dragging');
    resizer.setPointerCapture(e.pointerId);
  });
  resizer.addEventListener('pointermove', e => {
    if (!active) return;
    const maxH = Math.max(220, sheetDrawer.parentElement.getBoundingClientRect().height - 40);
    const nh = Math.max(140, Math.min(maxH, startH + (startY - e.clientY)));
    sheetDrawer.style.height = `${nh}px`;
  });
  const stop = () => { active = false; resizer.classList.remove('dragging'); };
  resizer.addEventListener('pointerup', stop);
  resizer.addEventListener('pointercancel', stop);
})();
document.getElementById('btn-recalc-lengths').addEventListener('click', () => {
  if (!state.branches.length) return;
  pushHistory();
  const jMap = new Map(state.junctions.map(j => [j.id, j]));
  for (const b of state.branches) recomputeBranchLength(b, jMap);
  refreshUI();
  showToast(`Recalculated 3D lengths for ${state.branches.length} branch(es)`, 'ok');
});
document.getElementById('btn-sheet-copy').addEventListener('click', async () => {
  let tsv = '', count = 0;
  if (activeSheet === 'junctions') {
    const rows = getFilteredSortedJunctions();
    count = rows.length;
    tsv = ['id\tx\ty\tz\trl_locked\tis_surface\tlayerId',
      ...rows.map(j => `${j.id}\t${j.x}\t${j.y}\t${j.z}\t${Boolean(j.rl_locked)}\t${Boolean(j.is_surface)}\t${j.layerId}`)
    ].join('\n');
  } else if (activeSheet === 'branches') {
    const rows = getFilteredSortedBranches();
    count = rows.length;
    tsv = ['id\tfrom_junction\tto_junction\tairway_type\tlength_m\tarea_m2\tfriction_k\tresistance_override\tregulator_resistance\tfan_id',
      ...rows.map(b => `${b.id}\t${b.from_junction}\t${b.to_junction}\t${b.airway_type}\t${b.length_m}\t${b.area_m2}\t${b.friction_k}\t${b.resistance_override ?? ''}\t${b.regulator_resistance ?? 0}\t${b.fan_id || ''}`)
    ].join('\n');
  } else {
    count = state.fanRows.length;
    tsv = ['id\tname\tflow_m3s\tpressure_pa',
      ...state.fanRows.map(r => `${r.id}\t${r.name}\t${r.flow_m3s}\t${r.pressure_pa}`)
    ].join('\n');
  }
  try {
    await navigator.clipboard.writeText(tsv);
    showToast(`Copied ${count} rows (TSV) — Ctrl+V in Excel!`, 'ok');
  } catch {
    showToast('Clipboard blocked — copy directly from cells.', 'err');
  }
});
document.getElementById('btn-sheet-filters').addEventListener('click', e => {
  const bar = document.getElementById('sheet-adv-bar');
  const open = bar.classList.contains('hidden');
  bar.classList.toggle('hidden', !open);
  e.target.classList.toggle('active', open);
});
document.querySelectorAll('.sheet-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    activeSheet = btn.dataset.sheet;
    document.querySelectorAll('.sheet-tab').forEach(b => b.classList.toggle('active', b === btn));
    document.getElementById('adv-j-controls').classList.toggle('hidden', activeSheet !== 'junctions');
    document.getElementById('adv-b-controls').classList.toggle('hidden', activeSheet !== 'branches');
    renderSpreadsheet();
  });
});
document.getElementById('sheet-filter').addEventListener('input', renderSpreadsheet);
['flt-j-layer', 'flt-j-flag', 'flt-j-zmin', 'flt-j-zmax', 'flt-b-type', 'flt-b-flag'].forEach(id => {
  document.getElementById(id).addEventListener('input', renderSpreadsheet);
  document.getElementById(id).addEventListener('change', renderSpreadsheet);
});
document.getElementById('bulk-j-field').addEventListener('change', e => {
  document.getElementById('bulk-j-val').classList.toggle('hidden', e.target.value !== 'z');
});
document.getElementById('btn-j-sort-xyz').addEventListener('click', () => {
  sheetSort.junctions = { key: 'spatial', dir: 1 };
  renderSpreadsheet();
});
document.getElementById('btn-flt-reset').addEventListener('click', () => {
  document.getElementById('sheet-filter').value = '';
  document.getElementById('flt-j-layer').value = 'all';
  document.getElementById('flt-j-flag').value = 'all';
  document.getElementById('flt-j-zmin').value = '';
  document.getElementById('flt-j-zmax').value = '';
  document.getElementById('flt-b-type').value = 'all';
  document.getElementById('flt-b-flag').value = 'all';
  sheetSort.junctions = { key: null, dir: 1 };
  sheetSort.branches = { key: null, dir: 1 };
  renderSpreadsheet();
});

function getFilteredSortedJunctions() {
  const q = (document.getElementById('sheet-filter').value || '').trim().toLowerCase();
  const lFlt = document.getElementById('flt-j-layer').value;
  const fFlt = document.getElementById('flt-j-flag').value;
  const zMinRaw = document.getElementById('flt-j-zmin').value;
  const zMaxRaw = document.getElementById('flt-j-zmax').value;
  const zMin = zMinRaw === '' ? -Infinity : Number(zMinRaw);
  const zMax = zMaxRaw === '' ? Infinity : Number(zMaxRaw);

  let degMap = null;
  if (fFlt === 'deadend') {
    degMap = new Map();
    for (const b of state.branches) {
      degMap.set(b.from_junction, (degMap.get(b.from_junction) || 0) + 1);
      degMap.set(b.to_junction, (degMap.get(b.to_junction) || 0) + 1);
    }
  }

  let rows = state.junctions.filter(j => {
    if (q && !j.id.toLowerCase().includes(q) && !String(j.z).includes(q)) return false;
    if (lFlt === 'active' && j.layerId !== state.activeLayerId) return false;
    if (lFlt !== 'all' && lFlt !== 'active' && j.layerId !== lFlt) return false;
    if (fFlt === 'locked' && !j.rl_locked) return false;
    if (fFlt === 'unlocked' && j.rl_locked) return false;
    if (fFlt === 'surface' && !j.is_surface) return false;
    if (fFlt === 'deadend' && (degMap.get(j.id) || 0) > 1) return false;
    if (j.z < zMin || j.z > zMax) return false;
    return true;
  });

  const srt = sheetSort.junctions;
  if (srt.key === 'spatial') {
    rows = [...rows].sort((a, b) => (b.z - a.z) || (b.y - a.y) || (a.x - b.x));
  } else if (srt.key) {
    const k = srt.key, d = srt.dir;
    rows = [...rows].sort((a, b) => {
      const av = a[k] ?? '', bv = b[k] ?? '';
      return (typeof av === 'number' && typeof bv === 'number')
        ? (av - bv) * d
        : String(av).localeCompare(String(bv), undefined, { numeric: true }) * d;
    });
  }
  return rows;
}

function getFilteredSortedBranches() {
  const q = (document.getElementById('sheet-filter').value || '').trim().toLowerCase();
  const tFlt = document.getElementById('flt-b-type').value;
  const fFlt = document.getElementById('flt-b-flag').value;
  const jMap = fFlt === 'inter' ? new Map(state.junctions.map(j => [j.id, j])) : null;

  let rows = state.branches.filter(b => {
    if (q && !b.id.toLowerCase().includes(q) && !b.airway_type.toLowerCase().includes(q) && !b.from_junction.toLowerCase().includes(q) && !b.to_junction.toLowerCase().includes(q)) return false;
    if (tFlt !== 'all' && b.airway_type !== tFlt) return false;
    if (fFlt === 'fan' && !(b.fan_id || '').trim()) return false;
    if (fFlt === 'reg' && !(Number(b.regulator_resistance) > 0)) return false;
    if (fFlt === 'rovr' && (b.resistance_override === null || b.resistance_override === undefined || b.resistance_override === '')) return false;
    if (fFlt === 'inter') {
      const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
      if (!u || !v || u.layerId === v.layerId) return false;
    }
    return true;
  });

  const srt = sheetSort.branches;
  if (srt.key) {
    const k = srt.key, d = srt.dir;
    rows = [...rows].sort((a, b) => {
      const av = a[k] ?? '', bv = b[k] ?? '';
      return (typeof av === 'number' && typeof bv === 'number')
        ? (av - bv) * d
        : String(av).localeCompare(String(bv), undefined, { numeric: true }) * d;
    });
  }
  return rows;
}

const sheetChecked = { junctions: new Set(), branches: new Set() };
const lastCheckedId = { junctions: null, branches: null };
const lastEditedSheetField = { junctions: 'z', branches: 'area_m2' };

function updateBulkApplyLabels() {
  const jCnt = sheetChecked.junctions.size;
  const bCnt = sheetChecked.branches.size;
  const jBtn = document.getElementById('btn-bulk-j-apply');
  const bBtn = document.getElementById('btn-bulk-b-apply');
  if (jBtn) jBtn.textContent = jCnt > 0 ? `Apply to Checked (${jCnt})` : 'Apply to Filtered';
  if (bBtn) bBtn.textContent = bCnt > 0 ? `Apply to Checked (${bCnt})` : 'Apply to Filtered';
  const fdBtn = document.getElementById('btn-sheet-fill-down');
  if (fdBtn) {
    const cnt = activeSheet === 'junctions' ? jCnt : (activeSheet === 'branches' ? bCnt : 0);
    fdBtn.disabled = cnt < 2;
    fdBtn.title = cnt >= 2
      ? `Fill '${lastEditedSheetField[activeSheet]}' from first checked row to ${cnt - 1} other(s) (Ctrl+D)`
      : 'Check 2+ rows to Fill Down (Ctrl+D)';
  }
}

document.getElementById('btn-bulk-j-apply').addEventListener('click', () => {
  const filtered = getFilteredSortedJunctions();
  const rows = sheetChecked.junctions.size > 0
    ? filtered.filter(j => sheetChecked.junctions.has(j.id))
    : filtered;
  if (!rows.length) { showToast('No matching junctions.', 'err'); return; }
  const field = document.getElementById('bulk-j-field').value;
  pushHistory();
  const changed = new Set();
  for (const j of rows) {
    if (field === 'rl_lock_true') j.rl_locked = true;
    else if (field === 'rl_lock_false') j.rl_locked = false;
    else if (field === 'layerId') j.layerId = state.activeLayerId;
    else if (field === 'z') {
      const val = Number(document.getElementById('bulk-j-val').value);
      if (!Number.isFinite(val)) continue;
      j.z = val; j.is_surface = val === 0; j.rl_locked = true;
      changed.add(j.id);
    }
  }
  if (changed.size) recomputeConnectedBranchLengths(changed);
  refreshUI();
  showToast(`Updated ${rows.length} junction(s)`, 'ok');
});

document.getElementById('btn-bulk-b-apply').addEventListener('click', () => {
  const filtered = getFilteredSortedBranches();
  const rows = sheetChecked.branches.size > 0
    ? filtered.filter(b => sheetChecked.branches.has(b.id))
    : filtered;
  if (!rows.length) { showToast('No matching branches.', 'err'); return; }
  const field = document.getElementById('bulk-b-field').value;
  const raw = document.getElementById('bulk-b-val').value;
  if (raw === '' && field !== 'resistance_override') { showToast('Enter a numeric value.', 'err'); return; }
  const val = raw === '' ? null : Number(raw);
  pushHistory();
  for (const b of rows) b[field] = val;
  refreshUI();
  showToast(`Updated ${rows.length} branch(es)`, 'ok');
});

function fillDownCheckedRows() {
  if (activeSheet !== 'junctions' && activeSheet !== 'branches') return;
  const checkedSet = sheetChecked[activeSheet];
  const allRows = activeSheet === 'junctions' ? getFilteredSortedJunctions() : getFilteredSortedBranches();
  const rows = allRows.filter(r => checkedSet.has(r.id));
  if (rows.length < 2) { showToast('Check at least 2 rows to Fill Down', 'err'); return; }
  const field = lastEditedSheetField[activeSheet];
  const src = rows[0];
  const val = src[field];
  pushHistory();
  const changedZ = new Set();
  for (let i = 1; i < rows.length; i++) {
    rows[i][field] = val;
    if (activeSheet === 'junctions' && field === 'z') {
      rows[i].is_surface = Number(val) === 0;
      rows[i].rl_locked = true;
      changedZ.add(rows[i].id);
    }
  }
  if (changedZ.size) recomputeConnectedBranchLengths(changedZ);
  refreshUI();
  showToast(`Filled ${field} (${val ?? ''}) down to ${rows.length - 1} row(s)`, 'ok');
}

document.getElementById('btn-sheet-fill-down').addEventListener('click', fillDownCheckedRows);

document.getElementById('btn-sheet-add').addEventListener('click', () => {
  pushHistory();
  if (activeSheet === 'junctions') {
    const j = createJunctionAtWorld(0, 0);
    state.selected = { kind: 'junction', id: j.id };
  } else if (activeSheet === 'branches') {
    if (state.junctions.length < 2) { showToast('Need at least 2 junctions first.', 'err'); return; }
    const b = createBranchObject(state.junctions[0], state.junctions[1], document.getElementById('default-edge-type').value);
    state.branches.push(b);
    state.selected = { kind: 'branch', id: b.id };
  } else {
    const last = state.fanRows[state.fanRows.length - 1];
    state.fanRows.push({
      id: last?.id || 'FAN_MAIN',
      name: last?.name || 'FAN_MAIN',
      flow_m3s: last ? Number(last.flow_m3s) + 40 : 0,
      pressure_pa: last ? Math.max(0, Number(last.pressure_pa) - 500) : 2500,
    });
    syncFanSidebarFromRows();
  }
  refreshUI();
});

document.getElementById('sheet-head').addEventListener('click', e => {
  const th = e.target.closest('th[data-sort]');
  if (!th) return;
  const key = th.dataset.sort;
  const cur = sheetSort[activeSheet];
  if (cur.key === key) {
    if (cur.dir === 1) cur.dir = -1;
    else { cur.key = null; cur.dir = 1; }
  } else {
    cur.key = key; cur.dir = 1;
  }
  renderSpreadsheet();
});

function sortIndicator(sheet, key) {
  const s = sheetSort[sheet];
  if (s.key !== key) return '';
  return s.dir === 1 ? ' ▲' : ' ▼';
}

function renderSpreadsheet() {
  document.getElementById('sh-cnt-j').textContent = state.junctions.length;
  document.getElementById('sh-cnt-b').textContent = state.branches.length;
  document.getElementById('sh-cnt-f').textContent = state.fanRows.length;
  const lSel = document.getElementById('flt-j-layer');
  if (lSel) {
    const prev = lSel.value;
    lSel.innerHTML = '<option value="all">All Layers</option><option value="active">Active Layer</option>' +
      state.layers.map(l => `<option value="${l.id}">${l.name}</option>`).join('');
    lSel.value = [...lSel.options].some(o => o.value === prev) ? prev : 'all';
  }
  if (sheetDrawer.classList.contains('hidden')) return;

  const thead = document.getElementById('sheet-head');
  const tbody = document.getElementById('sheet-body');
  const matchBadge = document.getElementById('sheet-match-count');
  tbody.innerHTML = '';

  if (activeSheet === 'junctions') {
    const rows = getFilteredSortedJunctions();
    matchBadge.textContent = rows.length !== state.junctions.length ? `Showing ${rows.length} / ${state.junctions.length}` : '';
    const allChk = rows.length > 0 && rows.every(j => sheetChecked.junctions.has(j.id));
    thead.innerHTML = `<tr>
      <th style="width:26px; text-align:center;"><input type="checkbox" id="sheet-chk-all" ${allChk ? 'checked' : ''} title="Check/Uncheck all visible rows" /></th>
      <th class="sortable" data-sort="id">ID${sortIndicator('junctions', 'id')}</th>
      <th class="sortable" data-sort="x">X (m)${sortIndicator('junctions', 'x')}</th>
      <th class="sortable" data-sort="y">Y (m)${sortIndicator('junctions', 'y')}</th>
      <th class="sortable" data-sort="z">Z / RL (m)${sortIndicator('junctions', 'z')}</th>
      <th>RL Lock</th><th>Surface</th>
      <th class="sortable" data-sort="layerId">Layer${sortIndicator('junctions', 'layerId')}</th>
      <th></th></tr>`;
    for (const j of rows) {
      const tr = document.createElement('tr');
      if (state.selected?.kind === 'junction' && state.selected.id === j.id) tr.className = 'selected-row';
      tr.dataset.kind = 'junction';
      tr.dataset.id = j.id;
      const isChk = sheetChecked.junctions.has(j.id);
      const layerOpts = state.layers.map(l => `<option value="${l.id}" ${l.id === j.layerId ? 'selected' : ''}>${l.name}</option>`).join('');
      tr.innerHTML = `
        <td style="text-align:center;"><input type="checkbox" class="sheet-row-chk" data-chk-id="${j.id}" ${isChk ? 'checked' : ''} /></td>
        <td><input data-f="id" type="text" value="${j.id}" /></td>
        <td><input data-f="x" type="number" step="0.5" value="${j.x}" /></td>
        <td><input data-f="y" type="number" step="0.5" value="${j.y}" /></td>
        <td><input data-f="z" type="number" step="1" value="${j.z}" /></td>
        <td style="text-align:center;"><input data-f="rl_locked" type="checkbox" ${j.rl_locked ? 'checked' : ''} /></td>
        <td style="text-align:center;"><input data-f="is_surface" type="checkbox" ${j.is_surface ? 'checked' : ''} /></td>
        <td><select data-f="layerId">${layerOpts}</select></td>
        <td><button class="btn btn-danger" data-del="1" style="padding:2px 6px;">&times;</button></td>`;
      tbody.appendChild(tr);
    }
    updateBulkApplyLabels();
  } else if (activeSheet === 'branches') {
    const rows = getFilteredSortedBranches();
    matchBadge.textContent = rows.length !== state.branches.length ? `Showing ${rows.length} / ${state.branches.length}` : '';
    const allChk = rows.length > 0 && rows.every(b => sheetChecked.branches.has(b.id));
    thead.innerHTML = `<tr>
      <th style="width:26px; text-align:center;"><input type="checkbox" id="sheet-chk-all" ${allChk ? 'checked' : ''} title="Check/Uncheck all visible rows" /></th>
      <th class="sortable" data-sort="id">ID${sortIndicator('branches', 'id')}</th>
      <th class="sortable" data-sort="from_junction">From${sortIndicator('branches', 'from_junction')}</th>
      <th class="sortable" data-sort="to_junction">To${sortIndicator('branches', 'to_junction')}</th>
      <th class="sortable" data-sort="airway_type">Type${sortIndicator('branches', 'airway_type')}</th>
      <th class="sortable" data-sort="length_m">Length (m)${sortIndicator('branches', 'length_m')}</th>
      <th class="sortable" data-sort="area_m2">Area (m²)${sortIndicator('branches', 'area_m2')}</th>
      <th class="sortable" data-sort="friction_k">k${sortIndicator('branches', 'friction_k')}</th>
      <th class="sortable" data-sort="resistance_override">R Override${sortIndicator('branches', 'resistance_override')}</th>
      <th class="sortable" data-sort="regulator_resistance">Regulator${sortIndicator('branches', 'regulator_resistance')}</th>
      <th class="sortable" data-sort="fan_id">Fan ID${sortIndicator('branches', 'fan_id')}</th>
      <th></th></tr>`;
    const types = ['intake', 'working', 'return', 'shaft', 'exhaust', 'stopping', 'other'];
    for (const b of rows) {
      const tr = document.createElement('tr');
      if (state.selected?.kind === 'branch' && state.selected.id === b.id) tr.className = 'selected-row';
      tr.dataset.kind = 'branch';
      tr.dataset.id = b.id;
      const isChk = sheetChecked.branches.has(b.id);
      const typeOpts = types.map(t => `<option value="${t}" ${t === b.airway_type ? 'selected' : ''}>${t}</option>`).join('');
      tr.innerHTML = `
        <td style="text-align:center;"><input type="checkbox" class="sheet-row-chk" data-chk-id="${b.id}" ${isChk ? 'checked' : ''} /></td>
        <td><input data-f="id" type="text" value="${b.id}" /></td>
        <td><input data-f="from_junction" type="text" value="${b.from_junction}" /></td>
        <td><input data-f="to_junction" type="text" value="${b.to_junction}" /></td>
        <td><select data-f="airway_type">${typeOpts}</select></td>
        <td><input data-f="length_m" type="number" step="1" value="${b.length_m}" /></td>
        <td><input data-f="area_m2" type="number" step="0.5" value="${b.area_m2}" /></td>
        <td><input data-f="friction_k" type="number" step="0.001" value="${b.friction_k}" /></td>
        <td><input data-f="resistance_override" type="number" step="1" value="${b.resistance_override ?? ''}" placeholder="Auto" /></td>
        <td><input data-f="regulator_resistance" type="number" step="0.05" value="${b.regulator_resistance ?? 0}" /></td>
        <td><input data-f="fan_id" type="text" value="${b.fan_id || ''}" /></td>
        <td><button class="btn btn-danger" data-del="1" style="padding:2px 6px;">&times;</button></td>`;
      tbody.appendChild(tr);
    }
    updateBulkApplyLabels();
  } else {
    const q = (document.getElementById('sheet-filter').value || '').trim().toLowerCase();
    const rows = state.fanRows.map((r, idx) => ({ ...r, idx })).filter(r => !q || r.id.toLowerCase().includes(q) || r.name.toLowerCase().includes(q));
    matchBadge.textContent = rows.length !== state.fanRows.length ? `Showing ${rows.length} / ${state.fanRows.length}` : '';
    thead.innerHTML = '<tr><th>Fan ID</th><th>Name</th><th>Flow Q (m³/s)</th><th>Pressure ΔP (Pa)</th><th></th></tr>';
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.dataset.kind = 'fan';
      tr.dataset.id = String(r.idx);
      tr.innerHTML = `
        <td><input data-f="id" type="text" value="${r.id}" /></td>
        <td><input data-f="name" type="text" value="${r.name}" /></td>
        <td><input data-f="flow_m3s" type="number" step="5" value="${r.flow_m3s}" /></td>
        <td><input data-f="pressure_pa" type="number" step="50" value="${r.pressure_pa}" /></td>
        <td><button class="btn btn-danger" data-del="1" style="padding:2px 6px;">&times;</button></td>`;
      tbody.appendChild(tr);
    }
  }
}

document.getElementById('sheet-body').addEventListener('click', e => {
  const tr = e.target.closest('tr');
  if (!tr) return;
  const kind = tr.dataset.kind, id = tr.dataset.id;
  if (e.target.classList.contains('sheet-row-chk')) {
    const chkId = e.target.dataset.chkId;
    const set = sheetChecked[activeSheet];
    if (!set) return;
    if (e.shiftKey && lastCheckedId[activeSheet]) {
      const allChks = [...document.getElementById('sheet-body').querySelectorAll('.sheet-row-chk')];
      const i1 = allChks.findIndex(c => c.dataset.chkId === lastCheckedId[activeSheet]);
      const i2 = allChks.findIndex(c => c.dataset.chkId === chkId);
      if (i1 >= 0 && i2 >= 0) {
        const [lo, hi] = i1 < i2 ? [i1, i2] : [i2, i1];
        for (let k = lo; k <= hi; k++) {
          const cid = allChks[k].dataset.chkId;
          if (e.target.checked) set.add(cid); else set.delete(cid);
          allChks[k].checked = e.target.checked;
        }
      }
    } else {
      if (e.target.checked) set.add(chkId); else set.delete(chkId);
    }
    lastCheckedId[activeSheet] = chkId;
    const hdrChk = document.getElementById('sheet-chk-all');
    if (hdrChk) {
      const allChks = [...document.getElementById('sheet-body').querySelectorAll('.sheet-row-chk')];
      hdrChk.checked = allChks.length > 0 && allChks.every(c => c.checked);
    }
    updateBulkApplyLabels();
    return;
  }
  if (e.target.dataset.del) {
    pushHistory();
    if (kind === 'junction') {
      state.junctions = state.junctions.filter(j => j.id !== id);
      state.branches = state.branches.filter(b => b.from_junction !== id && b.to_junction !== id);
    } else if (kind === 'branch') {
      state.branches = state.branches.filter(b => b.id !== id);
    } else if (kind === 'fan') {
      state.fanRows.splice(Number(id), 1);
      syncFanSidebarFromRows();
    }
    if (state.selected?.id === id) state.selected = null;
    refreshUI();
    return;
  }
  state.selected = { kind, id };
  renderInspector();
  draw();
});

document.getElementById('sheet-body').addEventListener('change', e => {
  const tr = e.target.closest('tr');
  const f = e.target.dataset.f;
  if (!tr || !f) return;
  const kind = tr.dataset.kind, id = tr.dataset.id;
  const mpp = state.metersPerPixel || 1.0;

  if (kind === 'junction') {
    const j = state.junctions.find(x => x.id === id);
    if (!j) return;
    pushHistory();
    if (f === 'id') {
      const nid = e.target.value.trim();
      if (nid && nid !== j.id && !state.junctions.some(x => x.id === nid)) {
        const old = j.id;
        j.id = nid;
        for (const b of state.branches) {
          if (b.from_junction === old) b.from_junction = nid;
          if (b.to_junction === old) b.to_junction = nid;
        }
        if (state.selected?.id === old) state.selected.id = nid;
      }
    } else if (f === 'x') {
      j.x = Number(e.target.value) || 0; j.wx = j.x / mpp;
      recomputeConnectedBranchLengths(new Set([j.id]));
    } else if (f === 'y') {
      j.y = Number(e.target.value) || 0; j.wy = -j.y / mpp;
      recomputeConnectedBranchLengths(new Set([j.id]));
    } else if (f === 'z') {
      j.z = Number(e.target.value) || 0; j.rl_locked = true;
      recomputeConnectedBranchLengths(new Set([j.id]));
    } else if (f === 'rl_locked') {
      j.rl_locked = e.target.checked;
    } else if (f === 'is_surface') {
      j.is_surface = e.target.checked;
    } else if (f === 'layerId') {
      j.layerId = e.target.value;
    }
    refreshUI();
  } else if (kind === 'branch') {
    const b = state.branches.find(x => x.id === id);
    if (!b) return;
    pushHistory();
    if (f === 'id') {
      const nid = e.target.value.trim();
      if (nid && nid !== b.id && !state.branches.some(x => x.id === nid)) {
        b.id = nid;
        if (state.selected?.id === id) state.selected.id = nid;
      }
    } else if (f === 'from_junction' || f === 'to_junction' || f === 'airway_type' || f === 'fan_id') {
      b[f] = e.target.value.trim();
    } else if (f === 'resistance_override') {
      b.resistance_override = e.target.value === '' ? null : Number(e.target.value);
    } else {
      b[f] = Number(e.target.value) || 0;
    }
    refreshUI();
  } else if (kind === 'fan') {
    const r = state.fanRows[Number(id)];
    if (!r) return;
    pushHistory();
    if (f === 'id' || f === 'name') r[f] = e.target.value.trim();
    else r[f] = Number(e.target.value) || 0;
    syncFanSidebarFromRows();
    refreshUI();
  }
});

const SHEET_COLS = {
  junctions: ['id', 'x', 'y', 'z', 'rl_locked', 'is_surface', 'layerId'],
  branches: ['id', 'from_junction', 'to_junction', 'airway_type', 'length_m', 'area_m2', 'friction_k', 'resistance_override', 'regulator_resistance', 'fan_id'],
  fans: ['id', 'name', 'flow_m3s', 'pressure_pa'],
};

document.getElementById('sheet-head').addEventListener('change', e => {
  if (e.target.id !== 'sheet-chk-all') return;
  const set = sheetChecked[activeSheet];
  if (!set) return;
  const allChks = [...document.getElementById('sheet-body').querySelectorAll('.sheet-row-chk')];
  for (const c of allChks) {
    c.checked = e.target.checked;
    if (e.target.checked) set.add(c.dataset.chkId);
    else set.delete(c.dataset.chkId);
  }
  updateBulkApplyLabels();
});

document.getElementById('sheet-body').addEventListener('focusin', e => {
  const f = e.target.dataset?.f;
  if (!f || f === 'id' || f === 'from_junction' || f === 'to_junction') return;
  if (activeSheet === 'junctions' || activeSheet === 'branches') {
    lastEditedSheetField[activeSheet] = f;
    updateBulkApplyLabels();
  }
});

document.getElementById('sheet-body').addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    fillDownCheckedRows();
    return;
  }
  const field = e.target.dataset?.f;
  const tr = e.target.closest('tr');
  if (!field || !tr) return;
  if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (e.target.tagName === 'SELECT' && e.key !== 'Enter') return;
    e.preventDefault();
    const sib = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
    const nextInput = sib?.querySelector(`[data-f="${field}"]`);
    if (nextInput) { nextInput.focus(); nextInput.select?.(); }
  }
});

document.getElementById('sheet-body').addEventListener('paste', e => {
  const text = e.clipboardData?.getData('text/plain') || '';
  if (!text.includes('\t') && !text.includes('\n')) return;
  const tr = e.target.closest('tr');
  const startField = e.target.dataset?.f;
  if (!tr || !startField) return;
  e.preventDefault();

  const cols = SHEET_COLS[activeSheet];
  const startCol = cols.indexOf(startField);
  if (startCol < 0) return;

  let lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  if (!lines.length) return;
  const firstCell = lines[0].split('\t')[0].trim().toLowerCase();
  if (firstCell === 'id' || firstCell === cols[0].toLowerCase()) lines.shift();
  if (!lines.length) return;

  const displayedRows = [...document.getElementById('sheet-body').querySelectorAll('tr')];
  const startRowIdx = displayedRows.indexOf(tr);
  if (startRowIdx < 0) return;

  pushHistory();
  const mpp = state.metersPerPixel || 1.0;
  const changedJ = new Set();
  let updatedCount = 0;

  for (let r = 0; r < lines.length; r++) {
    const rowEl = displayedRows[startRowIdx + r];
    if (!rowEl) break;
    const rowId = rowEl.dataset.id;
    const cells = lines[r].split('\t');

    if (activeSheet === 'junctions') {
      const j = state.junctions.find(x => x.id === rowId);
      if (!j) continue;
      for (let c = 0; c < cells.length && startCol + c < cols.length; c++) {
        const f = cols[startCol + c];
        const raw = cells[c].trim();
        if (f === 'x') { const v = Number(raw); if (Number.isFinite(v)) { j.x = v; j.wx = v / mpp; changedJ.add(j.id); } }
        else if (f === 'y') { const v = Number(raw); if (Number.isFinite(v)) { j.y = v; j.wy = -v / mpp; changedJ.add(j.id); } }
        else if (f === 'z') { const v = Number(raw); if (Number.isFinite(v)) { j.z = v; j.rl_locked = true; j.is_surface = v === 0; changedJ.add(j.id); } }
        else if (f === 'rl_locked') j.rl_locked = raw.toLowerCase() === 'true' || raw === '1';
        else if (f === 'is_surface') j.is_surface = raw.toLowerCase() === 'true' || raw === '1';
        else if (f === 'layerId' && state.layers.some(l => l.id === raw)) j.layerId = raw;
      }
      updatedCount++;
    } else if (activeSheet === 'branches') {
      const b = state.branches.find(x => x.id === rowId);
      if (!b) continue;
      for (let c = 0; c < cells.length && startCol + c < cols.length; c++) {
        const f = cols[startCol + c];
        const raw = cells[c].trim();
        if (f === 'from_junction' || f === 'to_junction' || f === 'airway_type' || f === 'fan_id') b[f] = raw;
        else if (f === 'resistance_override') b.resistance_override = raw === '' ? null : Number(raw);
        else if (f !== 'id') { const v = Number(raw); if (Number.isFinite(v)) b[f] = v; }
      }
      updatedCount++;
    } else {
      const rObj = state.fanRows[Number(rowId)];
      if (!rObj) continue;
      for (let c = 0; c < cells.length && startCol + c < cols.length; c++) {
        const f = cols[startCol + c];
        const raw = cells[c].trim();
        if (f === 'id' || f === 'name') rObj[f] = raw;
        else { const v = Number(raw); if (Number.isFinite(v)) rObj[f] = v; }
      }
      updatedCount++;
    }
  }
  if (activeSheet === 'fans') syncFanSidebarFromRows();
  if (changedJ.size) recomputeConnectedBranchLengths(changedJ);
  refreshUI();
  showToast(`Pasted ${updatedCount} row(s) from clipboard`, 'ok');
});

document.getElementById('xlsx-file-input').addEventListener('change', async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const jSheet = wb.SheetNames.find(s => s.toLowerCase() === 'junctions') || wb.SheetNames[0];
    const bSheet = wb.SheetNames.find(s => s.toLowerCase() === 'branches') || wb.SheetNames[1];
    const fSheet = wb.SheetNames.find(s => s.toLowerCase() === 'fans');
    const lSheet = wb.SheetNames.find(s => s.toLowerCase() === 'layers');
    if (!jSheet || !bSheet) throw new Error('Workbook needs Junctions and Branches sheets.');
    const jRows = XLSX.utils.sheet_to_json(wb.Sheets[jSheet]);
    const bRows = XLSX.utils.sheet_to_json(wb.Sheets[bSheet]);
    const fRows = fSheet ? XLSX.utils.sheet_to_json(wb.Sheets[fSheet]) : [];
    const lRows = lSheet ? XLSX.utils.sheet_to_json(wb.Sheets[lSheet]) : [];
    const fanMap = new Map();
    for (const r of fRows) {
      const fid = String(r.id || r.fan_id || '').trim();
      if (!fid) continue;
      if (!fanMap.has(fid)) fanMap.set(fid, { id: fid, name: r.name || fid, points: [] });
      fanMap.get(fid).points.push({ flow_m3s: Number(r.flow_m3s ?? 0), pressure_pa: Number(r.pressure_pa ?? 0) });
    }
    importMv3dJson({
      ...(lRows.length ? { layers: lRows } : {}),
      junctions: jRows.map(r => ({
        ...r,
        is_surface: String(r.is_surface).toLowerCase() === 'true' || r.is_surface === true,
        rl_locked: String(r.rl_locked).toLowerCase() === 'true' || r.rl_locked === true,
      })),
      branches: bRows,
      fans: [...fanMap.values()],
    });
    showToast(`Imported ${file.name} (${jRows.length}J, ${bRows.length}B)`, 'ok');
  } catch (err) {
    showToast(`Excel import error: ${err.message}`, 'err');
  }
  e.target.value = '';
});

function refreshUI(save = true) {
  renderLayerList();
  renderInspector();
  renderSpreadsheet();
  document.getElementById('cnt-j').textContent = state.junctions.length;
  document.getElementById('cnt-b').textContent = state.branches.length;
  const cf = document.getElementById('cross-from');
  const ct = document.getElementById('cross-to');
  const opts = state.junctions.map(j => `<option value="${j.id}">${j.id} (Z=${j.z}m)</option>`).join('');
  cf.innerHTML = opts; ct.innerHTML = opts;
  if (save) saveSession();
  draw();
}

restoreSession();
resizeCanvas();
refreshUI(false);
updateHistoryButtons();

// Lightweight Read-Only 3D Wireframe Preview (Zero Three.js)
(function initPreview3D() {
  const modal = document.getElementById('preview3d-modal');
  const pCanvas = document.getElementById('preview3d-canvas');
  const pCtx = pCanvas.getContext('2d');
  const zExSel = document.getElementById('p3d-zex');
  const statsEl = document.getElementById('p3d-stats');
  let yaw = -0.65, pitch = 0.55, zoom = 1.0, dragging = false, lastX = 0, lastY = 0;

  function draw3D() {
    if (modal.classList.contains('hidden')) return;
    const rect = pCanvas.parentElement.getBoundingClientRect();
    pCanvas.width = rect.width; pCanvas.height = rect.height;
    pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);

    if (!state.junctions.length) {
      statsEl.textContent = 'No junctions to preview';
      return;
    }
    const zEx = Number(zExSel.value) || 2;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const j of state.junctions) {
      if (j.x < minX) minX = j.x; if (j.x > maxX) maxX = j.x;
      if (j.y < minY) minY = j.y; if (j.y > maxY) maxY = j.y;
      if (j.z < minZ) minZ = j.z; if (j.z > maxZ) maxZ = j.z;
    }
    statsEl.textContent = `${state.junctions.length}J · ${state.branches.length}B · Z: ${minZ}m to ${maxZ}m`;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
    const span = Math.max(40, maxX - minX, maxY - minY, (maxZ - minZ) * zEx);
    const scale = (Math.min(pCanvas.width, pCanvas.height) * 0.68 / span) * zoom;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

    function project(x, y, z) {
      const dx = x - cx, dy = y - cy, dz = (z - cz) * zEx;
      const rx = dx * cosY - dy * sinY;
      const ry = dx * sinY + dy * cosY;
      const rz = ry * sinP + dz * cosP;
      const depth = ry * cosP - dz * sinP;
      return {
        sx: pCanvas.width / 2 + rx * scale,
        sy: pCanvas.height / 2 - rz * scale,
        depth,
      };
    }

    const jMap = new Map(state.junctions.map(j => [j.id, j]));
    for (const b of state.branches) {
      const u = jMap.get(b.from_junction), v = jMap.get(b.to_junction);
      if (!u || !v) continue;
      pCtx.save();
      pCtx.strokeStyle = TYPE_COLORS[b.airway_type] || '#94a3b8';
      pCtx.lineWidth = b.airway_type === 'stopping' ? 1.5 : 2.5;
      if (u.layerId !== v.layerId || b.airway_type === 'shaft') pCtx.setLineDash([5, 4]);
      pCtx.beginPath();
      if (Array.isArray(b.visual_waypoints) && b.visual_waypoints.length > 2) {
        for (let i = 0; i < b.visual_waypoints.length; i++) {
          const wp = b.visual_waypoints[i];
          const p = project(wp[0], wp[1], wp[2] ?? u.z);
          if (i === 0) pCtx.moveTo(p.sx, p.sy); else pCtx.lineTo(p.sx, p.sy);
        }
      } else {
        const p1 = project(u.x, u.y, u.z), p2 = project(v.x, v.y, v.z);
        pCtx.moveTo(p1.sx, p1.sy); pCtx.lineTo(p2.sx, p2.sy);
      }
      pCtx.stroke();
      pCtx.restore();
    }

    for (const j of state.junctions) {
      const p = project(j.x, j.y, j.z);
      pCtx.fillStyle = j.is_surface ? '#facc15' : (j.rl_locked ? '#fb923c' : '#38bdf8');
      pCtx.beginPath();
      pCtx.arc(p.sx, p.sy, j.is_surface || j.rl_locked ? 4 : 2.8, 0, Math.PI * 2);
      pCtx.fill();
    }
  }

  document.getElementById('btn-3d-preview').addEventListener('click', () => {
    modal.classList.remove('hidden');
    draw3D();
  });
  document.getElementById('p3d-close').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', e => { if (e.target === modal) modal.classList.add('hidden'); });
  zExSel.addEventListener('change', draw3D);
  document.querySelectorAll('.p3d-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      yaw = Number(btn.dataset.yaw); pitch = Number(btn.dataset.pitch); zoom = 1.0;
      draw3D();
    });
  });
  pCanvas.addEventListener('pointerdown', e => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    pCanvas.style.cursor = 'grabbing';
    pCanvas.setPointerCapture(e.pointerId);
  });
  pCanvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    yaw += (e.clientX - lastX) * 0.008;
    pitch = Math.max(-1.55, Math.min(1.55, pitch + (e.clientY - lastY) * 0.008));
    lastX = e.clientX; lastY = e.clientY;
    draw3D();
  });
  const stopDrag = () => { dragging = false; pCanvas.style.cursor = 'grab'; };
  pCanvas.addEventListener('pointerup', stopDrag);
  pCanvas.addEventListener('pointercancel', stopDrag);
  pCanvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom = Math.max(0.2, Math.min(8, zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
    draw3D();
  }, { passive: false });
  window.addEventListener('resize', draw3D);
})();

// Reverse handoff receiver from MineVent3D Studio
try {
  const params = new URLSearchParams(window.location.search);
  if (params.get('handoff') === '1') {
    const raw = localStorage.getItem('mv3d_digitizer_handoff_network');
    if (raw) {
      setTimeout(() => {
        try {
          importMv3dJson(JSON.parse(raw));
          showToast('Loaded network from Studio (Ctrl+Z to restore previous plan).', 'ok');
        } catch (err) {
          showToast(`Studio handoff failed: ${err.message}`, 'err');
        }
      }, 150);
    }
  }
  const bc = new BroadcastChannel('mv3d_handoff');
  bc.addEventListener('message', ev => {
    if (ev.data?.type === 'load_in_digitizer' && ev.data.network) {
      try {
        importMv3dJson(ev.data.network);
        showToast('Updated network from Studio (Ctrl+Z to restore previous plan).', 'ok');
      } catch (err) {
        showToast(`Studio sync failed: ${err.message}`, 'err');
      }
    }
  });
} catch { }

window.MV3D_DIGITIZER = {
  state,
  pushHistory,
  refreshUI,
  recomputeConnectedBranchLengths,
  addBranchBetween,
  syncFanSidebarFromRows,
  buildMv3dJson,
  importMv3dJson,
  checkNetwork: runNetworkCheck,
  sendToStudio: sendNetworkToStudio,
};

// =========================================================================
// MOBILE MODE: TOUCH PINCH-ZOOM / 2-FINGER PAN & BOTTOM NAVIGATION
// =========================================================================
function updateMobileDigitizerPills() {
  const finishBtn = document.getElementById('m-btn-finish-poly');
  const multiBtn = document.getElementById('m-btn-multi-select');
  if (finishBtn) {
    finishBtn.classList.toggle('hidden', !(state.mode === 'polyline' && state.polyPrevJ));
  }
  if (multiBtn) {
    multiBtn.classList.toggle('hidden', state.mode !== 'select');
    multiBtn.textContent = `Multi-Select: ${state.multiSelectTouch ? 'ON' : 'OFF'}`;
    multiBtn.classList.toggle('active', !!state.multiSelectTouch);
  }
}

(function setupDigitizerMobileUI() {
  // 2-Finger Pinch-Zoom & Pan on Canvas
  let pinchStart = null;
  function getTouchPair(touches) {
    const t0 = touches[0], t1 = touches[1];
    const cx = (t0.clientX + t1.clientX) / 2;
    const cy = (t0.clientY + t1.clientY) / 2;
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    return { cx, cy, dist };
  }

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      state.pinchActive = true;
      state.panning = false;
      state.draggingJ = null;
      state.dragStartJ = null;
      state.marquee = null;
      const rect = canvas.getBoundingClientRect();
      const pair = getTouchPair(e.touches);
      pinchStart = {
        ...pair,
        rectLeft: rect.left,
        rectTop: rect.top,
        zoom: state.view.zoom,
        panX: state.view.panX,
        panY: state.view.panY,
      };
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchStart) {
      e.preventDefault();
      const pair = getTouchPair(e.touches);
      const scaleFactor = pair.dist / Math.max(10, pinchStart.dist);
      const nextZoom = Math.min(20, Math.max(0.08, pinchStart.zoom * scaleFactor));
      const sx0 = pinchStart.cx - pinchStart.rectLeft;
      const sy0 = pinchStart.cy - pinchStart.rectTop;
      const sx1 = pair.cx - pinchStart.rectLeft;
      const sy1 = pair.cy - pinchStart.rectTop;

      const wx = (sx0 - pinchStart.panX) / pinchStart.zoom;
      const wy = (sy0 - pinchStart.panY) / pinchStart.zoom;
      state.view.zoom = nextZoom;
      state.view.panX = sx1 - wx * nextZoom;
      state.view.panY = sy1 - wy * nextZoom;
      draw();
    }
  }, { passive: false });

  const endPinch = (e) => {
    if (e.touches.length < 2) {
      pinchStart = null;
      if (e.touches.length === 0) {
        setTimeout(() => { state.pinchActive = false; }, 50);
      }
    }
  };
  canvas.addEventListener('touchend', endPinch);
  canvas.addEventListener('touchcancel', endPinch);

  // Contextual Mobile Action Pills
  document.getElementById('m-btn-finish-poly')?.addEventListener('click', () => {
    if (state.mode === 'polyline' && state.polyPrevJ) {
      finishPolyline();
      updateMobileDigitizerPills();
    }
  });
  document.getElementById('m-btn-multi-select')?.addEventListener('click', () => {
    state.multiSelectTouch = !state.multiSelectTouch;
    updateMobileDigitizerPills();
  });

  // Update pills on refreshUI
  const origRefreshUI = refreshUI;
  // Also observe pointerup so Finish Polyline appears right after placing 1st vertex
  window.addEventListener('pointerup', () => updateMobileDigitizerPills());

  // Mobile Bottom Nav
  const nav = document.getElementById('m-dig-nav');
  const leftSide = document.getElementById('left-sidebar');
  const rightSide = document.querySelector('.inspector');
  const sheetDrawer = document.getElementById('sheet-drawer');

  function setDigTab(tab) {
    if (!nav) return;
    nav.querySelectorAll('.m-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.mTab === tab));
    leftSide?.classList.toggle('m-sheet-open', tab === 'layers');
    rightSide?.classList.toggle('m-sheet-open', tab === 'inspector');
    if (sheetDrawer) {
      const wantTable = tab === 'table';
      const isOpen = !sheetDrawer.classList.contains('hidden');
      if (wantTable && !isOpen) {
        document.getElementById('btn-toggle-sheet')?.click();
      } else if (!wantTable && isOpen && document.documentElement.dataset.viewMode === 'mobile') {
        sheetDrawer.classList.add('hidden');
      }
    }
  }

  nav?.addEventListener('click', (e) => {
    const btn = e.target.closest('.m-nav-btn');
    if (!btn) return;
    const tab = btn.dataset.mTab;
    const isAlreadyOpen =
      (tab === 'layers' && leftSide?.classList.contains('m-sheet-open')) ||
      (tab === 'inspector' && rightSide?.classList.contains('m-sheet-open')) ||
      (tab === 'table' && sheetDrawer && !sheetDrawer.classList.contains('hidden'));
    setDigTab(isAlreadyOpen && tab !== 'canvas' ? 'canvas' : tab);
  });

  // Mobile Tools & Actions Menu
  const menuBtn = document.getElementById('m-dig-menu-btn');
  const menuPop = document.getElementById('m-dig-menu');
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
      } else if (e.target.closest('[data-m-close-menu]')) {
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

  window.addEventListener('mv3d:viewmodechange', (e) => {
    if (e.detail?.mode === 'desktop') {
      leftSide?.classList.remove('m-sheet-open');
      rightSide?.classList.remove('m-sheet-open');
      menuPop?.classList.remove('open');
      nav?.querySelectorAll('.m-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.mTab === 'canvas'));
      if (state.mode === 'pan') setMode('select');
    }
    updateMobileDigitizerPills();
  });
})();
