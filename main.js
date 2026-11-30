// ==================== 生物进化模拟器 - 主入口 ====================

let canvas, ctx;
let logicalWidth = 1200;
let logicalHeight = 800;
let dpr = 1;

let isPaused = false;
let simSpeed = 1;
let selectedTool = 'ant'; // 'ant'|'bird'|'anteater'|'snake'|'hawk'|'food'|'rock'|'meteor'|'mutagen'|'inspect'
let spawnBatchSize = 1;   // 1 | 5 | 12
let currentPreset = 'balanced';
let generation = 0;
let simTick = 0;
let highestLoggedGen = 0;
let prevWeatherType = 'clear';

let camera = {
  x: 0,
  y: 0,
  zoom: 0.9,
  minZoom: 0.25,
  maxZoom: 3.0,
  isDragging: false,
  lastX: 0,
  lastY: 0,
  dragMoved: false
};

let creatures = [];
let antNests = [];
let world = null;
let pheromoneGrid = null;
let particles = null;
let statsTracker = null;

// 空间索引（每帧刷新）
const antSpatialGrid = new SpatialGrid(100);
const birdSpatialGrid = new SpatialGrid(120);
const predatorSpatialGrid = new SpatialGrid(140);
const hawkSpatialGrid = new SpatialGrid(180);

// 观察与追踪状态
let inspectedEntity = null;
let isFollowingInspected = false;
let minimapDragging = false;

// 拖拽批量放置状态
let dragState = {
  isDragging: false,
  startX: 0,
  startY: 0,
  currentX: 0,
  currentY: 0,
  movedDist: 0,
  count: 1
};

// 触摸状态
let touchState = {
  lastX: 0,
  lastY: 0,
  lastDist: 0,
  isDragging: false,
  isPinching: false,
  touchStartTime: 0
};

// ==================== 初始化 ====================
function init() {
  canvas = document.getElementById('game-canvas');
  ctx = canvas.getContext('2d');
  if (!ctx) {
    alert('您的浏览器不支持 Canvas，请使用现代浏览器。');
    return;
  }

  particles = new ParticleSystem(CONFIG.MAX_PARTICLES);
  statsTracker = new StatsTracker(120, 30);

  resizeCanvas();
  setupEventListeners();
  loadPreset(currentPreset);

  // 宽屏默认打开生态曲线面板，窄屏折叠以保持视野宽敞
  const statsPanel = document.getElementById('stats-panel');
  if (statsPanel && window.innerWidth < 1100) {
    statsPanel.classList.add('hidden');
  }

  gameLoop();
}

function centerCamera() {
  camera.x = CONFIG.WORLD_WIDTH / 2 - logicalWidth / (2 * camera.zoom);
  camera.y = CONFIG.WORLD_HEIGHT / 2 - logicalHeight / (2 * camera.zoom);
}

function screenToWorld(sx, sy) {
  return {
    x: sx / camera.zoom + camera.x,
    y: sy / camera.zoom + camera.y
  };
}

function resizeCanvas() {
  const wrapper = document.querySelector('.canvas-wrapper');
  if (!wrapper) return;
  logicalWidth = Math.max(200, wrapper.clientWidth);
  logicalHeight = Math.max(200, wrapper.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(logicalWidth * dpr);
  canvas.height = Math.floor(logicalHeight * dpr);
  canvas.style.width = `${logicalWidth}px`;
  canvas.style.height = `${logicalHeight}px`;
}

// ==================== 生态预设加载 ====================
function loadPreset(presetKey = 'balanced') {
  currentPreset = presetKey;
  creatures = [];
  antNests = [];
  generation = 0;
  simTick = 0;
  highestLoggedGen = 0;
  prevWeatherType = 'clear';
  inspectedEntity = null;
  isFollowingInspected = false;
  if (particles) particles.clear();
  if (statsTracker) statsTracker.reset();
  if (typeof Chronicle !== 'undefined') Chronicle.reset();

  world = new World(CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT);
  world.init();
  pheromoneGrid = new PheromoneGrid(CONFIG.WORLD_WIDTH, CONFIG.WORLD_HEIGHT, 12);

  camera.zoom = Math.min(1.0, Math.max(0.55, Math.min(logicalWidth / 1500, logicalHeight / 1000)));
  centerCamera();

  const cx = CONFIG.WORLD_WIDTH / 2;
  const cy = CONFIG.WORLD_HEIGHT / 2;

  if (presetKey === 'balanced') {
    // 2 个蚁巢 + 工兵搭配
    spawnAntColony(cx - 260, cy + 40, 10);
    spawnAntColony(cx + 260, cy - 60, 10);
    // 在蚁巢周围放一些浆果丛加速初期精彩交互
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      world.spawnPlant(cx + Math.cos(a) * 140, cy + Math.sin(a) * 120, 'berry', true);
    }
    // 鸟群
    spawnFlock(cx - 60, cy - 190, 16);
    // 捕食者（蛇分散在灌木草丛中隐蔽伏击，雄鹰成对巡弋高空）
    spawnCreature(cx - 260, cy + 90, 'anteater', 2);
    for (let i = 0; i < 3; i++) {
      const bush = world.bushes[i % Math.max(1, world.bushes.length)];
      const sx = bush ? bush.x : cx + (i - 1) * 260;
      const sy = bush ? bush.y : cy - 160;
      spawnCreature(sx, sy, 'snake', 1);
    }
    spawnCreature(cx - 320, cy - 300, 'hawk', 1);
    spawnCreature(cx + 320, cy - 280, 'hawk', 1);
    Chronicle.log('🌿 平衡生态已开启，5 大物种与自然地形共存演化', cx, cy);
  } else if (presetKey === 'antwar') {
    // 双蚁群绕石竞食实验
    world.addRock(cx, cy - 55, 34);
    world.addRock(cx, cy + 55, 34);
    spawnAntColony(cx - 320, cy, 18);
    spawnAntColony(cx + 320, cy, 18);
    for (let i = 0; i < 18; i++) {
      world.spawnPlant(cx + (Math.random() - 0.5) * 140, cy + (Math.random() - 0.5) * 260, 'berry', true);
    }
    spawnCreature(cx, cy - 320, 'anteater', 2);
    Chronicle.log('⚔️ 双蚁群争霸开始！兵蚁将在浆果带展开领地冲突', cx, cy);
  } else if (presetKey === 'ambush') {
    // 鸟群与草丛伏击蛇 + 高空雄鹰
    spawnFlock(cx - 180, cy - 120, 22);
    spawnFlock(cx + 180, cy + 100, 10);
    for (let i = 0; i < 5; i++) {
      const bush = world.bushes[i % world.bushes.length];
      const sx = bush ? bush.x : cx + (Math.random() - 0.5) * 600;
      const sy = bush ? bush.y : cy + (Math.random() - 0.5) * 400;
      spawnCreature(sx, sy, 'snake', 1);
    }
    spawnCreature(cx, cy - 260, 'hawk', 1);
    Chronicle.log('🐍 飞鸟与伏击：毒蛇潜伏草丛，雄鹰巡弋高空', cx, cy);
  } else {
    Chronicle.log('🧪 空白沙盒就绪，点击地图自由投放物种或神力', cx, cy);
  }

  if (statsTracker) {
    statsTracker.record(simTick, creatures, world.getPlantCount(), generation);
  }
  updateUIAll();
}

