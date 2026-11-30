// ==================== 多通道信息素网格类 ====================
// 支持 food（食物路径）、home（归巢线索）、alarm（危险警报）三通道信息素

class PheromoneGrid {
  constructor(width, height, cellSize = 12) {
    this.width = width;
    this.height = height;
    this.cellSize = cellSize;

    this.channels = {
      food: new Map(),
      home: new Map(),
      alarm: new Map()
    };
    // 兼容旧代码引用
    this.grid = this.channels.food;

    this.evaporationRates = {
      food: CONFIG.PHEROMONE_EVAPORATION,
      home: 0.992,
      alarm: 0.955
    };
    this.evaporationRate = CONFIG.PHEROMONE_EVAPORATION;

    this.maxStrengths = {
      food: 255,
      home: 150,
      alarm: 200
    };
    this.maxStrength = 255;

    // 'all' | 'food_alarm' | 'off'
    this.displayMode = 'all';
    this.visible = true;
    this._sprites = null;
  }

  _ensureSprites() {
    if (this._sprites) return this._sprites;
    if (typeof document === 'undefined' || !document.createElement) return null;

    const makeGlow = (r, g, b) => {
      const c = document.createElement('canvas');
      c.width = 36;
      c.height = 36;
      const gctx = c.getContext('2d');
      if (!gctx) return null;
      const grad = gctx.createRadialGradient(18, 18, 1, 18, 18, 18);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.4)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 36, 36);
      return c;
    };

    this._sprites = {
      food: makeGlow(16, 245, 165),
      home: makeGlow(56, 189, 248),
      alarm: makeGlow(255, 82, 82)
    };
    return this._sprites;
  }

  initGrid() {
    this.channels.food.clear();
    this.channels.home.clear();
    this.channels.alarm.clear();
  }

  worldToGrid(x, y) {
    return {
      col: Math.floor(x / this.cellSize),
      row: Math.floor(y / this.cellSize)
    };
  }

  isInBounds(x, y) {
    return !isNaN(x) && !isNaN(y);
  }

  deposit(x, y, amount = CONFIG.PHEROMONE_DEPOSIT, channel = 'food') {
    const map = this.channels[channel];
    if (!map || !this.isInBounds(x, y)) return;
    const { col, row } = this.worldToGrid(x, y);
    const key = `${row},${col}`;
    const maxVal = this.maxStrengths[channel] || 255;
    const current = map.get(key) || 0;
    map.set(key, Math.min(maxVal, current + amount));
  }

  evaporate(customRate = null, weather = 'clear') {
    const weatherFactor = weather === 'rain' ? 0.993 : 1.0;

    for (const channel of ['food', 'home', 'alarm']) {
      const map = this.channels[channel];
      const baseRate = (customRate && channel === 'food')
        ? customRate
        : this.evaporationRates[channel];
      const rate = baseRate * weatherFactor;

      for (const [key, strength] of map.entries()) {
        const next = strength * rate;
        if (next < 0.25) {
          map.delete(key);
        } else {
          map.set(key, next);
        }
      }
    }
  }

  getStrength(x, y, channel = 'food') {
    const map = this.channels[channel];
    if (!map) return 0;
    const { col, row } = this.worldToGrid(x, y);
    return map.get(`${row},${col}`) || 0;
  }

  getSurroundingStrength(x, y, radius = 1, channel = 'food') {
    const map = this.channels[channel];
    if (!map) return [];
    const { col, row } = this.worldToGrid(x, y);
    const surrounding = [];

    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        if (dr === 0 && dc === 0) continue;
        const newRow = row + dr;
        const newCol = col + dc;
        const strength = map.get(`${newRow},${newCol}`) || 0;
        surrounding.push({
          row: newRow,
          col: newCol,
          strength,
          worldX: (newCol + 0.5) * this.cellSize,
          worldY: (newRow + 0.5) * this.cellSize
        });
      }
    }
    return surrounding;
  }

  getStrongestDirection(x, y, radius = 1, channel = 'food') {
    const surrounding = this.getSurroundingStrength(x, y, radius, channel);
    if (surrounding.length === 0) return null;

    let strongest = surrounding[0];
    for (let i = 1; i < surrounding.length; i++) {
      if (surrounding[i].strength > strongest.strength) {
        strongest = surrounding[i];
      }
    }
    if (strongest.strength <= 0.3) return null;
    return {
      x: strongest.worldX,
      y: strongest.worldY,
      strength: strongest.strength
    };
  }

  /**
   * ACO 轮盘赌概率选择方向
   */
  selectDirectionProbabilistic(x, y, vx, vy, radius = 2, alpha = 2, channel = 'food') {
    const surrounding = this.getSurroundingStrength(x, y, radius, channel);
    const candidates = surrounding.filter(cell => cell.strength > 0.6);
    if (candidates.length === 0) return null;

    const speed = Math.sqrt(vx * vx + vy * vy);
    const headingX = speed > 0.01 ? vx / speed : 0;
    const headingY = speed > 0.01 ? vy / speed : 0;

    let totalWeight = 0;
    const weighted = [];

    for (let i = 0; i < candidates.length; i++) {
      const cell = candidates[i];
      const dx = cell.worldX - x;
      const dy = cell.worldY - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 0.01) continue;

      const dot = headingX * (dx / dist) + headingY * (dy / dist);
      const headingBias = Math.max(0.12, (dot + 1) / 2);
      const weight = Math.pow(cell.strength, alpha) * headingBias;
      totalWeight += weight;
      weighted.push({ cell, weight });
    }

    if (totalWeight <= 0 || weighted.length === 0) return null;

    let r = Math.random() * totalWeight;
    for (let i = 0; i < weighted.length; i++) {
      r -= weighted[i].weight;
      if (r <= 0) {
        const c = weighted[i].cell;
        return { x: c.worldX, y: c.worldY, strength: c.strength };
      }
    }

    const last = weighted[weighted.length - 1].cell;
    return { x: last.worldX, y: last.worldY, strength: last.strength };
  }

  /**
   * 捕食者嗅探附近强信息素轨迹（用于食蚁兽循迹追踪蚂蚁）
   */
  sniffTrail(x, y, radius = 3) {
    const bestFood = this.getStrongestDirection(x, y, radius, 'food');
    if (bestFood && bestFood.strength > 8) return bestFood;
    const bestHome = this.getStrongestDirection(x, y, radius, 'home');
    if (bestHome && bestHome.strength > 10) return bestHome;
    return null;
  }

  drawChannel(ctx, channel, rgbaPrefix, maxDisplayAlpha, minThreshold, viewport) {
    const map = this.channels[channel];
    if (!map || map.size === 0) return;

    const maxVal = this.maxStrengths[channel] || 255;
    const size = this.cellSize;
    const sprites = this._ensureSprites();
    const sprite = sprites ? sprites[channel] : null;
    const drawSize = size * 2.4;
    const offset = (drawSize - size) * 0.5;

    ctx.save();
    if (sprite && (channel === 'food' || channel === 'alarm')) {
      ctx.globalCompositeOperation = 'lighter';
    }

    for (const [key, strength] of map.entries()) {
      if (strength <= minThreshold) continue;
      const comma = key.indexOf(',');
      const row = parseInt(key.slice(0, comma), 10);
      const col = parseInt(key.slice(comma + 1), 10);
      const wx = col * size;
      const wy = row * size;

      if (viewport && (wx + drawSize < viewport.minX || wx - drawSize > viewport.maxX ||
          wy + drawSize < viewport.minY || wy - drawSize > viewport.maxY)) {
        continue;
      }

      const alpha = Math.min(maxDisplayAlpha, (strength / maxVal) * maxDisplayAlpha * 1.4);
      if (sprite && ctx.drawImage) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, wx - offset, wy - offset, drawSize, drawSize);
      } else {
        ctx.fillStyle = `${rgbaPrefix}${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(wx + size * 0.5, wy + size * 0.5, size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  draw(ctx, viewport = null) {
    if (!this.visible || this.displayMode === 'off') return;

    if (this.displayMode === 'all') {
      this.drawChannel(ctx, 'home', 'rgba(56, 189, 248, ', 0.22, 2.0, viewport);
    }
    this.drawChannel(ctx, 'food', 'rgba(16, 245, 165, ', 0.58, 0.8, viewport);
    this.drawChannel(ctx, 'alarm', 'rgba(255, 77, 79, ', 0.62, 1.5, viewport);
  }

  toggleVisibility() {
    if (this.displayMode === 'all') {
      this.displayMode = 'food_alarm';
      this.visible = true;
    } else if (this.displayMode === 'food_alarm') {
      this.displayMode = 'off';
      this.visible = false;
    } else {
      this.displayMode = 'all';
      this.visible = true;
    }
    return this.displayMode;
  }

  getDisplayLabel() {
    if (this.displayMode === 'all') return '全部';
    if (this.displayMode === 'food_alarm') return '食物/警报';
    return '隐藏';
  }

  getStats() {
    let totalStrength = 0;
    for (const strength of this.channels.food.values()) {
      totalStrength += strength;
    }
    return {
      totalStrength,
      activeCells: this.channels.food.size + this.channels.home.size + this.channels.alarm.size,
      foodCells: this.channels.food.size,
      alarmCells: this.channels.alarm.size
    };
  }
}
