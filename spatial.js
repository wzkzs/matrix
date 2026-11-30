// ==================== 空间索引、粒子特效与生态统计 ====================

/**
 * 轻量级空间哈希网格 - 加速邻域查询、植物搜索与捕食检测
 */
class SpatialGrid {
  constructor(cellSize = 110) {
    this.cellSize = cellSize;
    this.cells = new Map();
  }

  clear() {
    this.cells.clear();
  }

  _key(col, row) {
    return `${row},${col}`;
  }

  insert(item) {
    const col = Math.floor(item.x / this.cellSize);
    const row = Math.floor(item.y / this.cellSize);
    const key = this._key(col, row);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = [];
      this.cells.set(key, bucket);
    }
    bucket.push(item);
  }

  insertAll(items) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item && item.isAlive !== false) {
        this.insert(item);
      }
    }
  }

  /**
   * 查询半径内的对象
   */
  queryRadius(x, y, radius, filter = null) {
    const results = [];
    const rSq = radius * radius;
    const minCol = Math.floor((x - radius) / this.cellSize);
    const maxCol = Math.floor((x + radius) / this.cellSize);
    const minRow = Math.floor((y - radius) / this.cellSize);
    const maxRow = Math.floor((y + radius) / this.cellSize);

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const bucket = this.cells.get(this._key(col, row));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (filter && !filter(item)) continue;
          const dx = item.x - x;
          const dy = item.y - y;
          if (dx * dx + dy * dy <= rSq) {
            results.push(item);
          }
        }
      }
    }
    return results;
  }

  /**
   * 查找半径内最近的对象
   */
  findNearest(x, y, maxRadius, filter = null) {
    let nearest = null;
    let minDistSq = maxRadius * maxRadius;
    const minCol = Math.floor((x - maxRadius) / this.cellSize);
    const maxCol = Math.floor((x + maxRadius) / this.cellSize);
    const minRow = Math.floor((y - maxRadius) / this.cellSize);
    const maxRow = Math.floor((y + maxRadius) / this.cellSize);

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const bucket = this.cells.get(this._key(col, row));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (filter && !filter(item)) continue;
          const dx = item.x - x;
          const dy = item.y - y;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDistSq) {
            minDistSq = distSq;
            nearest = item;
          }
        }
      }
    }
    return nearest;
  }
}

/**
 * 粒子特效系统 - 用于繁殖爱心、进食碎屑、水波纹、鸣叫波纹、突袭残影等
 */
class ParticleSystem {
  constructor(maxParticles = CONFIG.MAX_PARTICLES) {
    this.particles = [];
    this.maxParticles = maxParticles;
  }

  clear() {
    this.particles = [];
  }

  _push(p) {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  emitRing(x, y, color = 'rgba(255,255,255,0.5)', maxRadius = 26, life = 24, lineWidth = 1.5) {
    this._push({
      kind: 'ring',
      x, y,
      radius: 3,
      maxRadius,
      color,
      lineWidth,
      life,
      maxLife: life
    });
  }

  emitSpark(x, y, color = '#4ecdc4', count = 4, speed = 1.5, size = 2.2, life = 22) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this._push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: size * (0.7 + Math.random() * 0.6),
        color,
        life: Math.floor(life * (0.8 + Math.random() * 0.4)),
        maxLife: life
      });
    }
  }

  emitHeart(x, y) {
    this._push({
      kind: 'heart',
      x, y: y - 6,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.45,
      size: 6,
      life: 45,
      maxLife: 45
    });
  }

  emitSymbol(x, y, text, color = '#cbd5e1', life = 40) {
    this._push({
      kind: 'text',
      x, y: y - 8,
      vx: (Math.random() - 0.5) * 0.2,
      vy: -0.35,
      text,
      color,
      life,
      maxLife: life
    });
  }

  emitAfterimage(x, y, radius, color = 'rgba(220, 60, 60, 0.35)') {
    this._push({
      kind: 'afterimage',
      x, y,
      radius,
      color,
      life: 12,
      maxLife: 12
    });
  }

  update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life--;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'spark' || p.kind === 'heart' || p.kind === 'text') {
        p.x += p.vx;
        p.y += p.vy;
        if (p.kind === 'spark') {
          p.vx *= 0.94;
          p.vy *= 0.94;
        }
      } else if (p.kind === 'ring') {
        const progress = 1 - p.life / p.maxLife;
        p.radius = 3 + (p.maxRadius - 3) * progress;
      }
    }
  }

  draw(ctx, viewBounds = null) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (viewBounds) {
        if (p.x < viewBounds.minX - 40 || p.x > viewBounds.maxX + 40 ||
            p.y < viewBounds.minY - 40 || p.y > viewBounds.maxY + 40) {
          continue;
        }
      }

      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.lineWidth;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'afterimage') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'heart') {
        ctx.fillStyle = '#ff6b81';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('❤', p.x, p.y);
      } else if (p.kind === 'text') {
        ctx.fillStyle = p.color;
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
      }

      ctx.restore();
    }
  }
}

/**
 * 生态统计与进化历史追踪器
 */
class StatsTracker {
  constructor(maxSamples = 120, sampleInterval = 30) {
    this.maxSamples = maxSamples;
    this.sampleInterval = sampleInterval;
    this.samples = [];
    this.tickCounter = 0;
    this.latestSummary = null;
  }

  reset() {
    this.samples = [];
    this.tickCounter = 0;
    this.latestSummary = null;
  }

  record(tick, creatures, plantsCount, maxGeneration) {
    this.tickCounter++;
    if (this.tickCounter < this.sampleInterval && this.samples.length > 0) {
      return false;
    }
    this.tickCounter = 0;

    const counts = { ant: 0, bird: 0, anteater: 0, snake: 0, hawk: 0 };
    const geneSums = {
      ant: { speed: 0, perception: 0, size: 0 },
      bird: { speed: 0, perception: 0, size: 0 },
      anteater: { speed: 0, perception: 0, size: 0 },
      snake: { speed: 0, perception: 0, size: 0 },
      hawk: { speed: 0, perception: 0, size: 0 }
    };

    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.isAlive || !counts.hasOwnProperty(c.type)) continue;
      counts[c.type]++;
      geneSums[c.type].speed += c.gene.speed;
      geneSums[c.type].perception += c.gene.perception;
      geneSums[c.type].size += c.gene.size;
    }

    const avgGenes = {};
    for (const type of Object.keys(counts)) {
      const n = counts[type];
      if (n > 0) {
        avgGenes[type] = {
          speed: geneSums[type].speed / n,
          perception: geneSums[type].perception / n,
          size: geneSums[type].size / n
        };
      } else {
        avgGenes[type] = { ...SPECIES[type].baseGene };
      }
    }

    const sample = {
      tick,
      ant: counts.ant,
      bird: counts.bird,
      anteater: counts.anteater,
      snake: counts.snake,
      hawk: counts.hawk,
      plant: plantsCount,
      maxGen: maxGeneration,
      avgGenes
    };

    this.samples.push(sample);
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
    this.latestSummary = sample;
    return true;
  }
}