function spawnAntColony(x, y, count = 10) {
  const safePos = findDryGround(x, y);
  const nest = new AntNest(safePos.x, safePos.y);
  nest.foodStored = 6;
  antNests.push(nest);

  for (let i = 0; i < count; i++) {
    const caste = i < Math.max(1, Math.floor(count * 0.2)) ? 'soldier' : 'worker';
    const a = (Math.PI * 2 * i) / count;
    const ant = new Ant(
      nest.x + Math.cos(a) * 24,
      nest.y + Math.sin(a) * 24,
      nest.x,
      nest.y,
      GeneUtils.mutate(nest.colonyGene, 0.4, 0.12),
      caste,
      nest.colonyColor,
      nest.id
    );
    creatures.push(ant);
  }
}

function spawnFlock(x, y, count = 12) {
  const baseAngle = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const bird = new Bird(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.5) * 90);
    const a = baseAngle + (Math.random() - 0.5) * 0.5;
    bird.vx = Math.cos(a) * bird.maxSpeed;
    bird.vy = Math.sin(a) * bird.maxSpeed;
    creatures.push(bird);
  }
}

function findDryGround(x, y) {
  if (!world.isInWater(x, y, 20) && !world.isInsideRock(x, y, 20)) {
    return { x, y };
  }
  for (let r = 30; r <= 240; r += 30) {
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const nx = x + Math.cos(a) * r;
      const ny = y + Math.sin(a) * r;
      if (!world.isInWater(nx, ny, 20) && !world.isInsideRock(nx, ny, 20)) {
        return { x: nx, y: ny };
      }
    }
  }
  return { x, y };
}

// ==================== 事件监听 ====================
function setupEventListeners() {
  window.addEventListener('resize', resizeCanvas);

  // 工具/物种按钮
  document.querySelectorAll('.species-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.species-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedTool = btn.dataset.species;
      updateCursor();
    });
  });

  // 批量生成倍率切换
  const batchBtn = document.getElementById('btn-batch');
  if (batchBtn) {
    batchBtn.addEventListener('click', cycleBatchSize);
  }

  // 速度按钮
  const speedBtn = document.getElementById('btn-speed');
  if (speedBtn) {
    speedBtn.addEventListener('click', cycleSimSpeed);
  }

  // 信息素显示切换按钮
  const pheroBtn = document.getElementById('btn-pheromone');
  if (pheroBtn) {
    pheroBtn.addEventListener('click', togglePheromoneDisplay);
  }

  // 降雨按钮
  const rainBtn = document.getElementById('btn-rain');
  if (rainBtn) {
    rainBtn.addEventListener('click', triggerWeatherRain);
  }

  // 曲线图与极简模式开关
  const chartBtn = document.getElementById('btn-stats-toggle');
  if (chartBtn) {
    chartBtn.addEventListener('click', toggleStatsPanel);
  }
  const closeStatsBtn = document.getElementById('btn-close-stats');
  if (closeStatsBtn) {
    closeStatsBtn.addEventListener('click', toggleStatsPanel);
  }
  const zenBtn = document.getElementById('btn-zen');
  if (zenBtn) {
    zenBtn.addEventListener('click', toggleZenMode);
  }

  // 观察面板与实验台按钮
  const followBtn = document.getElementById('btn-follow-inspected');
  if (followBtn) followBtn.addEventListener('click', toggleFollowInspected);

  const closeInspBtn = document.getElementById('btn-close-inspector');
  if (closeInspBtn) closeInspBtn.addEventListener('click', clearInspection);

  const feedLabBtn = document.getElementById('btn-lab-feed');
  if (feedLabBtn) feedLabBtn.addEventListener('click', labFeedInspected);

  const mutateLabBtn = document.getElementById('btn-lab-mutate');
  if (mutateLabBtn) mutateLabBtn.addEventListener('click', labMutateInspected);

  const breedLabBtn = document.getElementById('btn-lab-breed');
  if (breedLabBtn) breedLabBtn.addEventListener('click', labBreedInspected);

  const soundBtn = document.getElementById('btn-sound');
  if (soundBtn) soundBtn.addEventListener('click', toggleSoundFX);

  const chronicleEl = document.getElementById('chronicle-list');
  if (chronicleEl) {
    chronicleEl.addEventListener('click', e => {
      const item = e.target.closest('.chronicle-item');
      if (!item) return;
      const idx = parseInt(item.dataset.evIdx, 10);
      const ev = Chronicle.events[idx];
      if (!ev || ev.x === null || ev.y === null) return;
      isFollowingInspected = false;
      camera.x = ev.x - logicalWidth / (2 * camera.zoom);
      camera.y = ev.y - logicalHeight / (2 * camera.zoom);
      if (ev.target && ev.target.isAlive !== false) {
        inspectedEntity = ev.target;
        isFollowingInspected = true;
        updateInspectorUI();
      }
    });
  }

  // 预设切换
  const presetSelect = document.getElementById('preset-select');
  if (presetSelect) {
    presetSelect.addEventListener('change', e => {
      loadPreset(e.target.value);
    });
  }

  // 暂停与重置
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-reset').addEventListener('click', resetGame);

  // Canvas 鼠标事件
  canvas.addEventListener('mousemove', onCanvasMouseMove);
  canvas.addEventListener('mousedown', onCanvasMouseDown);
  canvas.addEventListener('mouseup', onCanvasMouseUp);
  canvas.addEventListener('mouseleave', onCanvasMouseLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // 小地图点击/拖拽跳转视角
  const minimap = document.getElementById('minimap-canvas');
  if (minimap) {
    minimap.addEventListener('mousedown', e => {
      minimapDragging = true;
      jumpCameraFromMinimap(e, minimap);
    });
    window.addEventListener('mousemove', e => {
      if (minimapDragging) jumpCameraFromMinimap(e, minimap);
    });
    window.addEventListener('mouseup', () => {
      minimapDragging = false;
    });
  }

  document.addEventListener('keydown', onKeyDown);
  setupTouchListeners();
}

