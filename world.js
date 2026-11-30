// ==================== 植物、自然地形与大气渲染系统 ====================

class Plant {
  constructor(x, y, plantType = 'herb', mature = true) {
    this.x = x;
    this.y = y;
    this.plantType = plantType;
    this.swaySeed = Math.random() * Math.PI * 2;
    this.rot = Math.random() * Math.PI * 2;

    if (plantType === 'berry') {
      this.maxServings = 4;
      this.baseSize = 6.2;
      this.color = '#fb7185';
      this.leafColor = '#10b981';
      this.energyPerServing = CONFIG.FOOD_ENERGY * 0.65;
    } else if (plantType === 'flower') {
      this.maxServings = 3;
      this.baseSize = 5.4;
      this.color = '#fbbf24';
      this.leafColor = '#34d399';
      this.energyPerServing = CONFIG.FOOD_ENERGY * 0.6;
    } else {
      this.maxServings = 2;
      this.baseSize = 4.8;
      this.color = '#2dd4bf';
      this.leafColor = '#059669';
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
    const sway = Math.sin(tick * 0.032 + this.swaySeed) * 1.2;
    const r = Math.max(2.6, this.size);

    ctx.save();
    ctx.translate(this.x, this.y);

    // 地面柔影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(1.5, 2.2, r * 1.05, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.plantType === 'berry') {
      // 锯齿状深绿叶簇
      ctx.fillStyle = '#065f46';
      for (let i = 0; i < 4; i++) {
        const a = this.rot + (Math.PI * 2 * i) / 4;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.65, r * 0.34, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = this.leafColor;
      ctx.beginPath();
      ctx.ellipse(-r * 0.32 + sway * 0.15, r * 0.1, r * 0.55, r * 0.28, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.32 + sway * 0.15, r * 0.1, r * 0.55, r * 0.28, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // 立体浆果（带高光点）
      const berryOffsets = [
        { x: -r * 0.34 + sway * 0.2, y: -r * 0.12 },
        { x: r * 0.34 + sway * 0.2, y: -r * 0.06 },
        { x: sway * 0.25, y: -r * 0.46 },
        { x: sway * 0.15, y: r * 0.22 }
      ];
      for (let i = 0; i < this.servings && i < berryOffsets.length; i++) {
        const bx = berryOffsets[i].x;
        const by = berryOffsets[i].y;
        const br = r * 0.42;
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.plantType === 'flower') {
      // 基叶
      ctx.fillStyle = '#047857';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, r * 0.35, r * 0.65, r * 0.28, -0.3, 0, Math.PI * 2);
      ctx.ellipse(r * 0.3, r * 0.35, r * 0.65, r * 0.28, 0.3, 0, Math.PI * 2);
      ctx.fill();

      const petals = Math.max(4, this.servings + 2);
      for (let i = 0; i < petals; i++) {
        const a = this.rot + (Math.PI * 2 * i) / petals + sway * 0.03;
        const px = Math.cos(a) * r * 0.55;
        const py = Math.sin(a) * r * 0.55 - 0.8;
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(px, py, r * 0.42, r * 0.28, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -0.8, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 茂盛三叶草/嫩芽
      const blades = [
        { dx: -r * 0.42, dy: r * 0.05, rot: -0.55, col: '#10b981' },
        { dx: r * 0.42, dy: r * 0.05, rot: 0.55, col: '#14b8a6' },
        { dx: 0, dy: -r * 0.25, rot: 0, col: '#34d399' }
      ];
      for (let i = 0; i < blades.length; i++) {
        const b = blades[i];
        ctx.fillStyle = b.col;
        ctx.beginPath();
        ctx.ellipse(b.dx + sway * 0.25, b.dy, r * 0.38, r * 0.72, b.rot + sway * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

class WaterPond {
  constructor(x, y, rx, ry, rotation = 0) {
    this.x = x;
    this.y = y;
    this.rx = rx;
    this.ry = ry;
    this.rotation = rotation;
    this.radius = Math.max(rx, ry);
    this.points = [];
    this.lilies = [];

    const count = 14;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const wobble = 0.86 + Math.sin(i * 2.3 + x * 0.01) * 0.13;
      this.points.push({
        x: Math.cos(a) * rx * wobble,
        y: Math.sin(a) * ry * wobble
      });
    }

    // 睡莲叶片点缀
    const lilyCount = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < lilyCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 0.3 + Math.random() * 0.45;
      this.lilies.push({
        x: Math.cos(a) * rx * d,
        y: Math.sin(a) * ry * d,
        r: 4 + Math.random() * 4,
        notch: Math.random() * Math.PI * 2,
        hasBloom: Math.random() < 0.45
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

    // 外圈肥沃苔藓草地过渡带
    if (ctx.createRadialGradient) {
      const mossGrad = ctx.createRadialGradient(0, 0, this.radius * 0.55, 0, 0, this.radius * 1.45);
      mossGrad.addColorStop(0, 'rgba(20, 83, 45, 0.34)');
      mossGrad.addColorStop(0.65, 'rgba(22, 101, 52, 0.16)');
      mossGrad.addColorStop(1, 'rgba(22, 101, 52, 0)');
      ctx.fillStyle = mossGrad;
      traceBlob(1.42);
      ctx.fill();
    }

    // 浅滩砂石湿岸
    traceBlob(1.09);
    ctx.fillStyle = 'rgba(41, 72, 77, 0.55)';
    ctx.fill();

    // 渐变湖水（浅青绿 -> 深海蓝）
    traceBlob(1.0);
    if (ctx.createRadialGradient) {
      const waterGrad = ctx.createRadialGradient(-this.rx * 0.15, -this.ry * 0.15, 6, 0, 0, this.radius);
      waterGrad.addColorStop(0, '#0f3f66');
      waterGrad.addColorStop(0.6, '#155e75');
      waterGrad.addColorStop(1, '#1e788d');
      ctx.fillStyle = waterGrad;
    } else {
      ctx.fillStyle = '#155e75';
    }
    ctx.fill();

    // 岸边微亮水沫线
    ctx.strokeStyle = `rgba(186, 230, 253, ${(0.22 + rainIntensity * 0.12).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    traceBlob(0.99);
    ctx.stroke();

    // 动态水波反光
    const pulse = Math.sin(tick * 0.03 + this.x * 0.01);
    ctx.strokeStyle = `rgba(125, 211, 252, ${(0.12 + 0.05 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    traceBlob(0.76 + pulse * 0.025);
    ctx.stroke();
    traceBlob(0.5 + pulse * 0.02);
    ctx.stroke();

    // 睡莲叶与莲花
    for (let i = 0; i < this.lilies.length; i++) {
      const l = this.lilies[i];
      const bob = Math.sin(tick * 0.04 + i) * 0.8;
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(l.x + bob, l.y);
      ctx.arc(l.x + bob, l.y, l.r, l.notch + 0.25, l.notch + Math.PI * 2 - 0.25);
      ctx.closePath();
      ctx.fill();

      if (l.hasBloom) {
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.arc(l.x + bob, l.y, l.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(l.x + bob, l.y, l.r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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
    this.hue = 138 + Math.floor(Math.random() * 22);
    this.berryTimer = Math.floor(Math.random() * 220);

    // 预设自然叶团分布
    this.lobes = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.35;
      const dist = canopyRadius * (0.34 + Math.random() * 0.18);
      this.lobes.push({
        dx: Math.cos(a) * dist,
        dy: Math.sin(a) * dist,
        r: canopyRadius * (0.48 + Math.random() * 0.16)
      });
    }
  }

  draw(ctx, tick) {
    const swayX = Math.sin(tick * 0.02 + this.swaySeed) * 2.2;
    const swayY = Math.cos(tick * 0.017 + this.swaySeed) * 1.1;
    const r = this.canopyRadius;

    ctx.save();
    ctx.translate(this.x, this.y);

    // 地面柔化投射阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(9, 12, r * 1.05, r * 0.85, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 根基与树干
    ctx.fillStyle = '#4a3222';
    ctx.beginPath();
    ctx.arc(0, 0, this.trunkRadius * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 底层深绿阴影叶团
    ctx.fillStyle = `hsla(${this.hue}, 44%, 19%, 0.92)`;
    for (let i = 0; i < this.lobes.length; i++) {
      const l = this.lobes[i];
      ctx.beginPath();
      ctx.arc(l.dx + swayX * 0.5 + 2, l.dy + swayY * 0.5 + 2, l.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 中层翠绿树冠
    ctx.fillStyle = `hsla(${this.hue + 4}, 48%, 27%, 0.88)`;
    for (let i = 0; i < this.lobes.length; i++) {
      const l = this.lobes[i];
      ctx.beginPath();
      ctx.arc(l.dx * 0.8 + swayX * 0.75, l.dy * 0.8 + swayY * 0.75, l.r * 0.82, 0, Math.PI * 2);
      ctx.fill();
    }

    // 顶层受光暖绿叶冠（左上光源）
    if (ctx.createRadialGradient) {
      const crownGrad = ctx.createRadialGradient(-r * 0.28 + swayX, -r * 0.28 + swayY, r * 0.1, swayX, swayY, r * 0.85);
      crownGrad.addColorStop(0, `hsla(${this.hue + 14}, 58%, 42%, 0.92)`);
      crownGrad.addColorStop(1, `hsla(${this.hue + 6}, 48%, 28%, 0.0)`);
      ctx.fillStyle = crownGrad;
    } else {
      ctx.fillStyle = `hsla(${this.hue + 12}, 54%, 36%, 0.85)`;
    }
    ctx.beginPath();
    ctx.arc(-r * 0.12 + swayX, -r * 0.14 + swayY, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // 树冠点缀小浆果（暗示即将熟落）
    ctx.fillStyle = 'rgba(251, 113, 133, 0.75)';
    for (let i = 0; i < 3; i++) {
      const l = this.lobes[i * 2];
      if (!l) continue;
      ctx.beginPath();
      ctx.arc(l.dx * 0.65 + swayX, l.dy * 0.65 + swayY, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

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
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7 + (Math.random() - 0.5) * 0.35;
      const d = radius * (0.22 + Math.random() * 0.42);
      this.tufts.push({
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        r: radius * (0.36 + Math.random() * 0.22)
      });
    }
  }

  draw(ctx, tick) {
    const sway = Math.sin(tick * 0.035 + this.swaySeed) * 1.3;
    ctx.save();
    ctx.translate(this.x, this.y);

    // 柔化暗绿底影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(3, 4, this.radius * 0.95, this.radius * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < this.tufts.length; i++) {
      const t = this.tufts[i];
      ctx.fillStyle = i % 2 === 0 ? 'rgba(22, 78, 48, 0.78)' : 'rgba(34, 102, 58, 0.72)';
      ctx.beginPath();
      ctx.arc(t.dx + sway * 0.45, t.dy, t.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 顶叶亮面
    ctx.fillStyle = 'rgba(74, 155, 92, 0.35)';
    ctx.beginPath();
    ctx.arc(-this.radius * 0.18 + sway * 0.6, -this.radius * 0.18, this.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class Rock {
  constructor(x, y, radius = 24) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.vertices = [];
    const sides = 8 + Math.floor(Math.random() * 3);
    for (let i = 0; i < sides; i++) {
      const a = (Math.PI * 2 * i) / sides;
      const r = radius * (0.76 + Math.random() * 0.26);
      this.vertices.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // 地面阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(5, 6, this.radius * 0.98, this.radius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // 主岩体多面渐变
    ctx.beginPath();
    for (let i = 0; i < this.vertices.length; i++) {
      const v = this.vertices[i];
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    }
    ctx.closePath();

    if (ctx.createLinearGradient) {
      const grad = ctx.createLinearGradient(-this.radius, -this.radius, this.radius, this.radius);
      grad.addColorStop(0, '#64748b');
      grad.addColorStop(0.55, '#475569');
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#475569';
    }
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 岩脊高光棱线
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-this.radius * 0.45, -this.radius * 0.15);
    ctx.lineTo(-this.radius * 0.05, -this.radius * 0.35);
    ctx.lineTo(this.radius * 0.35, -this.radius * 0.05);
    ctx.stroke();

    // 石缝苔藓点缀
    ctx.fillStyle = 'rgba(34, 139, 84, 0.45)';
    ctx.beginPath();
    ctx.ellipse(this.radius * 0.25, this.radius * 0.32, this.radius * 0.32, this.radius * 0.18, 0.5, 0, Math.PI * 2);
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
    const alpha = 0.42 * (1 - progress * 0.45);
    const rad = 8 + progress * 12;
    ctx.save();
    if (ctx.createRadialGradient) {
      const grad = ctx.createRadialGradient(this.x, this.y, 1, this.x, this.y, rad);
      grad.addColorStop(0, `rgba(74, 222, 128, ${alpha.toFixed(2)})`);
      grad.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = `rgba(74, 222, 128, ${alpha.toFixed(2)})`;
    }
    ctx.beginPath();
    ctx.arc(this.x, this.y, rad, 0, Math.PI * 2);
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

    this.ponds = [];
    this.trees = [];
    this.bushes = [];
    this.rocks = [];
    this.nutrientSpots = [];
    this.scorchMarks = [];
    this.fireflies = [];
    this.pollenMotes = [];
    this.biomePatches = [];

    this.tick = 0;
    this.dayCount = 1;
    this.timeOfDay = 0.22;
    this.weather = 'clear';
    this.weatherTimer = 1100;
    this.rainIntensity = 0;

    this._groundPattern = null;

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
    this.scorchMarks = [];
    this.fireflies = [];
    this.pollenMotes = [];
    this.biomePatches = [];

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
    this.buildGroundTexture();

    const initialPlantCount = Math.floor(this.maxPlants * 0.65);
    for (let i = 0; i < initialPlantCount; i++) {
      this.spawnPlant(null, null, null, true);
    }

    for (let i = 0; i < 48; i++) {
      this.fireflies.push({
        x: Math.random() * this.baseWidth,
        y: Math.random() * this.baseHeight,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 42; i++) {
      this.pollenMotes.push({
        x: Math.random() * this.baseWidth,
        y: Math.random() * this.baseHeight,
        vx: 0.12 + Math.random() * 0.2,
        vy: -0.05 + Math.random() * 0.15,
        size: 1 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2
      });
    }

    this.rebuildPlantGrid();
  }

  /**
   * 预生成 512x512 无缝自然土壤与草苔肌理图案，彻底告别工程网格感
   */
  buildGroundTexture() {
    if (typeof document === 'undefined' || !document.createElement) return;
    const tile = document.createElement('canvas');
    tile.width = 512;
    tile.height = 512;
    const gctx = tile.getContext('2d');
    if (!gctx) return;

    gctx.fillStyle = '#0f1822';
    gctx.fillRect(0, 0, 512, 512);

    // 柔和草苔斑块（平铺边界包裹）
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 45 + Math.random() * 75;
      const col = i % 2 === 0 ? 'rgba(20, 56, 46, 0.16)' : 'rgba(28, 42, 62, 0.18)';
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          const cx = x + ox;
          const cy = y + oy;
          if (cx + r < 0 || cx - r > 512 || cy + r < 0 || cy - r > 512) continue;
          const grad = gctx.createRadialGradient(cx, cy, 4, cx, cy, r);
          grad.addColorStop(0, col);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          gctx.fillStyle = grad;
          gctx.beginPath();
          gctx.arc(cx, cy, r, 0, Math.PI * 2);
          gctx.fill();
        }
      }
    }

    // 细腻土壤砂粒与微草丝
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      gctx.fillStyle = i % 3 === 0
        ? 'rgba(52, 211, 153, 0.045)'
        : i % 3 === 1
          ? 'rgba(148, 163, 184, 0.04)'
          : 'rgba(0, 0, 0, 0.14)';
      gctx.fillRect(x, y, 1.5, 1.5);
    }

    this._groundTile = tile;
    this._groundPattern = null;
  }

  generateTerrain() {
    const cx = this.baseWidth / 2;
    const cy = this.baseHeight / 2;

    // 柔和生态地形斑块（富饶草甸 / 林间空地）
    for (let i = 0; i < 14; i++) {
      this.biomePatches.push({
        x: 150 + Math.random() * (this.baseWidth - 300),
        y: 150 + Math.random() * (this.baseHeight - 300),
        r: 160 + Math.random() * 190,
        isLush: i % 3 !== 0
      });
    }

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

    // 3 个有机水塘
    for (let i = 0; i < 3; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const px = 280 + Math.random() * (this.baseWidth - 560);
        const py = 240 + Math.random() * (this.baseHeight - 480);
        if (!farFromCenter(px, py, 240)) continue;
        if (overlapsPond(px, py, 160)) continue;
        const rx = 78 + Math.random() * 55;
        const ry = 58 + Math.random() * 45;
        this.ponds.push(new WaterPond(px, py, rx, ry, Math.random() * Math.PI));
        break;
      }
    }

    // 11 棵大树
    for (let i = 0; i < 11; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const tx = 160 + Math.random() * (this.baseWidth - 320);
        const ty = 160 + Math.random() * (this.baseHeight - 320);
        if (overlapsPond(tx, ty, 35)) continue;
        if (!farFromCenter(tx, ty, 120)) continue;
        if (this.trees.some(t => Math.hypot(t.x - tx, t.y - ty) < 150)) continue;
        this.trees.push(new Tree(tx, ty, 34 + Math.random() * 14));
        break;
      }
    }

    // 16 处灌木草丛
    for (let i = 0; i < 16; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const bx = 130 + Math.random() * (this.baseWidth - 260);
        const by = 130 + Math.random() * (this.baseHeight - 260);
        if (overlapsPond(bx, by, 22)) continue;
        this.bushes.push(new Bush(bx, by, 24 + Math.random() * 14));
        break;
      }
    }

    // 9 处岩石障碍
    for (let i = 0; i < 9; i++) {
      for (let tries = 0; tries < 25; tries++) {
        const rx = 180 + Math.random() * (this.baseWidth - 360);
        const ry = 180 + Math.random() * (this.baseHeight - 360);
        if (!farFromCenter(rx, ry, 140)) continue;
        if (overlapsPond(rx, ry, 45)) continue;
        if (this.trees.some(t => Math.hypot(t.x - rx, t.y - ry) < 75)) continue;
        this.rocks.push(new Rock(rx, ry, 20 + Math.random() * 16));
        break;
      }
    }
  }

  updateViewBounds(camera, canvasWidth, canvasHeight) {
    const viewLeft = camera.x - 160;
    const viewTop = camera.y - 160;
    const viewRight = camera.x + canvasWidth / camera.zoom + 160;
    const viewBottom = camera.y + canvasHeight / camera.zoom + 160;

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

  addScorchMark(x, y, radius = 85) {
    this.scorchMarks.push({ x, y, radius, life: 420, maxLife: 420 });
  }

  triggerRain(duration = 720) {
    this.weather = 'rain';
    this.weatherTimer = duration;
  }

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
      darkness = k * 0.24;
      tintColor = `rgba(56, 36, 58, ${darkness.toFixed(3)})`;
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
      darkness = k * 0.26;
      tintColor = `rgba(62, 28, 34, ${darkness.toFixed(3)})`;
    } else {
      phase = 'night';
      phaseName = '夜晚';
      icon = '🌙';
      const mid = Math.sin(((t - 0.76) / 0.24) * Math.PI);
      darkness = 0.26 + mid * 0.12;
      tintColor = `rgba(5, 9, 26, ${darkness.toFixed(3)})`;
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
    if (this.plants.length >= this.maxPlants) return null;

    if (x === null || y === null) {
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

    if (this.isInWater(x, y, 2) || this.isInsideRock(x, y, 4)) return null;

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

    this.timeOfDay += 1 / CONFIG.DAY_LENGTH;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.dayCount++;
    }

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

    for (let i = this.nutrientSpots.length - 1; i >= 0; i--) {
      if (!this.nutrientSpots[i].update(this)) {
        this.nutrientSpots.splice(i, 1);
      }
    }

    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      this.scorchMarks[i].life--;
      if (this.scorchMarks[i].life <= 0) {
        this.scorchMarks.splice(i, 1);
      }
    }

    const spawnMult = (this.weather === 'rain' ? 1.55 : this.weather === 'drought' ? 0.35 : 1.0) *
      (light.isNight ? 0.6 : 1.0);
    if (Math.random() < this.plantSpawnRate * spawnMult && this.plants.length < this.maxPlants) {
      this.spawnPlant(null, null, null, false);
    }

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
    } else {
      for (let i = 0; i < this.pollenMotes.length; i++) {
        const m = this.pollenMotes[i];
        m.x += m.vx;
        m.y += m.vy + Math.sin(this.tick * 0.03 + m.phase) * 0.08;
        if (m.x > this.baseWidth) m.x = 0;
        if (m.y < 0) m.y = this.baseHeight;
        if (m.y > this.baseHeight) m.y = 0;
      }
    }

    if (this.rainIntensity > 0.2 && particles && Math.random() < 0.28 * this.rainIntensity && this.ponds.length > 0) {
      const pond = this.ponds[Math.floor(Math.random() * this.ponds.length)];
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * pond.radius * 0.65;
      particles.emitRing(
        pond.x + Math.cos(a) * d,
        pond.y + Math.sin(a) * d,
        'rgba(186, 230, 253, 0.42)',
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
    if (index > -1) this.plants.splice(index, 1);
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
    // 1. 铺满有机生态土壤纹理
    if (this._groundTile && ctx.createPattern) {
      if (!this._groundPattern) {
        this._groundPattern = ctx.createPattern(this._groundTile, 'repeat');
      }
      if (this._groundPattern && viewport) {
        ctx.fillStyle = this._groundPattern;
        ctx.fillRect(
          viewport.minX,
          viewport.minY,
          viewport.maxX - viewport.minX,
          viewport.maxY - viewport.minY
        );
      }
    }

    // 2. 草甸/森林植被色块柔化层
    if (ctx.createRadialGradient) {
      for (let i = 0; i < this.biomePatches.length; i++) {
        const bp = this.biomePatches[i];
        if (viewport && (bp.x + bp.r < viewport.minX || bp.x - bp.r > viewport.maxX ||
            bp.y + bp.r < viewport.minY || bp.y - bp.r > viewport.maxY)) {
          continue;
        }
        const grad = ctx.createRadialGradient(bp.x, bp.y, bp.r * 0.1, bp.x, bp.y, bp.r);
        grad.addColorStop(0, bp.isLush ? 'rgba(22, 78, 54, 0.22)' : 'rgba(54, 48, 36, 0.16)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 极淡的世界生态边界线
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 14]);
    ctx.strokeRect(
      this.viewBounds.minX,
      this.viewBounds.minY,
      this.viewBounds.maxX - this.viewBounds.minX,
      this.viewBounds.maxY - this.viewBounds.minY
    );
    ctx.setLineDash([]);
    ctx.restore();

    for (let i = 0; i < this.ponds.length; i++) {
      const p = this.ponds[i];
      if (viewport && (p.x + p.radius * 1.45 < viewport.minX || p.x - p.radius * 1.45 > viewport.maxX ||
          p.y + p.radius * 1.45 < viewport.minY || p.y - p.radius * 1.45 > viewport.maxY)) continue;
      p.draw(ctx, this.tick, this.rainIntensity);
    }

    for (let i = 0; i < this.bushes.length; i++) {
      const b = this.bushes[i];
      if (viewport && (b.x + b.radius < viewport.minX || b.x - b.radius > viewport.maxX ||
          b.y + b.radius < viewport.minY || b.y - b.radius > viewport.maxY)) continue;
      b.draw(ctx, this.tick);
    }

    for (let i = 0; i < this.nutrientSpots.length; i++) {
      this.nutrientSpots[i].draw(ctx);
    }

    for (let i = 0; i < this.scorchMarks.length; i++) {
      const s = this.scorchMarks[i];
      if (viewport && (s.x + s.radius < viewport.minX || s.x - s.radius > viewport.maxX ||
          s.y + s.radius < viewport.minY || s.y - s.radius > viewport.maxY)) continue;
      const alpha = (s.life / s.maxLife) * 0.52;
      ctx.save();
      if (ctx.createRadialGradient) {
        const g = ctx.createRadialGradient(s.x, s.y, s.radius * 0.15, s.x, s.y, s.radius);
        g.addColorStop(0, `rgba(12, 10, 9, ${alpha.toFixed(2)})`);
        g.addColorStop(0.65, `rgba(69, 26, 3, ${(alpha * 0.6).toFixed(2)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = `rgba(12, 10, 9, ${alpha.toFixed(2)})`;
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < this.rocks.length; i++) {
      const r = this.rocks[i];
      if (viewport && (r.x + r.radius < viewport.minX || r.x - r.radius > viewport.maxX ||
          r.y + r.radius < viewport.minY || r.y - r.radius > viewport.maxY)) continue;
      r.draw(ctx);
    }
  }

  draw(ctx, viewport = null) {
    for (let i = 0; i < this.plants.length; i++) {
      const plant = this.plants[i];
      if (viewport && (plant.x + 14 < viewport.minX || plant.x - 14 > viewport.maxX ||
          plant.y + 14 < viewport.minY || plant.y - 14 > viewport.maxY)) continue;
      plant.draw(ctx, this.tick);
    }
  }

  drawCanopies(ctx, viewport = null) {
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      if (viewport && (t.x + t.canopyRadius + 16 < viewport.minX || t.x - t.canopyRadius - 16 > viewport.maxX ||
          t.y + t.canopyRadius + 16 < viewport.minY || t.y - t.canopyRadius - 16 > viewport.maxY)) continue;
      t.draw(ctx, this.tick);
    }

    const light = this.getLightInfo();
    if (light.isNight || light.phase === 'dusk' || light.phase === 'dawn') {
      const factor = light.isNight ? 1 : 0.45;
      ctx.save();
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        if (viewport && (f.x < viewport.minX || f.x > viewport.maxX ||
            f.y < viewport.minY || f.y > viewport.maxY)) continue;
        const glow = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.tick * 0.1 + f.phase))) * factor;
        // 发光光晕
        if (ctx.createRadialGradient) {
          const g = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, 8 * glow);
          g.addColorStop(0, `rgba(217, 249, 157, ${(glow * 0.9).toFixed(2)})`);
          g.addColorStop(1, 'rgba(190, 242, 100, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 8 * glow, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(236, 252, 203, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // 白昼飘浮的花粉与微尘
      ctx.save();
      for (let i = 0; i < this.pollenMotes.length; i++) {
        const m = this.pollenMotes[i];
        if (viewport && (m.x < viewport.minX || m.x > viewport.maxX ||
            m.y < viewport.minY || m.y > viewport.maxY)) continue;
        const alpha = 0.16 + 0.12 * Math.sin(this.tick * 0.04 + m.phase);
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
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

    if (this.weather === 'drought') {
      ctx.save();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.06)';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    if (this.rainIntensity > 0.05) {
      ctx.save();
      ctx.strokeStyle = `rgba(186, 230, 253, ${(0.24 * this.rainIntensity).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      const dropCount = Math.floor(110 * this.rainIntensity);
      ctx.beginPath();
      for (let i = 0; i < dropCount; i++) {
        const rx = ((i * 197 + this.tick * 8) % (canvasWidth + 100)) - 50;
        const ry = ((i * 313 + this.tick * 21) % (canvasHeight + 60)) - 30;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 18);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 柔和暗角光学晕影（增加镜头氛围感）
    if (ctx.createRadialGradient) {
      ctx.save();
      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      const outerR = Math.hypot(cx, cy);
      const vig = ctx.createRadialGradient(cx, cy, outerR * 0.52, cx, cy, outerR);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(3, 7, 18, 0.36)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }
  }

  getPlantCount() {
    return this.plants.length;
  }
}
