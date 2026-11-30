// ==================== UI 面板、实时曲线图、小地图与观察器 ====================

const UIManager = {
  drawStatsChart(chartCanvas, statsTracker) {
    if (!chartCanvas || !statsTracker) return;
    const ctx = chartCanvas.getContext('2d');
    if (!ctx) return;

    const w = chartCanvas.width;
    const h = chartCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // 背景网格
    ctx.fillStyle = 'rgba(10, 14, 30, 0.72)';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const samples = statsTracker.samples;
    if (samples.length < 2) {
      ctx.fillStyle = '#64748b';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('正在采集生态数据...', w / 2, h / 2 + 4);
      return;
    }

    let maxPop = 10;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      maxPop = Math.max(maxPop, s.ant, s.bird, s.anteater * 5, s.snake * 5, Math.round(s.plant * 0.5));
    }

    const padX = 6;
    const padY = 8;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    const drawSeries = (getter, color, lineWidth = 1.6, dashed = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      if (dashed) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const x = padX + (i / (samples.length - 1)) * plotW;
        const val = getter(samples[i]);
        const y = padY + plotH - Math.min(1, val / maxPop) * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    drawSeries(s => s.plant * 0.5, 'rgba(78, 205, 196, 0.45)', 1.2, true);
    drawSeries(s => s.ant, '#D97724', 1.8);
    drawSeries(s => s.bird, '#4B7BEC', 1.8);
    drawSeries(s => s.anteater * 5, '#94a3b8', 1.5);
    drawSeries(s => s.snake * 5, '#22c55e', 1.5);
  },

  updateGeneSummary(containerEl, statsTracker) {
    if (!containerEl || !statsTracker || !statsTracker.latestSummary) return;
    const avgGenes = statsTracker.latestSummary.avgGenes;
    const s = statsTracker.latestSummary;

    const rows = [
      { key: 'ant', label: '🐜 蚂蚁', count: s.ant },
      { key: 'bird', label: '🐦 鸟', count: s.bird },
      { key: 'anteater', label: '🦡 食蚁兽', count: s.anteater },
      { key: 'snake', label: '🐍 蛇', count: s.snake }
    ];

    let html = '';
    for (const r of rows) {
      const g = avgGenes[r.key];
      const base = SPECIES[r.key].baseGene;
      const spdPct = Math.round(((g.speed - base.speed) / base.speed) * 100);
      const percPct = Math.round(((g.perception - base.perception) / base.perception) * 100);
      const fmtDelta = v => (v > 0 ? `+${v}%` : `${v}%`);
      const deltaColor = v => (v > 3 ? '#4ade80' : v < -3 ? '#f87171' : '#94a3b8');

      html += `<div class="gene-row">
        <span class="gene-species">${r.label}</span>
        <span class="gene-vals">速 <b style="color:${deltaColor(spdPct)}">${g.speed.toFixed(1)}(${fmtDelta(spdPct)})</b> · 感 <b style="color:${deltaColor(percPct)}">${Math.round(g.perception)}(${fmtDelta(percPct)})</b></span>
      </div>`;
    }
    containerEl.innerHTML = html;
  },

  updateInspector(panelEl, bodyEl, inspected, isFollowing) {
    if (!panelEl || !bodyEl) return;
    if (!inspected) {
      panelEl.classList.add('hidden');
      return;
    }
    panelEl.classList.remove('hidden');

    // AntNest 信息
    if (inspected instanceof AntNest) {
      const info = inspected.getInfo();
      bodyEl.innerHTML = `
        <div class="insp-header">
          <span class="insp-title">${info.icon} ${info.type}</span>
          <span class="insp-badge">第 ${info.generation} 代</span>
        </div>
        <div class="insp-grid">
          <div>库存食物: <b>${info.foodStored}</b></div>
          <div>累计搬运: <b>${info.foodDeliveredTotal}</b></div>
          <div>蚁群总数: <b>${info.totalAnts}</b></div>
          <div>巢内休息: <b>${info.insideAnts}</b></div>
        </div>
        <div class="insp-section">蚁群进化基因池</div>
        <div class="insp-genes">
          <div>速度: <span>${info.gene.speed}</span></div>
          <div>感知: <span>${info.gene.perception}</span></div>
          <div>体型: <span>${info.gene.size}</span></div>
        </div>
      `;
      return;
    }

    // 生物信息
    const info = inspected.getInfo();
    const deadTag = !inspected.isAlive ? ' <span class="insp-dead">(已死亡)</span>' : '';
    const casteTag = inspected.type === 'ant'
      ? (inspected.caste === 'soldier' ? '兵蚁 · ' : '工蚁 · ')
      : '';

    const energyPct = Math.max(0, Math.min(100, (inspected.energy / (CONFIG.INITIAL_ENERGY * 1.6)) * 100));
    const hpPct = Math.max(0, Math.min(100, (info.hp / Math.max(1, info.maxHp)) * 100));
    const agePct = Math.max(0, Math.min(100, (info.age / Math.max(1, info.maxAge)) * 100));

    const base = SPECIES[inspected.type].baseGene;
    const deltaText = (val, b) => {
      const pct = Math.round(((val - b) / b) * 100);
      if (pct === 0) return '基准';
      return pct > 0 ? `+${pct}%` : `${pct}%`;
    };

    bodyEl.innerHTML = `
      <div class="insp-header">
        <span class="insp-title">${info.icon} ${info.type} #${info.id}${deadTag}</span>
        <span class="insp-badge">${casteTag}${info.stage} · G${info.generation}</span>
      </div>
      <div class="insp-state">当前状态: <b>${info.state}</b></div>
      <div class="insp-bars">
        <div class="bar-row">
          <span>能量 ${info.energy}</span>
          <div class="bar-track"><div class="bar-fill energy" style="width:${energyPct.toFixed(1)}%"></div></div>
        </div>
        <div class="bar-row">
          <span>生命 ${info.hp}/${info.maxHp}</span>
          <div class="bar-track"><div class="bar-fill hp" style="width:${hpPct.toFixed(1)}%"></div></div>
        </div>
        <div class="bar-row">
          <span>年龄 ${Math.round(agePct)}%</span>
          <div class="bar-track"><div class="bar-fill age" style="width:${agePct.toFixed(1)}%"></div></div>
        </div>
      </div>
      <div class="insp-section">遗传基因</div>
      <div class="insp-genes">
        <div>速度: <span>${info.gene.speed}</span> <em>(${deltaText(inspected.gene.speed, base.speed)})</em></div>
        <div>感知: <span>${info.gene.perception}</span> <em>(${deltaText(inspected.gene.perception, base.perception)})</em></div>
        <div>体型: <span>${info.gene.size}</span> <em>(${deltaText(inspected.gene.size, base.size)})</em></div>
      </div>
      <div class="insp-grid">
        <div>进食: <b>${info.foodEaten}</b></div>
        <div>捕杀: <b>${info.kills}</b></div>
        <div>后代: <b>${info.offspringCount}</b></div>
      </div>
    `;

    const followBtn = document.getElementById('btn-follow-inspected');
    if (followBtn) {
      followBtn.classList.toggle('active', isFollowing);
      followBtn.textContent = isFollowing ? '🎯 取消跟随 (F)' : '🎯 跟随视角 (F)';
    }
  },

  drawMinimap(minimapCanvas, world, creatures, antNests, camera, logicalW, logicalH, inspected) {
    if (!minimapCanvas || !world) return;
    const ctx = minimapCanvas.getContext('2d');
    if (!ctx) return;

    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(11, 16, 33, 0.9)';
    ctx.fillRect(0, 0, w, h);

    const bounds = world.viewBounds;
    const bw = Math.max(1, bounds.maxX - bounds.minX);
    const bh = Math.max(1, bounds.maxY - bounds.minY);
    const toMX = x => ((x - bounds.minX) / bw) * w;
    const toMY = y => ((y - bounds.minY) / bh) * h;

    // 水塘
    ctx.fillStyle = 'rgba(30, 96, 145, 0.75)';
    for (let i = 0; i < world.ponds.length; i++) {
      const p = world.ponds[i];
      ctx.beginPath();
      ctx.ellipse(toMX(p.x), toMY(p.y), Math.max(3, (p.rx / bw) * w), Math.max(2, (p.ry / bh) * h), p.rotation, 0, Math.PI * 2);
      ctx.fill();
    }

    // 树木
    ctx.fillStyle = 'rgba(46, 125, 68, 0.65)';
    for (let i = 0; i < world.trees.length; i++) {
      const t = world.trees[i];
      ctx.beginPath();
      ctx.arc(toMX(t.x), toMY(t.y), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 岩石
    ctx.fillStyle = 'rgba(100, 116, 139, 0.8)';
    for (let i = 0; i < world.rocks.length; i++) {
      const r = world.rocks[i];
      ctx.fillRect(toMX(r.x) - 1.5, toMY(r.y) - 1.5, 3, 3);
    }

    // 植物（微点）
    ctx.fillStyle = 'rgba(78, 205, 196, 0.45)';
    for (let i = 0; i < world.plants.length; i++) {
      const p = world.plants[i];
      ctx.fillRect(toMX(p.x), toMY(p.y), 1.3, 1.3);
    }

    // 蚁巢
    for (let i = 0; i < antNests.length; i++) {
      const n = antNests[i];
      ctx.fillStyle = n.colonyColor || '#f59e0b';
      ctx.fillRect(toMX(n.x) - 2.5, toMY(n.y) - 2.5, 5, 5);
    }

    // 生物点
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.isAlive) continue;
      ctx.fillStyle = c.type === 'ant' ? '#fb923c'
        : c.type === 'bird' ? '#60a5fa'
        : c.type === 'anteater' ? '#e2e8f0'
        : '#4ade80';
      const sz = (c.type === 'anteater' || c.type === 'snake') ? 2.5 : 1.5;
      ctx.fillRect(toMX(c.x) - sz * 0.5, toMY(c.y) - sz * 0.5, sz, sz);
    }

    // 被观察目标高亮
    if (inspected && (inspected.isAlive !== false)) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toMX(inspected.x), toMY(inspected.y), 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 摄像机视野框
    const vx = toMX(camera.x);
    const vy = toMY(camera.y);
    const vw = ((logicalW / camera.zoom) / bw) * w;
    const vh = ((logicalH / camera.zoom) / bh) * h;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(vx, vy, vw, vh);
  }
};