function jumpCameraFromMinimap(e, minimap) {
  if (!world) return;
  const rect = minimap.getBoundingClientRect();
  const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  const bounds = world.viewBounds;
  const wx = bounds.minX + rx * (bounds.maxX - bounds.minX);
  const wy = bounds.minY + ry * (bounds.maxY - bounds.minY);
  isFollowingInspected = false;
  camera.x = wx - logicalWidth / (2 * camera.zoom);
  camera.y = wy - logicalHeight / (2 * camera.zoom);
}

function updateCursor() {
  if (camera.isDragging) {
    canvas.style.cursor = 'grabbing';
  } else if (selectedTool === 'inspect') {
    canvas.style.cursor = 'pointer';
  } else {
    canvas.style.cursor = 'crosshair';
  }
}

// ==================== 触摸交互 ====================
function setupTouchListeners() {
  canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
  canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
  canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
}

function handleTouchStart(e) {
  e.preventDefault();
  if (e.touches.length === 1) {
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    touchState.lastX = touch.clientX - rect.left;
    touchState.lastY = touch.clientY - rect.top;
    touchState.touchStartTime = Date.now();
    touchState.isDragging = false;
    touchState.isPinching = false;
  } else if (e.touches.length === 2) {
    touchState.isPinching = true;
    touchState.isDragging = false;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    touchState.lastDist = Math.sqrt(dx * dx + dy * dy);
  }
}

function handleTouchMove(e) {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  if (e.touches.length === 1 && !touchState.isPinching) {
    const touch = e.touches[0];
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;
    const dx = x - touchState.lastX;
    const dy = y - touchState.lastY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      touchState.isDragging = true;
      isFollowingInspected = false;
      camera.x -= dx / camera.zoom;
      camera.y -= dy / camera.zoom;
    }
    touchState.lastX = x;
    touchState.lastY = y;
  } else if (e.touches.length === 2) {
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (touchState.lastDist > 0) {
      const delta = (dist - touchState.lastDist) * 0.005;
      const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
      const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
      const worldX = centerX / camera.zoom + camera.x;
      const worldY = centerY / camera.zoom + camera.y;
      camera.zoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, camera.zoom + delta));
      camera.x = worldX - centerX / camera.zoom;
      camera.y = worldY - centerY / camera.zoom;
    }
    touchState.lastDist = dist;
  }
}

function handleTouchEnd(e) {
  e.preventDefault();
  if (!touchState.isDragging && !touchState.isPinching && e.changedTouches.length === 1) {
    if (Date.now() - touchState.touchStartTime < 300) {
      const touch = e.changedTouches[0];
      const rect = canvas.getBoundingClientRect();
      handlePrimaryTap(touch.clientX - rect.left, touch.clientY - rect.top, false);
    }
  }
  if (e.touches.length === 0) {
    touchState.isDragging = false;
    touchState.isPinching = false;
  }
}

// ==================== 鼠标交互 ====================
function onWheel(e) {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  const newZoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, camera.zoom * factor));
  if (newZoom !== camera.zoom) {
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const worldX = mouseX / camera.zoom + camera.x;
    const worldY = mouseY / camera.zoom + camera.y;
    camera.zoom = newZoom;
    camera.x = worldX - mouseX / camera.zoom;
    camera.y = worldY - mouseY / camera.zoom;
  }
}

function onCanvasMouseDown(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  // 右键 / 中键 / Shift+左键 平移地图
  if (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey)) {
    camera.isDragging = true;
    camera.lastX = sx;
    camera.lastY = sy;
    camera.dragMoved = false;
    updateCursor();
    e.preventDefault();
    return;
  }

  // 左键点击或拖拽批量放置
  if (e.button === 0) {
    if (e.altKey || selectedTool === 'inspect') {
      handlePrimaryTap(sx, sy, true);
      return;
    }
    dragState.isDragging = true;
    dragState.startX = sx;
    dragState.startY = sy;
    dragState.currentX = sx;
    dragState.currentY = sy;
    dragState.movedDist = 0;
    dragState.count = spawnBatchSize;
  }
}

function onCanvasMouseMove(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  if (camera.isDragging) {
    const dx = sx - camera.lastX;
    const dy = sy - camera.lastY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      camera.dragMoved = true;
      isFollowingInspected = false;
    }
    camera.x -= dx / camera.zoom;
    camera.y -= dy / camera.zoom;
    camera.lastX = sx;
    camera.lastY = sy;
    updateCursor();
    return;
  }

  if (dragState.isDragging) {
    dragState.currentX = sx;
    dragState.currentY = sy;
    const dx = sx - dragState.startX;
    const dy = sy - dragState.startY;
    dragState.movedDist = Math.hypot(dx, dy);
    if (dragState.movedDist > 12) {
      dragState.count = Math.min(18, Math.max(spawnBatchSize, Math.floor(dragState.movedDist / 24)));
    } else {
      dragState.count = spawnBatchSize;
    }
    canvas.style.cursor = 'grabbing';
  }
}

function onCanvasMouseUp(e) {
  if (camera.isDragging) {
    camera.isDragging = false;
    updateCursor();
    return;
  }

  if (dragState.isDragging) {
    const count = dragState.movedDist > 12 ? dragState.count : spawnBatchSize;
    const sx = dragState.currentX;
    const sy = dragState.currentY;
    resetDragState();
    applyToolAtScreen(sx, sy, count);
    updateCursor();
  }
}

