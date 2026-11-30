// ==================== 植物与生态地形系统 ====================

class Plant {
  /**
   * @param {number} x
   * @param {number} y
   * @param {'herb'|'berry'|'flower'} plantType
   * @param {boolean} mature
   */
  constructor(x, y, plantType = 'herb', mature = true) {
    this.x = x;
    this.y = y;
    this.plantType = plantType;
    this.swaySeed = Math.random() * Math.PI * 2;

    if (plantType === 'berry') {
      this.maxServings = 4;
      this.baseSize = 5.5;
      this.color = '#ff6b81';
      this.leafColor = '#26a69a';
      this.energyPerServing = CONFIG.FOOD_ENERGY * 0.65;
    } else if (plantType === 'flower') {
      this.maxServings = 3;
      this.baseSize = 4.8;
      this.color = '#ffd166';
      this.leafColor = '#38d399';
      this.energyPerServing = CONFIG.FOOD_ENERGY * 0.6;
    } else {
      this.maxServings = 2;
      this.baseSize = 4.2;
      this.color = '#4ecdc4';
      this.leafColor = '#2bbbad';
      this.energyPerServing = CONFIG.FOOD_ENERGY * 0.55;
    }

    this.servings = this.maxServings;
    this.growth = mature ? 1.0 : 0.35;
    this.energy = this.energyPerServing * this.servings;
    this.size = this.baseSize;
    this.isAlive = true;
  }

  isEdible() {
    return this.isAlive && this.servings > 0 && this.growth >= 0.45;
  }

  updateGrowth(growthRate = 0.0025) {
    if (this.growth < 1.0) {
      this.growth = Math.min(1.0, this.growth + growthRate);
    }
    const servingRatio = 0.5 + 0.5 * (this.servings / this.maxServings);
    this.size = this.baseSize * this.growth * servingRatio;
  }

  takeBite() {
    if (!this.isAlive || this.servings <= 0) {
      return { energy: 0, depleted: true };
    }
    const yieldScale = 0.6 + 0.4 * this.growth;
    const gained = this.energyPerServing * yieldScale;
    this.servings--;
    this.energy = Math.max(0, this.servings * this.energyPerServing);
    if (this.servings <= 0) {
      this.isAlive = false;
      return { energy: gained, depleted: true };
    }
    const servingRatio = 0.5 + 0.5 * (this.servings / this.maxServings);
    this.size = this.baseSize * this.growth * servingRatio;
    return { energy: gained, depleted: false };
  }