function onCanvasMouseLeave() {
  camera.isDragging = false;
  if (dragState.isDragging) resetDragState();
  updateCursor();
}

function resetDragState() {
  dragState.isDragging = false;
  dragState.movedDist = 0;
  dragState.count = spawnBatchSize;
}

function handlePrimaryTap(sx, sy, forceInspect = false) {
  if (forceInspect || selectedTool === 'inspect') {
    inspectAtScreen(sx, sy);
  } else {
    applyToolAtScreen(sx, sy, spawnBatchSize);
  }
}

function applyToolAtScreen(sx, sy, count = 1) {
  const worldPos = screenToWorld(sx, sy);

  if (selectedTool === 'inspect') {
    inspectAtScreen(sx, sy);
    return;
  }

  if (selectedTool === 'food') {
    const n = Math.max(2, count * 2);
    for (let i = 0; i < n; i++) {
      const ox = (Math.random() - 0.5) * (35 + count * 4);
      const oy = (Math.random() - 0.5) * (35 + count * 4);
      const pType = Math.random() < 0.45 ? 'berry' : Math.random() < 0.75 ? 'flower' : 'herb';
      world.spawnPlant(worldPos.x + ox, worldPos.y + oy, pType, true);
    }
    if (particles) {
      particles.emitRing(worldPos.x, worldPos.y, 'rgba(78, 205, 196, 0.7)', 30, 20, 1.8);
    }
    updateStatusBar();
    return;
  }

  if (selectedTool === 'rock') {
    const res = world.addRock(worldPos.x, worldPos.y, 20 + Math.random() * 14);
    if (particles) {
      particles.emitRing(res.rock.x, res.rock.y, res.removed ? 'rgba(248, 113, 113, 0.7)' : 'rgba(148, 163, 184, 0.7)', 28, 18, 1.5);
    }
    return;
  }

  if (selectedTool === 'meteor') {
    triggerMeteorStrike(worldPos.x, worldPos.y);
    return;
  }

  if (selectedTool === 'mutagen') {
    triggerMutagenPulse(worldPos.x, worldPos.y);
    return;
  }

  spawnCreature(worldPos.x, worldPos.y, selectedTool, count);
  updateStatusBar();
}

function triggerMeteorStrike(wx, wy) {
  const blastR = 165;
  const innerR = 52;
  world.addScorchMark(wx, wy, 95);

  if (particles) {
    particles.emitRing(wx, wy, 'rgba(251, 146, 60, 0.9)', blastR, 30, 3);
    particles.emitRing(wx, wy, 'rgba(254, 240, 138, 0.85)', 85, 22, 2);
    particles.emitSpark(wx, wy, '#f97316', 22, 3.8, 3.2, 32);
  }

  // 清除中心岩石与植物，并在焦土上留下丰富营养点以便后续生态演替再生
  world.rocks = world.rocks.filter(r => Math.hypot(r.x - wx, r.y - wy) > innerR + r.radius * 0.5);
  for (let i = world.plants.length - 1; i >= 0; i--) {
    const p = world.plants[i];
    if (Math.hypot(p.x - wx, p.y - wy) < innerR + 15) {
      world.plants.splice(i, 1);
    }
  }
  for (let k = 0; k < 4; k++) {
    const a = (Math.PI * 2 * k) / 4 + Math.random() * 0.5;
    const d = 22 + Math.random() * 45;
    world.addNutrientSpot(wx + Math.cos(a) * d, wy + Math.sin(a) * d, 3);
  }

  // 冲击波推飞生物并造成中心灼伤
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive || c.isInsideNest) continue;
    const dx = c.x - wx;
    const dy = c.y - wy;
    const dist = Math.hypot(dx, dy);
    if (dist < blastR) {
      const ratio = 1 - dist / blastR;
      const nx = dist > 1 ? dx / dist : Math.cos(i);
      const ny = dist > 1 ? dy / dist : Math.sin(i);
      c.x += nx * ratio * 55;
      c.y += ny * ratio * 55;
      c.vx = nx;
      c.vy = ny;
      if (dist < innerR) {
        c.takeDamage(28 * ratio + 10, particles);
      }
    }
  }

  SoundFX.playMeteor();
  Chronicle.log('☄️ 陨石坠落轰击大地！焦土将孕育新一轮物种演替', wx, wy);
}

function triggerMutagenPulse(wx, wy) {
  const pulseR = 155;
  if (particles) {
    particles.emitRing(wx, wy, 'rgba(192, 132, 252, 0.9)', pulseR, 34, 2.8);
    particles.emitRing(wx, wy, 'rgba(232, 121, 249, 0.75)', 85, 24, 2.0);
    particles.emitSpark(wx, wy, '#c084fc', 16, 2.4, 2.6, 26);
  }

  let affected = 0;
  let lastTarget = null;
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive) continue;
    if (Math.hypot(c.x - wx, c.y - wy) <= pulseR) {
      c.forceMutate(particles);
      c.reproductionCooldown = Math.floor(c.reproductionCooldown * 0.3);
      affected++;
      lastTarget = c;
    }
  }
  for (let i = 0; i < antNests.length; i++) {
    const n = antNests[i];
    if (Math.hypot(n.x - wx, n.y - wy) <= pulseR) {
      n.colonyGene = GeneUtils.mutate(n.colonyGene, 0.9, 0.3, 0.6);
      GeneUtils.grantRandomTrait(n.colonyGene);
    }
  }

  SoundFX.playMutate();
  if (affected > 0) {
    Chronicle.log(`🧬 辐射变异波触发！${affected} 只生物基因发生跃迁`, wx, wy, lastTarget);
  } else {
    Chronicle.log('🧬 释放变异脉冲（范围内暂无生物）', wx, wy);
  }
}

function inspectAtScreen(sx, sy) {
  const wp = screenToWorld(sx, sy);
  const hitRadius = 26 / Math.max(0.5, camera.zoom);

  let best = null;
  let bestDist = hitRadius;

  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive || c.isInsideNest) continue;
    const d = Math.hypot(c.x - wp.x, c.y - wp.y) - c.size * 0.5;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  if (!best) {
    for (let i = 0; i < antNests.length; i++) {
      const n = antNests[i];
      const d = Math.hypot(n.x - wp.x, n.y - wp.y) - n.size;
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
  }

  inspectedEntity = best;
  if (!best) isFollowingInspected = false;
  updateInspectorUI();
}

// ==================== 快捷控制 ====================
function onKeyDown(e) {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  switch (e.code) {
    case 'Space':
      e.preventDefault();
      togglePause();
      break;
    case 'KeyR':
      resetGame();
      break;
    case 'KeyP':
      togglePheromoneDisplay();
      break;
    case 'KeyC':
      toggleStatsPanel();
      break;
    case 'KeyF':
      toggleFollowInspected();
      break;
    case 'KeyH':
      toggleZenMode();
      break;
    case 'Digit1':
      setSimSpeed(1);
      break;
    case 'Digit2':
      setSimSpeed(2);
      break;
    case 'Digit3':
      setSimSpeed(4);
      break;
  }
}

function togglePause() {
  isPaused = !isPaused;
  const btn = document.getElementById('btn-pause');
  if (btn) btn.textContent = isPaused ? '▶️ 继续 (空格)' : '⏸️ 暂停 (空格)';
}

function setSimSpeed(spd) {
  simSpeed = spd;
  const btn = document.getElementById('btn-speed');
  if (btn) btn.textContent = `⏩ ${simSpeed}x`;
}

function cycleSimSpeed() {
  const next = simSpeed === 1 ? 2 : simSpeed === 2 ? 4 : 1;
  setSimSpeed(next);
}

function cycleBatchSize() {
  spawnBatchSize = spawnBatchSize === 1 ? 5 : spawnBatchSize === 5 ? 12 : 1;
  const btn = document.getElementById('btn-batch');
  if (btn) btn.textContent = `投放 ×${spawnBatchSize}`;
}

function togglePheromoneDisplay() {
  if (!pheromoneGrid) return;
  pheromoneGrid.toggleVisibility();
  const btn = document.getElementById('btn-pheromone');
  if (btn) btn.textContent = `🧪 信息素: ${pheromoneGrid.getDisplayLabel()}`;
}

function triggerWeatherRain() {
  if (!world) return;
  world.triggerRain(780);
  Chronicle.log('🌧️ 召唤人工降雨！大地植物加速滋长，信息素逐渐冲淡', world.baseWidth / 2, world.baseHeight / 2);
  updateStatusBar();
}

function toggleSoundFX() {
  const on = SoundFX.toggle();
  const btn = document.getElementById('btn-sound');
  if (btn) {
    btn.textContent = on ? '🔊 音效' : '🔇 静音';
    btn.classList.toggle('active', on);
  }
}

function labFeedInspected() {
  if (!inspectedEntity || inspectedEntity instanceof AntNest || !inspectedEntity.isAlive) return;
  inspectedEntity.energy = Math.min(CONFIG.INITIAL_ENERGY * 2.2, inspectedEntity.energy + 95);
  inspectedEntity.hp = Math.min(inspectedEntity.maxHp, inspectedEntity.hp + 35);
  if (particles) {
    particles.emitSpark(inspectedEntity.x, inspectedEntity.y, '#4ade80', 8, 1.8, 2.4, 22);
  }
  updateInspectorUI();
}

function labMutateInspected() {
  if (!inspectedEntity || inspectedEntity instanceof AntNest || !inspectedEntity.isAlive) return;
  const newTrait = inspectedEntity.forceMutate(particles);
  SoundFX.playMutate();
  if (newTrait && MUTATION_TRAITS[newTrait]) {
    const t = MUTATION_TRAITS[newTrait];
    Chronicle.log(`🧬 ${SPECIES[inspectedEntity.type].icon} #${inspectedEntity.id} 觉醒特性【${t.icon}${t.name}】`, inspectedEntity.x, inspectedEntity.y, inspectedEntity);
  }
  updateInspectorUI();
}

function labBreedInspected() {
  if (!inspectedEntity || inspectedEntity instanceof AntNest || !inspectedEntity.isAlive) return;
  if (inspectedEntity.type === 'ant') return;
  if (inspectedEntity.reproduce && creatures.length < CONFIG.MAX_CREATURES) {
    inspectedEntity.energy = Math.max(inspectedEntity.energy, CONFIG.REPRODUCTION_THRESHOLD * 1.4);
    const child = inspectedEntity.reproduce();
    if (child) {
      creatures.push(child);
      if (particles) particles.emitHeart(inspectedEntity.x, inspectedEntity.y);
      SoundFX.playChirp();
    }
  }
  updateInspectorUI();
}

function toggleStatsPanel() {
  const panel = document.getElementById('stats-panel');
  if (panel) panel.classList.toggle('hidden');
}

function toggleZenMode() {
  const wrapper = document.querySelector('.canvas-wrapper');
  if (wrapper) wrapper.classList.toggle('zen-hidden');
  const btn = document.getElementById('btn-zen');
  if (btn && wrapper) {
    btn.classList.toggle('active', wrapper.classList.contains('zen-hidden'));
  }
}

function toggleFollowInspected() {
  if (!inspectedEntity) {
    isFollowingInspected = false;
    return;
  }
  isFollowingInspected = !isFollowingInspected;
  updateInspectorUI();
}

function clearInspection() {
  inspectedEntity = null;
  isFollowingInspected = false;
  updateInspectorUI();
}

function resetGame() {
  isPaused = false;
  const btn = document.getElementById('btn-pause');
  if (btn) btn.textContent = '⏸️ 暂停 (空格)';
  loadPreset(currentPreset);
}

// ==================== 物种生成 ====================
function spawnCreature(x, y, type, count = 1) {
  for (let i = 0; i < count; i++) {
    const spread = count > 1 ? Math.min(75, 22 + count * 3) : 14;
    const spawnX = x + (Math.random() - 0.5) * spread;
    const spawnY = y + (Math.random() - 0.5) * spread;

    switch (type) {
      case 'ant':
        spawnAnt(spawnX, spawnY);
        break;
      case 'bird':
        creatures.push(new Bird(spawnX, spawnY));
        break;
      case 'anteater': {
        const p = findDryGround(spawnX, spawnY);
        creatures.push(new Anteater(p.x, p.y));
        break;
      }
      case 'snake': {
        const p = findDryGround(spawnX, spawnY);
        creatures.push(new Snake(p.x, p.y));
        break;
      }
      case 'hawk':
        creatures.push(new Hawk(spawnX, spawnY));
        break;
    }
  }
}