  draw(ctx, tick = 0) {
    if (!this.isAlive) return;
    const sway = Math.sin(tick * 0.03 + this.swaySeed) * 1.1;
    const r = Math.max(2.2, this.size);

    ctx.save();
    ctx.translate(this.x, this.y);

    // 柔和荧光底晕
    ctx.beginPath();
    ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
    ctx.fillStyle = this.plantType === 'berry'
      ? 'rgba(255, 107, 129, 0.14)'
      : this.plantType === 'flower'
        ? 'rgba(255, 209, 102, 0.14)'
        : 'rgba(78, 205, 196, 0.16)';
    ctx.fill();

    if (this.plantType === 'berry') {
      // 绿叶底座
      ctx.fillStyle = this.leafColor;
      ctx.beginPath();
      ctx.ellipse(-r * 0.4, r * 0.2, r * 0.65, r * 0.35, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.4, r * 0.2, r * 0.65, r * 0.35, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // 浆果数量随剩余份数变化
      const berryOffsets = [
        { x: -r * 0.35 + sway * 0.2, y: -r * 0.1 },
        { x: r * 0.35 + sway * 0.2, y: -r * 0.05 },
        { x: sway * 0.3, y: -r * 0.45 },
        { x: sway * 0.15, y: r * 0.2 }
      ];
      ctx.fillStyle = this.color;
      for (let i = 0; i < this.servings && i < berryOffsets.length; i++) {
        ctx.beginPath();
        ctx.arc(berryOffsets[i].x, berryOffsets[i].y, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.plantType === 'flower') {
      // 花瓣 + 花蕊
      ctx.fillStyle = this.leafColor;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.35, r * 0.7, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      const petals = Math.max(3, this.servings + 2);
      ctx.fillStyle = this.color;
      for (let i = 0; i < petals; i++) {
        const a = (Math.PI * 2 * i) / petals + sway * 0.04;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55 - 1, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, -1, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 草本三叶芽
      ctx.fillStyle = this.color;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * r * 0.42 + sway * 0.25, -Math.abs(i) * 0.4, r * 0.42, r * 0.65, i * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

/**
 * 地形元素：水域、树木、灌木草丛、岩石、腐殖营养点
 */
class WaterPond {
  constructor(x, y, rx, ry, rotation = 0) {
    this.x = x;
    this.y = y;
    this.rx = rx;
    this.ry = ry;
    this.rotation = rotation;
    this.radius = Math.max(rx, ry);
    this.ripples = [];
    // 预设有机轮廓控制点
    this.points = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const wobble = 0.85 + Math.sin(i * 2.3 + x * 0.01) * 0.14;
      this.points.push({
        x: Math.cos(a) * rx * wobble,
        y: Math.sin(a) * ry * wobble
      });
    }
  }

  contains(px, py, margin = 0) {
    const dx = px - this.x;
    const dy = py - this.y;
    const cos = Math.cos(-this.rotation);
    const sin = Math.sin(-this.rotation);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const rx = Math.max(10, this.rx + margin);
    const ry = Math.max(10, this.ry + margin);
    return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
  }

  draw(ctx, tick, rainIntensity = 0) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    const traceBlob = (scale) => {
      ctx.beginPath();
      const pts = this.points;
      const len = pts.length;
      const firstMidX = ((pts[len - 1].x + pts[0].x) * 0.5) * scale;
      const firstMidY = ((pts[len - 1].y + pts[0].y) * 0.5) * scale;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < len; i++) {
        const curr = pts[i];
        const next = pts[(i + 1) % len];
        const midX = ((curr.x + next.x) * 0.5) * scale;
        const midY = ((curr.y + next.y) * 0.5) * scale;
        ctx.quadraticCurveTo(curr.x * scale, curr.y * scale, midX, midY);
      }
      ctx.closePath();
    };

    // 湿润肥沃岸边
    traceBlob(1.16);
    ctx.fillStyle = 'rgba(29, 78, 86, 0.28)';
    ctx.fill();

    // 浅水层
    traceBlob(1.0);
    ctx.fillStyle = 'rgba(24, 78, 119, 0.72)';
    ctx.fill();

    // 深水核
    traceBlob(0.72);
    ctx.fillStyle = 'rgba(15, 48, 82, 0.75)';
    ctx.fill();

    // 水面微光波纹
    const shimmer = 0.08 + Math.sin(tick * 0.04 + this.x) * 0.04;
    ctx.strokeStyle = `rgba(125, 211, 252, ${shimmer + rainIntensity * 0.08})`;
    ctx.lineWidth = 1.4;
    traceBlob(0.84 + Math.sin(tick * 0.025) * 0.02);
    ctx.stroke();

    ctx.restore();
  }
}

class Tree {
  constructor(x, y, canopyRadius = 38) {
    this.x = x;
    this.y = y;
    this.canopyRadius = canopyRadius;
    this.trunkRadius = Math.max(5, canopyRadius * 0.16);
    this.swaySeed = Math.random() * Math.PI * 2;
    this.hue = 135 + Math.floor(Math.random() * 25);
    this.berryTimer = Math.floor(Math.random() * 220);
  }

  draw(ctx, tick) {
    const swayX = Math.sin(tick * 0.02 + this.swaySeed) * 2.2;
    const swayY = Math.cos(tick * 0.017 + this.swaySeed) * 1.1;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 地面树荫
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(6, 8, this.canopyRadius * 0.95, this.canopyRadius * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    // 树干
    ctx.fillStyle = '#5c4033';
    ctx.beginPath();
    ctx.arc(0, 0, this.trunkRadius, 0, Math.PI * 2);
    ctx.fill();

    // 多层树冠
    ctx.fillStyle = `hsla(${this.hue}, 42%, 24%, 0.88)`;
    ctx.beginPath();
    ctx.arc(swayX * 0.5, swayY * 0.5, this.canopyRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `hsla(${this.hue + 6}, 48%, 31%, 0.85)`;
    ctx.beginPath();
    ctx.arc(-this.canopyRadius * 0.22 + swayX * 0.8, -this.canopyRadius * 0.18 + swayY, this.canopyRadius * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `hsla(${this.hue + 12}, 52%, 38%, 0.75)`;
    ctx.beginPath();
    ctx.arc(this.canopyRadius * 0.18 + swayX, -this.canopyRadius * 0.22 + swayY * 1.1, this.canopyRadius * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class Bush {
  constructor(x, y, radius = 26) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.swaySeed = Math.random() * Math.PI * 2;
    this.tufts = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
      const d = radius * (0.2 + Math.random() * 0.45);
      this.tufts.push({
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        r: radius * (0.38 + Math.random() * 0.25)
      });
    }
  }

  draw(ctx, tick) {
    const sway = Math.sin(tick * 0.035 + this.swaySeed) * 1.3;
    ctx.save();
    ctx.translate(this.x, this.y);

    // 草丛阴影
    ctx.fillStyle = 'rgba(20, 48, 32, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < this.tufts.length; i++) {
      const t = this.tufts[i];
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 92, 54, 0.68)' : 'rgba(54, 114, 65, 0.62)';
      ctx.beginPath();
      ctx.arc(t.dx + sway * 0.5, t.dy, t.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

class Rock {
  constructor(x, y, radius = 24) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.vertices = [];
    const sides = 7 + Math.floor(Math.random() * 3);
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 * i) / sides;
      const r = radius * (0.78 + Math.random() * 0.28);
      this.vertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // 投影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.beginPath();
    ctx.ellipse(4, 5, this.radius * 0.95, this.radius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // 岩体
    ctx.beginPath();
    for (let i = 0; i < this.vertices.length; i++) {
      const v = this.vertices[i];
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    }
    ctx.closePath();
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 高光面
    ctx.beginPath();
    ctx.arc(-this.radius * 0.22, -this.radius * 0.22, this.radius * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fill();

    ctx.restore();
  }
}

class NutrientSpot {
  constructor(x, y, plantCount = 2) {
    this.x = x;
    this.y = y;
    this.plantCount = plantCount;
    this.timer = 150 + Math.floor(Math.random() * 90);
    this.maxTimer = this.timer;
    this.sprouted = false;
  }

  update(world) {
    this.timer--;
    if (this.timer <= 0 && !this.sprouted) {
      this.sprouted = true;
      for (let i = 0; i < this.plantCount; i++) {
        const ox = (Math.random() - 0.5) * 28;
        const oy = (Math.random() - 0.5) * 28;
        const type = Math.random() < 0.35 ? 'flower' : 'herb';
        world.spawnPlant(this.x + ox, this.y + oy, type, false);
      }
    }
    return this.timer > 0;
  }

  draw(ctx) {
    const progress = 1 - Math.max(0, this.timer) / this.maxTimer;
    const alpha = 0.35 * (1 - progress * 0.5);
    ctx.save();
    ctx.fillStyle = `rgba(74, 222, 128, ${alpha})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 6 + progress * 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ==================== 世界类 ====================
class World {
  constructor(width, height) {
    this.baseWidth = width;
    this.baseHeight = height;
    this.width = width;
    this.height = height;

    this.plants = [];
    this.plantGrid = new SpatialGrid(120);
    this.maxPlants = CONFIG.MAX_FOOD;
    this.plantSpawnRate = CONFIG.FOOD_SPAWN_RATE;

    // 地形要素
    this.ponds = [];
    this.trees = [];
    this.bushes = [];
    this.rocks = [];
    this.nutrientSpots = [];
    this.fireflies = [];

    // 昼夜与天气系统
    this.tick = 0;
    this.dayCount = 1;
    this.timeOfDay = 0.22; // 从清爽的白昼上午开始
    this.weather = 'clear'; // 'clear' | 'rain' | 'drought'
    this.weatherTimer = 1100;
    this.rainIntensity = 0;
    this.raindrops = [];

    // 世界边界（随探索渐进扩展，绝不收缩推走生物）
    this.viewBounds = {
      minX: 0,
      minY: 0,
      maxX: width,
      maxY: height
    };
  }

  init() {
    this.plants = [];
    this.ponds = [];
    this.trees = [];
    this.bushes = [];
    this.rocks = [];
    this.nutrientSpots = [];
    this.fireflies = [];
    this.raindrops = [];
    this.tick = 0;
    this.dayCount = 1;
    this.timeOfDay = 0.22;
    this.weather = 'clear';
    this.weatherTimer = 1000 + Math.floor(Math.random() * 600);
    this.rainIntensity = 0;

    this.viewBounds = {
      minX: 0,
      minY: 0,
      maxX: this.baseWidth,
      maxY: this.baseHeight
    };
    this.width = this.baseWidth;
    this.height = this.baseHeight;

    this.generateTerrain();

    const initialPlantCount = Math.floor(this.maxPlants * 0.65);
    for (let i = 0; i < initialPlantCount; i++) {
      this.spawnPlant(null, null, null, true);
    }

    // 萤火虫（夜间在草丛/水边闪烁）
    for (let i = 0; i < 45; i++) {
      this.fireflies.push({
        x: Math.random() * this.baseWidth,
        y: Math.random() * this.baseHeight,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        phase: Math.random() * Math.PI * 2
      });
    }

    this.rebuildPlantGrid();
  }

  generateTerrain() {
    const cx = this.baseWidth / 2;
    const cy = this.baseHeight / 2;

    const farFromCenter = (x, y, minDist = 170) => {
      const dx = x - cx;
      const dy = y - cy;
      return dx * dx + dy * dy >= minDist * minDist;
    };

    const overlapsPond = (x, y, margin = 30) => {
      for (const pond of this.ponds) {
        if (pond.contains(x, y, margin)) return true;
      }
      return false;
    };

    // 1. 生成 3 个有机水塘（避开中心正中出生点）
    for (let i = 0; i < 3; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const px = 280 + Math.random() * (this.baseWidth - 560);
        const py = 240 + Math.random() * (this.baseHeight - 480);
        if (!farFromCenter(px, py, 240)) continue;
        if (overlapsPond(px, py, 160)) continue;
        const rx = 75 + Math.random() * 55;
        const ry = 55 + Math.random() * 45;
        this.ponds.push(new WaterPond(px, py, rx, ry, Math.random() * Math.PI));
        break;
      }
    }

    // 2. 生成 11 棵大树（鸟类栖息点 & 浆果源）
    for (let i = 0; i < 11; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const tx = 160 + Math.random() * (this.baseWidth - 320);
        const ty = 160 + Math.random() * (this.baseHeight - 320);
        if (overlapsPond(tx, ty, 35)) continue;
        if (!farFromCenter(tx, ty, 120)) continue;
        const tooCloseTree = this.trees.some(t => Math.hypot(t.x - tx, t.y - ty) < 150);
        if (tooCloseTree) continue;
        this.trees.push(new Tree(tx, ty, 32 + Math.random() * 14));
        break;
      }
    }

    // 3. 生成 16 处灌木草丛（蛇伏击隐蔽点）
    for (let i = 0; i < 16; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const bx = 130 + Math.random() * (this.baseWidth - 260);
        const by = 130 + Math.random() * (this.baseHeight - 260);
        if (overlapsPond(bx, by, 22)) continue;
        this.bushes.push(new Bush(bx, by, 24 + Math.random() * 14));
        break;
      }
    }

    // 4. 生成 9 处岩石障碍（触发蚁群绕行最短路径）
    for (let i = 0; i < 9; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const rx = 180 + Math.random() * (this.baseWidth - 360);
        const ry = 180 + Math.random() * (this.baseHeight - 360);
        if (!farFromCenter(rx, ry, 140)) continue;
        if (overlapsPond(rx, ry, 45)) continue;
        const nearTree = this.trees.some(t => Math.hypot(t.x - rx, t.y - ry) < 75);
        if (nearTree) continue;
        this.rocks.push(new Rock(rx, ry, 20 + Math.random() * 16));
        break;
      }
    }
  }

  /**
   * 仅在视野扩展到当前边界外时扩展世界边界，不随摄像机移动推走生物
   */
  updateViewBounds(camera, canvasWidth, canvasHeight) {
    const viewLeft = camera.x - 160;
    const viewTop = camera.y - 160;
    const viewRight = camera.x + canvasWidth / camera.zoom + 160;
    const viewBottom = camera.y + canvasHeight / camera.zoom + 160;

    // 允许适度向外探索扩展，但有合理最大上限避免无限稀释生态
    const maxSpread = 1200;
    this.viewBounds.minX = Math.max(-maxSpread, Math.min(this.viewBounds.minX, viewLeft));
    this.viewBounds.minY = Math.max(-maxSpread, Math.min(this.viewBounds.minY, viewTop));
    this.viewBounds.maxX = Math.min(this.baseWidth + maxSpread, Math.max(this.viewBounds.maxX, viewRight));
    this.viewBounds.maxY = Math.min(this.baseHeight + maxSpread, Math.max(this.viewBounds.maxY, viewBottom));

    this.width = this.viewBounds.maxX - this.viewBounds.minX;
    this.height = this.viewBounds.maxY - this.viewBounds.minY;

    const areaRatio = (this.width * this.height) / (this.baseWidth * this.baseHeight);
    this.maxPlants = Math.min(320, Math.floor(CONFIG.MAX_FOOD * Math.sqrt(areaRatio)));
  }

  isInWater(x, y, margin = 0) {
    for (let i = 0; i < this.ponds.length; i++) {
      if (this.ponds[i].contains(x, y, margin)) return true;
    }
    return false;
  }

  isInsideRock(x, y, margin = 0) {
    for (let i = 0; i < this.rocks.length; i++) {
      const rock = this.rocks[i];
      const dx = x - rock.x;
      const dy = y - rock.y;
      const r = rock.radius + margin;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  /**
   * 计算地面生物对岩石和水塘的排斥转向向量
   */
  getObstacleRepulsion(x, y, bodyRadius = 6) {
    let rx = 0;
    let ry = 0;
    let blocked = false;

    for (let i = 0; i < this.rocks.length; i++) {
      const rock = this.rocks[i];
      const dx = x - rock.x;
      const dy = y - rock.y;
      const avoidDist = rock.radius + bodyRadius + 14;
      const distSq = dx * dx + dy * dy;
      if (distSq < avoidDist * avoidDist) {
        const dist = Math.sqrt(distSq) || 0.01;
        const strength = (avoidDist - dist) / avoidDist;
        rx += (dx / dist) * strength * 2.2;
        ry += (dy / dist) * strength * 2.2;
        if (dist < rock.radius + bodyRadius) blocked = true;
      }
    }

    for (let i = 0; i < this.ponds.length; i++) {
      const pond = this.ponds[i];
      const dx = x - pond.x;
      const dy = y - pond.y;
      const safeDist = pond.radius + bodyRadius + 10;
      if (dx * dx + dy * dy > safeDist * safeDist) continue;
      if (pond.contains(x, y, bodyRadius + 8)) {
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const strength = pond.contains(x, y, bodyRadius) ? 2.5 : 1.1;
        rx += (dx / dist) * strength;
        ry += (dy / dist) * strength;
        if (pond.contains(x, y, 0)) blocked = true;
      }
    }

    return { x: rx, y: ry, blocked };
  }

  getNearestTree(x, y, maxDist = Infinity) {
    let best = null;
    let bestSq = maxDist * maxDist;
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      const dx = t.x - x;
      const dy = t.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestSq) {
        bestSq = dSq;
        best = t;
      }
    }
    return best;
  }

  getNearestBush(x, y, maxDist = Infinity) {
    let best = null;
    let bestSq = maxDist * maxDist;
    for (let i = 0; i < this.bushes.length; i++) {
      const b = this.bushes[i];
      const dx = b.x - x;
      const dy = b.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestSq) {
        bestSq = dSq;
        best = b;
      }
    }
    return best;
  }

  isInsideBush(x, y) {
    for (let i = 0; i < this.bushes.length; i++) {
      const b = this.bushes[i];
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.radius * b.radius) return true;
    }
    return false;
  }

  getNearestPond(x, y, maxDist = Infinity) {
    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.ponds.length; i++) {
      const p = this.ponds[i];
      const d = Math.hypot(p.x - x, p.y - y) - p.radius * 0.8;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  addRock(x, y, radius = 24) {
    // 如果点击到已有岩石，则移除它（方便玩家调整地形障碍）
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      if (Math.hypot(r.x - x, r.y - y) <= r.radius + 8) {
        this.rocks.splice(i, 1);
        return { removed: true, rock: r };
      }
    }
    const rock = new Rock(x, y, radius);
    this.rocks.push(rock);
    return { removed: false, rock };
  }

  addNutrientSpot(x, y, plantCount = 2) {
    this.nutrientSpots.push(new NutrientSpot(x, y, plantCount));
  }

  triggerRain(duration = 720) {
    this.weather = 'rain';
    this.weatherTimer = duration;
  }

  /**
   * 获取当前昼夜光照信息
   */
  getLightInfo() {
    const t = this.timeOfDay;
    let phase = 'day';
    let phaseName = '白昼';
    let icon = '☀️';
    let darkness = 0;
    let tintColor = 'rgba(10, 14, 36, 0)';

    if (t < 0.14) {
      phase = 'dawn';
      phaseName = '黎明';
      icon = '🌄';
      const k = 1 - t / 0.14;
      darkness = k * 0.28;
      tintColor = `rgba(38, 28, 56, ${darkness.toFixed(3)})`;
    } else if (t < 0.62) {
      phase = 'day';
      phaseName = '白昼';
      icon = '☀️';
      darkness = 0;
    } else if (t < 0.76) {
      phase = 'dusk';
      phaseName = '黄昏';
      icon = '🌅';
      const k = (t - 0.62) / 0.14;
      darkness = k * 0.30;
      tintColor = `rgba(48, 24, 38, ${darkness.toFixed(3)})`;
    } else {
      phase = 'night';
      phaseName = '夜晚';
      icon = '🌙';
      const mid = Math.sin(((t - 0.76) / 0.24) * Math.PI);
      darkness = 0.28 + mid * 0.11;
      tintColor = `rgba(6, 10, 28, ${darkness.toFixed(3)})`;
    }

    return {
      phase,
      phaseName,
      icon,
      darkness,
      tintColor,
      isNight: phase === 'night',
      isLowLight: phase === 'night' || phase === 'dusk'
    };
  }

  getWeatherInfo() {
    if (this.weather === 'rain') return { type: 'rain', name: '小雨', icon: '🌧️' };
    if (this.weather === 'drought') return { type: 'drought', name: '干旱', icon: '🔥' };
    return { type: 'clear', name: '晴朗', icon: '🌤️' };
  }

  spawnPlant(x = null, y = null, plantType = null, mature = false) {
    if (this.plants.length >= this.maxPlants) {
      return null;
    }

    if (x === null || y === null) {
      // 偏向在水塘周边或树木附近自然聚落生长，形成真实食物带
      const roll = Math.random();
      if (roll < 0.32 && this.ponds.length > 0) {
        const pond = this.ponds[Math.floor(Math.random() * this.ponds.length)];
        const a = Math.random() * Math.PI * 2;
        const d = pond.radius + 18 + Math.random() * 140;
        x = pond.x + Math.cos(a) * d;
        y = pond.y + Math.sin(a) * d;
      } else if (roll < 0.56 && this.trees.length > 0) {
        const tree = this.trees[Math.floor(Math.random() * this.trees.length)];
        const a = Math.random() * Math.PI * 2;
        const d = tree.canopyRadius * 0.6 + Math.random() * 85;
        x = tree.x + Math.cos(a) * d;
        y = tree.y + Math.sin(a) * d;
        if (!plantType) plantType = 'berry';
      } else {
        const padding = 60;
        x = padding + Math.random() * (this.baseWidth - padding * 2);
        y = padding + Math.random() * (this.baseHeight - padding * 2);
      }
    }

    // 不在水塘正中或岩石内部长出植物
    if (this.isInWater(x, y, 2) || this.isInsideRock(x, y, 4)) {
      return null;
    }

    if (!plantType) {
      const r = Math.random();
      plantType = r < 0.22 ? 'berry' : r < 0.52 ? 'flower' : 'herb';
    }

    const plant = new Plant(x, y, plantType, mature);
    this.plants.push(plant);
    this.plantGrid.insert(plant);
    return plant;
  }

  rebuildPlantGrid() {
    this.plantGrid.clear();
    this.plantGrid.insertAll(this.plants);
  }

  update(camera = null, canvasWidth = 0, canvasHeight = 0, particles = null) {
    this.tick++;

    if (camera && canvasWidth && canvasHeight) {
      this.updateViewBounds(camera, canvasWidth, canvasHeight);
    }

    // 昼夜推进
    this.timeOfDay += 1 / CONFIG.DAY_LENGTH;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.dayCount++;
    }

    // 天气转换
    this.weatherTimer--;
    if (this.weatherTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.28) {
        this.weather = 'rain';
        this.weatherTimer = 600 + Math.floor(Math.random() * 500);
      } else if (roll < 0.43) {
        this.weather = 'drought';
        this.weatherTimer = 500 + Math.floor(Math.random() * 400);
      } else {
        this.weather = 'clear';
        this.weatherTimer = 900 + Math.floor(Math.random() * 700);
      }
    }

    const targetRain = this.weather === 'rain' ? 1 : 0;
    this.rainIntensity += (targetRain - this.rainIntensity) * 0.02;

    // 树冠掉落成熟浆果
    for (let i = 0; i < this.trees.length; i++) {
      const tree = this.trees[i];
      tree.berryTimer--;
      if (tree.berryTimer <= 0) {
        tree.berryTimer = this.weather === 'rain' ? 210 : 340;
        if (this.plants.length < this.maxPlants && Math.random() < 0.65) {
          const a = Math.random() * Math.PI * 2;
          const d = tree.canopyRadius * 0.5 + Math.random() * 40;
          this.spawnPlant(tree.x + Math.cos(a) * d, tree.y + Math.sin(a) * d, 'berry', false);
        }
      }
    }

    // 植物生长与清理枯竭植物
    const light = this.getLightInfo();
    const growthMult = (this.weather === 'rain' ? 1.8 : this.weather === 'drought' ? 0.5 : 1.0) *
      (light.isNight ? 0.45 : 1.0);
    for (let i = this.plants.length - 1; i >= 0; i--) {
      const p = this.plants[i];
      if (!p.isAlive || p.servings <= 0) {
        this.plants.splice(i, 1);
      } else {
        p.updateGrowth(0.0028 * growthMult);
      }
    }

    // 腐殖营养点分解长出新植物
    for (let i = this.nutrientSpots.length - 1; i >= 0; i--) {
      if (!this.nutrientSpots[i].update(this)) {
        this.nutrientSpots.splice(i, 1);
      }
    }

    // 自然再生
    const spawnMult = (this.weather === 'rain' ? 1.55 : this.weather === 'drought' ? 0.35 : 1.0) *
      (light.isNight ? 0.6 : 1.0);
    if (Math.random() < this.plantSpawnRate * spawnMult && this.plants.length < this.maxPlants) {
      this.spawnPlant(null, null, null, false);
    }

    // 夜间萤火虫飘动
    if (light.isNight || light.phase === 'dusk' || light.phase === 'dawn') {
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        f.vx += (Math.random() - 0.5) * 0.08;
        f.vy += (Math.random() - 0.5) * 0.08;
        f.vx = Math.max(-0.8, Math.min(0.8, f.vx));
        f.vy = Math.max(-0.8, Math.min(0.8, f.vy));
        f.x += f.vx;
        f.y += f.vy;
        if (f.x < 0) f.x = this.baseWidth;
        if (f.x > this.baseWidth) f.x = 0;
        if (f.y < 0) f.y = this.baseHeight;
        if (f.y > this.baseHeight) f.y = 0;
      }
    }

    // 雨滴在水面激起涟漪
    if (this.rainIntensity > 0.2 && particles && Math.random() < 0.25 * this.rainIntensity && this.ponds.length > 0) {
      const pond = this.ponds[Math.floor(Math.random() * this.ponds.length)];
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * pond.radius * 0.65;
      particles.emitRing(
        pond.x + Math.cos(a) * d,
        pond.y + Math.sin(a) * d,
        'rgba(125, 211, 252, 0.38)',
        14,
        24,
        1
      );
    }

    this.rebuildPlantGrid();
  }

  removePlant(plant) {
    if (!plant) return;
    plant.isAlive = false;
    plant.servings = 0;
    const index = this.plants.indexOf(plant);
    if (index > -1) {
      this.plants.splice(index, 1);
    }
  }

  getPlantNear(x, y, radius) {
    return this.plantGrid.queryRadius(x, y, radius, p => p.isEdible());
  }

  getNearestPlant(x, y, maxDistance = Infinity) {
    if (maxDistance <= 350) {
      return this.plantGrid.findNearest(x, y, maxDistance, p => p.isEdible());
    }
    let nearest = null;
    let minDistSq = maxDistance * maxDistance;
    for (let i = 0; i < this.plants.length; i++) {
      const plant = this.plants[i];
      if (!plant.isEdible()) continue;
      const dx = plant.x - x;
      const dy = plant.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDistSq) {
        minDistSq = distSq;
        nearest = plant;
      }
    }
    return nearest;
  }

  isInBounds(x, y, padding = 0) {
    return x >= this.viewBounds.minX + padding &&
      x <= this.viewBounds.maxX - padding &&
      y >= this.viewBounds.minY + padding &&
      y <= this.viewBounds.maxY - padding;
  }

  clampToBounds(x, y, padding = 0) {
    return {
      x: Math.max(this.viewBounds.minX + padding, Math.min(this.viewBounds.maxX - padding, x)),
      y: Math.max(this.viewBounds.minY + padding, Math.min(this.viewBounds.maxY - padding, y))
    };
  }

  drawTerrainGround(ctx, viewport = null) {
    // 绘制柔软的自然生态区轮廓底色
    ctx.save();
    ctx.strokeStyle = 'rgba(78, 205, 196, 0.08)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.strokeRect(
      this.viewBounds.minX,
      this.viewBounds.minY,
      this.viewBounds.maxX - this.viewBounds.minX,
      this.viewBounds.maxY - this.viewBounds.minY
    );
    ctx.setLineDash([]);
    ctx.restore();

    // 水塘
    for (let i = 0; i < this.ponds.length; i++) {
      const p = this.ponds[i];
      if (viewport && (p.x + p.radius * 1.3 < viewport.minX || p.x - p.radius * 1.3 > viewport.maxX ||
          p.y + p.radius * 1.3 < viewport.minY || p.y - p.radius * 1.3 > viewport.maxY)) {
        continue;
      }
      p.draw(ctx, this.tick, this.rainIntensity);
    }

    // 灌木草丛
    for (let i = 0; i < this.bushes.length; i++) {
      const b = this.bushes[i];
      if (viewport && (b.x + b.radius < viewport.minX || b.x - b.radius > viewport.maxX ||
          b.y + b.radius < viewport.minY || b.y - b.radius > viewport.maxY)) {
        continue;
      }
      b.draw(ctx, this.tick);
    }

    // 腐殖营养点
    for (let i = 0; i < this.nutrientSpots.length; i++) {
      this.nutrientSpots[i].draw(ctx);
    }

    // 岩石障碍
    for (let i = 0; i < this.rocks.length; i++) {
      const r = this.rocks[i];
      if (viewport && (r.x + r.radius < viewport.minX || r.x - r.radius > viewport.maxX ||
          r.y + r.radius < viewport.minY || r.y - r.radius > viewport.maxY)) {
        continue;
      }
      r.draw(ctx);
    }
  }

  draw(ctx, viewport = null) {
    for (let i = 0; i < this.plants.length; i++) {
      const plant = this.plants[i];
      if (viewport && (plant.x + 12 < viewport.minX || plant.x - 12 > viewport.maxX ||
          plant.y + 12 < viewport.minY || plant.y - 12 > viewport.maxY)) {
        continue;
      }
      plant.draw(ctx, this.tick);
    }
  }

  drawCanopies(ctx, viewport = null) {
    // 树冠画在地面生物上层，使鸟栖息与蛇从树下经过更有层次感
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      if (viewport && (t.x + t.canopyRadius + 15 < viewport.minX || t.x - t.canopyRadius - 15 > viewport.maxX ||
          t.y + t.canopyRadius + 15 < viewport.minY || t.y - t.canopyRadius - 15 > viewport.maxY)) {
        continue;
      }
      t.draw(ctx, this.tick);
    }

    // 夜间萤火虫
    const light = this.getLightInfo();
    if (light.isNight || light.phase === 'dusk' || light.phase === 'dawn') {
      const factor = light.isNight ? 1 : 0.45;
      ctx.save();
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        if (viewport && (f.x < viewport.minX || f.x > viewport.maxX ||
            f.y < viewport.minY || f.y > viewport.maxY)) {
          continue;
        }
        const glow = (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(this.tick * 0.1 + f.phase))) * factor;
        ctx.fillStyle = `rgba(190, 242, 100, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.8 + glow * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawAtmosphere(ctx, canvasWidth, canvasHeight) {
    const light = this.getLightInfo();
    if (light.darkness > 0.005) {
      ctx.save();
      ctx.fillStyle = light.tintColor;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 干旱暖雾
    if (this.weather === 'drought') {
      ctx.save();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.06)';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    // 屏幕空间雨丝
    if (this.rainIntensity > 0.05) {
      ctx.save();
      ctx.strokeStyle = `rgba(148, 197, 255, ${(0.28 * this.rainIntensity).toFixed(2)})`;
      ctx.lineWidth = 1;
      const dropCount = Math.floor(95 * this.rainIntensity);
      ctx.beginPath();
      for (let i = 0; i < dropCount; i++) {
        const rx = ((i * 197 + this.tick * 7) % (canvasWidth + 100)) - 50;
        const ry = ((i * 313 + this.tick * 19) % (canvasHeight + 60)) - 30;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 16);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  getPlantCount() {
    return this.plants.length;
  }
}