function spawnAnt(x, y) {
  let nearestNest = findNearestNest(x, y, 130);
  if (!nearestNest) {
    const p = findDryGround(x, y);
    nearestNest = new AntNest(p.x, p.y);
    antNests.push(nearestNest);
  }
  const caste = Math.random() < 0.2 ? 'soldier' : 'worker';
  const ant = new Ant(
    x, y,
    nearestNest.x, nearestNest.y,
    GeneUtils.mutate(nearestNest.colonyGene),
    caste,
    nearestNest.colonyColor,
    nearestNest.id
  );
  creatures.push(ant);
}

function findNearestNest(x, y, maxDistance = Infinity) {
  let nearest = null;
  let minDist = maxDistance;
  for (let i = 0; i < antNests.length; i++) {
    const nest = antNests[i];
    const dist = Math.hypot(nest.x - x, nest.y - y);
    if (dist < minDist) {
      minDist = dist;
      nearest = nest;
    }
  }
  return nearest;
}

// ==================== 状态栏与 UI 刷新 ====================
function updateStatusBar() {
  const counts = { ant: 0, bird: 0, anteater: 0, snake: 0, hawk: 0 };
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (c.isAlive && counts.hasOwnProperty(c.type)) {
      counts[c.type]++;
    }
  }

  document.getElementById('count-ant').textContent = counts.ant;
  document.getElementById('count-bird').textContent = counts.bird;
  document.getElementById('count-anteater').textContent = counts.anteater;
  document.getElementById('count-snake').textContent = counts.snake;
  const hawkEl = document.getElementById('count-hawk');
  if (hawkEl) hawkEl.textContent = counts.hawk;

  const plantEl = document.getElementById('count-plant');
  if (plantEl && world) plantEl.textContent = world.getPlantCount();

  document.getElementById('generation').textContent = generation;

  const envBadge = document.getElementById('env-badge');
  if (envBadge && world) {
    const light = world.getLightInfo();
    const w = world.getWeatherInfo();
    envBadge.textContent = `${light.icon} 第${world.dayCount}天 · ${light.phaseName} · ${w.icon}${w.name}`;
  }
}

function updateInspectorUI() {
  const panel = document.getElementById('inspector-panel');
  const body = document.getElementById('inspector-body');
  UIManager.updateInspector(panel, body, inspectedEntity, isFollowingInspected);
}

function updateUIAll() {
  updateStatusBar();
  updateInspectorUI();
  const chartCanvas = document.getElementById('stats-chart');
  const statsPanel = document.getElementById('stats-panel');
  if (chartCanvas && statsPanel && !statsPanel.classList.contains('hidden')) {
    UIManager.drawStatsChart(chartCanvas, statsTracker);
    UIManager.updateGeneSummary(document.getElementById('gene-summary'), statsTracker);
  }
}

// ==================== 游戏主循环 ====================
function gameLoop() {
  if (!isPaused) {
    for (let s = 0; s < simSpeed; s++) {
      stepSimulation();
    }
    if (statsTracker && simTick % 15 === 0) {
      const chartCanvas = document.getElementById('stats-chart');
      const statsPanel = document.getElementById('stats-panel');
      if (chartCanvas && statsPanel && !statsPanel.classList.contains('hidden')) {
        UIManager.drawStatsChart(chartCanvas, statsTracker);
        UIManager.updateGeneSummary(document.getElementById('gene-summary'), statsTracker);
      }
    }
    if (simTick % 6 === 0) {
      updateInspectorUI();
    }
    updateStatusBar();
  }

  // 跟随摄像机平滑锁定目标
  if (isFollowingInspected && inspectedEntity) {
    if (inspectedEntity.isAlive === false) {
      isFollowingInspected = false;
    } else {
      const targetCamX = inspectedEntity.x - logicalWidth / (2 * camera.zoom);
      const targetCamY = inspectedEntity.y - logicalHeight / (2 * camera.zoom);
      camera.x += (targetCamX - camera.x) * 0.14;
      camera.y += (targetCamY - camera.y) * 0.14;
    }
  }

  draw();
  requestAnimationFrame(gameLoop);
}

function stepSimulation() {
  simTick++;

  if (world) {
    world.update(camera, logicalWidth, logicalHeight, particles);
  }

  if (pheromoneGrid) {
    pheromoneGrid.evaporate(null, world ? world.weather : 'clear');
  }

  if (particles) {
    particles.update();
  }

  // 按类型归集并构建空间网格
  const ants = [];
  const birds = [];
  const anteaters = [];
  const snakes = [];
  const hawks = [];
  const predators = [];

  antSpatialGrid.clear();
  birdSpatialGrid.clear();
  predatorSpatialGrid.clear();
  hawkSpatialGrid.clear();

  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive) continue;
    if (c.type === 'ant') {
      ants.push(c);
      antSpatialGrid.insert(c);
    } else if (c.type === 'bird') {
      birds.push(c);
      birdSpatialGrid.insert(c);
    } else if (c.type === 'anteater') {
      anteaters.push(c);
      predators.push(c);
      predatorSpatialGrid.insert(c);
    } else if (c.type === 'snake') {
      snakes.push(c);
      predators.push(c);
      predatorSpatialGrid.insert(c);
    } else if (c.type === 'hawk') {
      hawks.push(c);
      predators.push(c);
      hawkSpatialGrid.insert(c);
    }
  }

  const antPredators = [...predators, ...birds];

  // 天气变化播报
  if (world && world.weather !== prevWeatherType) {
    prevWeatherType = world.weather;
    if (world.weather === 'rain') {
      Chronicle.log('🌧️ 自然降雨降临，植物加速生长', world.baseWidth / 2, world.baseHeight / 2, null, 'weather', 12000);
    } else if (world.weather === 'drought') {
      Chronicle.log('🔥 干旱气候来袭，食物减少、自然选择加剧', world.baseWidth / 2, world.baseHeight / 2, null, 'weather', 12000);
    }
  }

  // 更新生物
  for (let i = 0; i < creatures.length; i++) {
    const creature = creatures[i];
    if (!creature.isAlive) continue;

    if (creature.type === 'ant') {
      const nest = findNearestNest(creature.nestX, creature.nestY, 24);
      const localNeighbors = antSpatialGrid.queryRadius(creature.x, creature.y, creature.getEffectivePerception() * 0.8);
      creature.update(world, pheromoneGrid, antPredators, localNeighbors, nest, particles);
    } else if (creature.type === 'bird') {
      const localFlock = birdSpatialGrid.queryRadius(creature.x, creature.y, creature.perceptionRadius);
      const localAnts = antSpatialGrid.queryRadius(creature.x, creature.y, creature.perceptionRadius);
      creature.update(world, localFlock, localAnts, predators, particles, birds);
    } else if (creature.type === 'anteater') {
      const localAnts = antSpatialGrid.queryRadius(creature.x, creature.y, creature.getEffectivePerception());
      creature.update(world, localAnts, pheromoneGrid, antNests, anteaters, particles);
    } else if (creature.type === 'snake') {
      const localBirds = birdSpatialGrid.queryRadius(creature.x, creature.y, creature.getEffectivePerception() * 3.8);
      creature.update(world, localBirds, snakes, particles);
    } else if (creature.type === 'hawk') {
      const localSnakes = predatorSpatialGrid.queryRadius(creature.x, creature.y, creature.getEffectivePerception());
      const localBirds = birdSpatialGrid.queryRadius(creature.x, creature.y, creature.getEffectivePerception());
      creature.update(world, localSnakes, localBirds, hawks, particles);
    }
  }

  // 世界边界平滑折返
  if (world) {
    const bounds = world.viewBounds;
    const padding = 14;
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.isAlive) continue;
      if (c.x < bounds.minX + padding) {
        c.x = bounds.minX + padding;
        c.vx = Math.abs(c.vx);
      } else if (c.x > bounds.maxX - padding) {
        c.x = bounds.maxX - padding;
        c.vx = -Math.abs(c.vx);
      }
      if (c.y < bounds.minY + padding) {
        c.y = bounds.minY + padding;
        c.vy = Math.abs(c.vy);
      } else if (c.y > bounds.maxY - padding) {
        c.y = bounds.maxY - padding;
        c.vy = -Math.abs(c.vy);
      }
    }
  }

  // 更新蚁巢（孵化新蚁 + 繁盛分巢）
  const newNests = [];
  for (let i = 0; i < antNests.length; i++) {
    const nest = antNests[i];
    const res = nest.update(ants, pheromoneGrid, world, antNests, particles);
    if (res && res.spawnedAnt && ants.length < CONFIG.MAX_ANTS_GLOBAL && creatures.length < CONFIG.MAX_CREATURES) {
      creatures.push(res.spawnedAnt);
      ants.push(res.spawnedAnt);
    }
    if (res && res.newNest) {
      newNests.push(res.newNest);
      Chronicle.log(`🏰 蚁巢 #${nest.id} 繁盛分巢！新蚁巢 #${res.newNest.id} 诞生`, res.newNest.x, res.newNest.y, res.newNest, `swarm-${nest.id}`, 8000);
      // 派出 4 只随从蚁护送新蚁后
      for (let k = 0; k < 4; k++) {
        const a = (Math.PI * 2 * k) / 4;
        creatures.push(new Ant(
          res.newNest.x + Math.cos(a) * 18,
          res.newNest.y + Math.sin(a) * 18,
          res.newNest.x,
          res.newNest.y,
          GeneUtils.mutate(res.newNest.colonyGene),
          k === 0 ? 'soldier' : 'worker',
          res.newNest.colonyColor,
          res.newNest.id
        ));
      }
    }
  }
  if (newNests.length > 0) {
    antNests.push(...newNests);
  }

  // 处理繁殖（支持有性伴侣配对后与孤立孤雌兜底）
  handleReproduction(birds, anteaters, snakes, hawks);

  // 死亡检测与尸体养分循环
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (c.isAlive && DeathUtils.shouldDie(c)) {
      DeathUtils.handleDeath(c, world, particles);
    } else if (!c.isAlive && !c._deathHandled) {
      DeathUtils.handleDeath(c, world, particles);
    }
  }

  creatures = creatures.filter(c => c.isAlive && !isNaN(c.x) && !isNaN(c.y));
  updateGeneration();

  if (generation > highestLoggedGen && generation >= 3) {
    highestLoggedGen = generation;
    const pioneer = creatures.find(c => c.generation === generation);
    if (pioneer) {
      Chronicle.log(`✨ 进化突破！第 ${generation} 代 ${SPECIES[pioneer.type].icon}${SPECIES[pioneer.type].name} 诞生`, pioneer.x, pioneer.y, pioneer);
    }
  }

  if (statsTracker) {
    statsTracker.record(simTick, creatures, world ? world.getPlantCount() : 0, generation);
  }
}

function handleReproduction(birds, anteaters, snakes, hawks) {
  if (creatures.length >= CONFIG.MAX_CREATURES) return;

  const newCreatures = [];
  const counts = {
    bird: birds.length,
    anteater: anteaters.length,
    snake: snakes.length,
    hawk: hawks.length
  };

  for (let i = 0; i < creatures.length; i++) {
    const creature = creatures[i];
    if (!creature.isAlive || creature.type === 'ant') continue;

    if (creature.pregnancyTimer === 0 && creature._wasPregnant && creature.reproduce) {
      if (creature.type === 'bird' && counts.bird >= CONFIG.MAX_BIRDS_GLOBAL) {
        creature._wasPregnant = false;
        continue;
      }
      const child = creature.reproduce();
      if (child) {
        newCreatures.push(child);
        if (particles) {
          particles.emitHeart(creature.x, creature.y);
        }
      }
      creature._wasPregnant = false;
    }

    // 孤立个体且能量充沛时允许无性繁殖保底（如玩家只放了1-2只）
    if (creature.canReproduce && creature.canReproduce() && !creature._wasPregnant) {
      const pop = counts[creature.type] || 0;
      const soloReady = pop <= 2 && creature.energy > CONFIG.REPRODUCTION_THRESHOLD * 1.35;
      const superReady = creature.energy > CONFIG.REPRODUCTION_THRESHOLD * 1.95;
      if ((soloReady || superReady) && creature.startPregnancy(null)) {
        creature._wasPregnant = true;
      }
    }

    if (creature.pregnancyTimer > 0) {
      creature._wasPregnant = true;
    }
  }

  creatures.push(...newCreatures);
}

function updateGeneration() {
  let maxGen = 0;
  for (let i = 0; i < creatures.length; i++) {
    if (creatures[i].generation > maxGen) {
      maxGen = creatures[i].generation;
    }
  }
  generation = maxGen;
}

// ==================== 绘制渲染 ====================
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = '#0f1822';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  const viewport = {
    minX: camera.x - 80,
    minY: camera.y - 80,
    maxX: camera.x + logicalWidth / camera.zoom + 80,
    maxY: camera.y + logicalHeight / camera.zoom + 80
  };

  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  if (world) {
    world.drawTerrainGround(ctx, viewport);
  }

  if (pheromoneGrid) {
    pheromoneGrid.draw(ctx, viewport);
  }

  if (world) {
    world.draw(ctx, viewport);
  }

  for (let i = 0; i < antNests.length; i++) {
    const nest = antNests[i];
    if (nest.x + 60 < viewport.minX || nest.x - 60 > viewport.maxX ||
        nest.y + 60 < viewport.minY || nest.y - 60 > viewport.maxY) continue;
    nest.draw(ctx);
  }

  // 分层绘制：地表生物（蚂蚁、蛇、食蚁兽） -> 空中阴影（鸟、鹰） -> 树冠 -> 飞鸟/雄鹰 -> 传奇皇冠 -> 粒子
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive || c.type === 'bird' || c.type === 'hawk') continue;
    if (c.x + 60 < viewport.minX || c.x - 60 > viewport.maxX ||
        c.y + 60 < viewport.minY || c.y - 60 > viewport.maxY) continue;
    c.draw(ctx);
    if (c.isChampion && c.isChampion()) drawChampionCrown(c);
  }

  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive || (c.type !== 'bird' && c.type !== 'hawk')) continue;
    if (c.x + 55 < viewport.minX || c.x - 55 > viewport.maxX ||
        c.y + 55 < viewport.minY || c.y - 55 > viewport.maxY) continue;
    if (c.drawShadow) c.drawShadow(ctx);
  }

  if (world) {
    world.drawCanopies(ctx, viewport);
  }

  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i];
    if (!c.isAlive || (c.type !== 'bird' && c.type !== 'hawk')) continue;
    if (c.x + 55 < viewport.minX || c.x - 55 > viewport.maxX ||
        c.y + 55 < viewport.minY || c.y - 55 > viewport.maxY) continue;
    c.draw(ctx);
    if (c.isChampion && c.isChampion()) drawChampionCrown(c);
  }

  if (particles) {
    particles.draw(ctx, viewport);
  }

  // 绘制被观察生物的选中准星与感知圈
  if (inspectedEntity && (inspectedEntity.isAlive !== false)) {
    drawInspectReticle(inspectedEntity);
  }

  ctx.restore();

  // 昼夜与天气大气效果
  if (world) {
    world.drawAtmosphere(ctx, logicalWidth, logicalHeight);
  }

  // 空世界提示
  if (creatures.length === 0 && antNests.length === 0 && !dragState.isDragging) {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('点击或拖拽放置物种 · 滚轮缩放 · 右键拖拽移动视角', logicalWidth / 2, logicalHeight / 2);
  }

  if (dragState.isDragging && dragState.movedDist > 12) {
    drawDragPreview();
  }

  // 小地图刷新
  const minimap = document.getElementById('minimap-canvas');
  if (minimap) {
    UIManager.drawMinimap(minimap, world, creatures, antNests, camera, logicalWidth, logicalHeight, inspectedEntity);
  }
}

function drawChampionCrown(c) {
  ctx.save();
  const r = (c.size || 8) + 4;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('👑', c.x, c.y - r - 2);
  ctx.restore();
}

function drawInspectReticle(entity) {
  ctx.save();
  const r = (entity.size || 16) + 8;
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.6 / camera.zoom;
  ctx.setLineDash([4 / camera.zoom, 3 / camera.zoom]);
  ctx.beginPath();
  ctx.arc(entity.x, entity.y, r, 0, Math.PI * 2);
  ctx.stroke();

  const perc = entity.getEffectivePerception
    ? entity.getEffectivePerception()
    : (entity.gene && entity.gene.perception);
  if (perc) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = 1 / camera.zoom;
    ctx.beginPath();
    ctx.arc(entity.x, entity.y, perc, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDragPreview() {
  ctx.save();
  ctx.strokeStyle = '#e94560';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(dragState.startX, dragState.startY);
  ctx.lineTo(dragState.currentX, dragState.currentY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(233, 69, 96, 0.16)';
  ctx.strokeStyle = '#e94560';
  ctx.beginPath();
  ctx.arc(dragState.currentX, dragState.currentY, 22 + dragState.count * 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 3;
  const label = selectedTool === 'food'
    ? `🌱 ×${dragState.count * 2}`
    : selectedTool === 'meteor'
      ? '☄️ 陨石轰击'
      : selectedTool === 'mutagen'
        ? '🧬 基因变异波'
        : `×${dragState.count}`;
  ctx.strokeText(label, dragState.currentX + 20, dragState.currentY - 18);
  ctx.fillText(label, dragState.currentX + 20, dragState.currentY - 18);
  ctx.restore();
}

function drawGrid(viewport) {
  ctx.strokeStyle = 'rgba(30, 41, 69, 0.45)';
  ctx.lineWidth = 1 / camera.zoom;
  const gridSize = 60;

  const startX = Math.floor(viewport.minX / gridSize) * gridSize;
  const startY = Math.floor(viewport.minY / gridSize) * gridSize;

  ctx.beginPath();
  for (let x = startX; x <= viewport.maxX; x += gridSize) {
    ctx.moveTo(x, viewport.minY);
    ctx.lineTo(x, viewport.maxY);
  }
  for (let y = startY; y <= viewport.maxY; y += gridSize) {
    ctx.moveTo(viewport.minX, y);
    ctx.lineTo(viewport.maxX, y);
  }
  ctx.stroke();
}

window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('DOMContentLoaded', init);
