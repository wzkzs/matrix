// ==================== 蚂蚁类与蚁巢类 ====================
// 支持多通道信息素（food/home/alarm）、工蚁/兵蚁分工、巢穴基因进化与分巢迁徙

class Ant extends Creature {
  constructor(x, y, nestX, nestY, gene = null, caste = 'worker', colonyColor = null, colonyId = 1) {
    super(x, y, 'ant', gene);

    this.nestX = nestX;
    this.nestY = nestY;
    this.colonyId = colonyId;
    this.colonyColor = colonyColor || this.color;
    this.caste = caste; // 'worker' | 'soldier'

    if (this.caste === 'soldier') {
      this.baseSize *= 1.32;
      this.size = this.baseSize;
      this.maxHp = Math.round(this.maxHp * 2.3);
      this.hp = this.maxHp;
    }

    this.hasFood = false;
    this.carriedEnergy = 0;
    this.fleeTimer = 0;
    this.biteCooldown = 0;
    this.isInsideNest = false;
    this.stayInNestTimer = 0;
    this.stepsAwayFromNest = 0;
    this.walkPhase = Math.random() * Math.PI * 2;
  }

  getSizeDivisor() {
    return 1;
  }

  update(world, pheromoneGrid, predators = [], neighbors = [], nest = null, particles = null) {
    if (!this.isAlive) return;

    this.updateLifecycle();
    if (this.biteCooldown > 0) this.biteCooldown--;

    // 巢内休整
    if (this.isInsideNest) {
      if (this.stayInNestTimer > 0) {
        this.stayInNestTimer--;
        this.stateLabel = '巢内休整';
        return;
      } else {
        this.leaveNest();
        return;
      }
    }

    this.updateReproductionTimers();

    // 检测附近天敌
    const nearbyPredator = this.findNearbyPredator(predators);
    const alarmHere = pheromoneGrid.getStrength(this.x, this.y, 'alarm');

    if (this.caste === 'soldier') {
      this.updateSoldier(world, pheromoneGrid, nearbyPredator, alarmHere, neighbors, particles);
    } else {
      this.updateWorker(world, pheromoneGrid, nearbyPredator, alarmHere, neighbors, nest, particles);
    }

    // 蚂蚁间分离 + 地形绕行
    if (neighbors && neighbors.length > 0) {
      this.separate(neighbors);
    }
    this.avoidObstacles(world, 2.2);

    this.moveAnt();
    this.depositPheromone(pheromoneGrid);

    const speedRatio = this.caste === 'soldier' ? 1.15 : 1.0;
    this.consumeEnergy(speedRatio, 0.004, 0.009);

    // 到达蚁巢检测（携带食物回巢 或 巢中有余粮且自身极度饥饿时回巢进食）
    const canEatAtNest = nest && nest.foodStored >= 0.5;
    if (this.hasFood || (canEatAtNest && this.energy < CONFIG.INITIAL_ENERGY * 0.28)) {
      this.checkNestArrival(nest, particles);
    }

    if (!this.hasFood && this.fleeTimer === 0) {
      this.checkFoodPickup(world, particles);
    }
  }

  updateWorker(world, pheromoneGrid, nearbyPredator, alarmHere, neighbors, nest, particles) {
    if (nearbyPredator) {
      this.fleeFrom(nearbyPredator, 0.35);
      this.fleeTimer = 35;
      this.stateLabel = '惊慌逃避';
      // 释放警报信息素，召唤兵蚁并警示同伴
      pheromoneGrid.deposit(this.x, this.y, 48, 'alarm');
      if (particles && Math.random() < 0.2) {
        particles.emitRing(this.x, this.y, 'rgba(255, 77, 79, 0.55)', 18, 16, 1.2);
      }
      return;
    }

    // 遇到敌对蚁巢兵蚁时回避
    if (neighbors && neighbors.length > 0) {
      for (let i = 0; i < neighbors.length; i++) {
        const other = neighbors[i];
        if (other.colonyId !== this.colonyId && other.caste === 'soldier' && !other.isInsideNest) {
          this.fleeFrom(other, 0.4);
          this.fleeTimer = 18;
          this.stateLabel = '躲避敌蚁';
          pheromoneGrid.deposit(this.x, this.y, 26, 'alarm');
          return;
        }
      }
    }

    if (this.fleeTimer > 0) {
      this.fleeTimer--;
      this.stateLabel = '警戒躲避';
      return;
    }

    if (this.hasFood) {
      this.stateLabel = '携食回巢';
      this.returnToNest(pheromoneGrid);
      return;
    }

    // 仅当蚁巢有储粮时才低能量回巢补给，避免空巢死循环
    if (this.energy < CONFIG.INITIAL_ENERGY * 0.26 && nest && nest.foodStored >= 0.5) {
      this.stateLabel = '回巢觅食';
      this.returnToNest(pheromoneGrid);
      return;
    }

    // 感知到强烈警报信息素时暂时避开危险区
    if (alarmHere > 35) {
      const strongAlarm = pheromoneGrid.getStrongestDirection(this.x, this.y, 2, 'alarm');
      if (strongAlarm) {
        this.fleeFrom(strongAlarm, 0.4);
        this.stateLabel = '避开危险';
        return;
      }
    }

    this.stateLabel = '寻觅食物';
    this.searchForFood(world, pheromoneGrid);
  }

  updateSoldier(world, pheromoneGrid, nearbyPredator, alarmHere, neighbors, particles) {
    if (nearbyPredator) {
      this.stateLabel = '御敌撕咬';
      this.moveTowards(nearbyPredator.x, nearbyPredator.y, 0.35);
      const dist = this.distanceTo(nearbyPredator);
      if (dist <= this.size + (nearbyPredator.size || 8) + 6 && this.biteCooldown === 0) {
        this.biteCooldown = 36;
        // 兵蚁蜇咬可驱赶食蚁兽并伤害俯冲的鸟类，但不会秒杀大型食蚁兽
        const dmg = nearbyPredator.type === 'anteater'
          ? 1.5
          : Math.round(5 + this.gene.size * 2);
        nearbyPredator.takeDamage(dmg, particles);
        if (nearbyPredator.registerAntBite) {
          nearbyPredator.registerAntBite(this);
        }
        pheromoneGrid.deposit(this.x, this.y, 55, 'alarm');
      }
      return;
    }

    // 跨蚁巢领地交锋：不同种群蚂蚁在争抢资源或边境相遇时交战
    if (neighbors && neighbors.length > 0) {
      let rival = null;
      let minDist = this.getEffectivePerception() * 0.75;
      for (let i = 0; i < neighbors.length; i++) {
        const other = neighbors[i];
        if (!other.isAlive || other.isInsideNest || other.colonyId === this.colonyId) continue;
        const d = this.distanceTo(other);
        if (d < minDist) {
          minDist = d;
          rival = other;
        }
      }
      if (rival) {
        this.stateLabel = '领地争锋';
        this.moveTowards(rival.x, rival.y, 0.35);
        if (minDist <= this.size + rival.size + 4 && this.biteCooldown === 0) {
          this.biteCooldown = 26;
          const killed = rival.takeDamage(6 + this.gene.size * 2, particles);
          if (killed) this.kills++;
          pheromoneGrid.deposit(this.x, this.y, 35, 'alarm');
        }
        return;
      }
    }

    // 响应警报信息素支援
    const alarmDir = pheromoneGrid.getStrongestDirection(this.x, this.y, 3, 'alarm');
    if (alarmDir && alarmDir.strength > 6) {
      this.stateLabel = '支援警报';
      this.moveTowards(alarmDir.x, alarmDir.y, 0.3);
      return;
    }

    // 携带食物也顺便回巢
    if (this.hasFood) {
      this.stateLabel = '搬运回巢';
      this.returnToNest(pheromoneGrid);
      return;
    }

    // 巡逻蚁巢周边半径 ~170px
    const distToNest = Math.hypot(this.x - this.nestX, this.y - this.nestY);
    if (distToNest > 180) {
      this.stateLabel = '巡逻归巢';
      this.moveTowards(this.nestX, this.nestY, 0.18);
    } else {
      this.stateLabel = '巡逻警戒';
      this.wander(0.45);
    }
  }

  leaveNest() {
    this.isInsideNest = false;
    this.stepsAwayFromNest = 0;
    const angle = Math.random() * Math.PI * 2;
    this.x = this.nestX + Math.cos(angle) * 20;
    this.y = this.nestY + Math.sin(angle) * 20;
    this.vx = Math.cos(angle);
    this.vy = Math.sin(angle);
  }

  separate(neighbors) {
    const separationRadius = this.size * 2.4;
    let sumX = 0;
    let sumY = 0;
    let count = 0;

    for (let i = 0; i < neighbors.length; i++) {
      const neighbor = neighbors[i];
      if (neighbor === this || !neighbor.isAlive || neighbor.isInsideNest) continue;

      const dx = this.x - neighbor.x;
      const dy = this.y - neighbor.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < separationRadius * separationRadius) {
        const dist = Math.sqrt(distSq);
        if (dist < 1.0) {
          const angle = Math.random() * Math.PI * 2;
          sumX += Math.cos(angle) * 6;
          sumY += Math.sin(angle) * 6;
        } else {
          const force = Math.pow((separationRadius - dist) / separationRadius, 2);
          sumX += (dx / dist) * force * 4;
          sumY += (dy / dist) * force * 4;
        }
        count++;
      }
    }

    if (count > 0) {
      this.vx += (sumX / count) * 2.4;
      this.vy += (sumY / count) * 2.4;
      if (count > 3) {
        const jitterAngle = Math.random() * Math.PI * 2;
        this.vx += Math.cos(jitterAngle) * 0.6;
        this.vy += Math.sin(jitterAngle) * 0.6;
      }
      this.normalizeVelocity();
    }
  }

  moveAnt() {
    const speedMag = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speedMag < 0.1) {
      const randomAngle = Math.random() * Math.PI * 2;
      this.vx = Math.cos(randomAngle);
      this.vy = Math.sin(randomAngle);
    }
    const speedMult = this.fleeTimer > 0 ? 1.25 : this.caste === 'soldier' ? 1.08 : 1.0;
    this.move(speedMult);
    this.stepsAwayFromNest++;
    this.walkPhase += 0.35 * this.gene.speed;
  }

  searchForFood(world, pheromoneGrid) {
    const nearestPlant = world.getNearestPlant(this.x, this.y, this.gene.perception);
    if (nearestPlant) {
      this.stateLabel = '采集食物';
      this.moveTowards(nearestPlant.x, nearestPlant.y, 0.28);
      return;
    }

    // 夜晚适当收缩探索半径
    const light = world.getLightInfo ? world.getLightInfo() : null;
    const maxExplore = light && light.isNight ? 360 : 650;
    const distToNest = Math.hypot(this.x - this.nestX, this.y - this.nestY);
    if (distToNest > maxExplore) {
      this.moveTowards(this.nestX, this.nestY, 0.15);
      return;
    }

    this.followPheromone(pheromoneGrid);
  }

  followPheromone(pheromoneGrid) {
    const toNestDist = Math.hypot(this.nestX - this.x, this.nestY - this.y);
    if (toNestDist < 70) {
      this.wander(0.45);
      return;
    }

    const selected = pheromoneGrid.selectDirectionProbabilistic(
      this.x, this.y, this.vx, this.vy, 2, 2, 'food'
    );

    if (selected) {
      this.stateLabel = '循味追踪';
      const dx = selected.x - this.x;
      const dy = selected.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0) {
        const w = 0.52;
        this.vx = this.vx * (1 - w) + (dx / dist) * w;
        this.vy = this.vy * (1 - w) + (dy / dist) * w;
        this.normalizeVelocity();
      }
    } else {
      this.wander(0.5);
    }
  }

  depositPheromone(pheromoneGrid) {
    const distToNest = Math.hypot(this.x - this.nestX, this.y - this.nestY);
    if (distToNest <= 28) return;

    if (this.hasFood) {
      pheromoneGrid.deposit(this.x, this.y, CONFIG.PHEROMONE_DEPOSIT * 2.2, 'food');
    } else if (this.caste === 'worker' && this.stepsAwayFromNest < 220) {
      // 探索期释放微弱归巢线索，帮助绕石回巢
      const fade = Math.max(0.2, 1 - this.stepsAwayFromNest / 240);
      pheromoneGrid.deposit(this.x, this.y, 4.5 * fade, 'home');
    }
  }

  returnToNest(pheromoneGrid = null) {
    // 优先朝蚁巢方向，同时略微参考 home 信息素绕过障碍
    this.moveTowards(this.nestX, this.nestY, 0.24);
    if (pheromoneGrid && Math.random() < 0.35) {
      const homeHint = pheromoneGrid.getStrongestDirection(this.x, this.y, 2, 'home');
      if (homeHint) {
        const dHome = Math.hypot(homeHint.x - this.nestX, homeHint.y - this.nestY);
        const dSelf = Math.hypot(this.x - this.nestX, this.y - this.nestY);
        if (dHome < dSelf) {
          this.moveTowards(homeHint.x, homeHint.y, 0.14);
        }
      }
    }
  }

  checkNestArrival(nest = null, particles = null) {
    const dist = Math.hypot(this.nestX - this.x, this.nestY - this.y);
    if (dist < 18) {
      if (this.hasFood) {
        const gain = this.carriedEnergy || CONFIG.FOOD_ENERGY * 0.55;
        this.hasFood = false;
        this.carriedEnergy = 0;
        this.energy = Math.min(CONFIG.INITIAL_ENERGY * 1.4, this.energy + gain * 0.7);
        this.foodEaten++;
        if (nest) {
          nest.storeFood(1, this.gene);
        }
        if (particles) {
          particles.emitSpark(this.nestX, this.nestY, '#4ecdc4', 3, 0.9, 1.8, 16);
        }
        this.isInsideNest = true;
        this.stayInNestTimer = 35;
        return true;
      } else if (nest && nest.consumeFoodForWorker()) {
        this.energy = Math.min(CONFIG.INITIAL_ENERGY, this.energy + CONFIG.FOOD_ENERGY * 0.75);
        this.isInsideNest = true;
        this.stayInNestTimer = 45;
        return true;
      }
    }
    return false;
  }

  checkFoodPickup(world, particles = null) {
    const nearestPlant = world.getNearestPlant(this.x, this.y, this.size + 8);
    if (nearestPlant && nearestPlant.isEdible()) {
      const bite = nearestPlant.takeBite();
      this.hasFood = true;
      this.carriedEnergy = bite.energy;
      this.vx = -this.vx;
      this.vy = -this.vy;
      if (particles) {
        particles.emitSpark(nearestPlant.x, nearestPlant.y, nearestPlant.color, 3, 1.0, 1.8, 15);
      }
    }
  }

  findNearbyPredator(predators) {
    return this.findNearest(predators, this.gene.perception,
      p => SPECIES.ant.predators.includes(p.type));
  }

  canReproduce() {
    return false;
  }

  reproduce() {
    return null;
  }

  draw(ctx) {
    if (!this.isAlive || this.isInsideNest) return;

    ctx.save();
    ctx.translate(this.x, this.y);

    const angle = Math.atan2(this.vy, this.vx);
    ctx.rotate(angle);

    const s = this.size;
    const bodyColor = this.colonyColor || this.color;

    // 地面柔影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.1, s * 0.25, s * 1.9, s * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    // 两段式关节动画步态腿
    const legSwing = Math.sin(this.walkPhase) * s * 0.35;
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = Math.max(0.9, s * 0.22);
    ctx.lineCap = 'round';
    const pairs = [
      { bx: s * 0.45, fx: s * 0.95, span: s * 1.15, phase: legSwing },
      { bx: 0, fx: -s * 0.05, span: s * 1.25, phase: -legSwing },
      { bx: -s * 0.45, fx: -s * 1.05, span: s * 1.15, phase: legSwing }
    ];
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      // 左侧腿
      ctx.beginPath();
      ctx.moveTo(p.bx, 0);
      ctx.lineTo(p.bx + p.phase * 0.4, -p.span * 0.55);
      ctx.lineTo(p.fx + p.phase, -p.span);
      ctx.stroke();
      // 右侧腿
      ctx.beginPath();
      ctx.moveTo(p.bx, 0);
      ctx.lineTo(p.bx - p.phase * 0.4, p.span * 0.55);
      ctx.lineTo(p.fx - p.phase, p.span);
      ctx.stroke();
    }

    // 腹部（水滴状甲壳 + 光泽）
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(-s * 1.25, 0, s * 1.08, s * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-s * 1.15, -s * 0.22, s * 0.55, s * 0.24, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 胸部（兵蚁有暗红护甲背纹）
    ctx.fillStyle = this.caste === 'soldier' ? '#991b1b' : bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.78, s * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();

    // 头部
    ctx.fillStyle = bodyColor;
    const headR = this.caste === 'soldier' ? s * 0.85 : s * 0.68;
    ctx.beginPath();
    ctx.ellipse(s * 1.15, 0, headR * 1.05, headR * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 复眼
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 1.32, -headR * 0.45, Math.max(0.7, s * 0.16), 0, Math.PI * 2);
    ctx.arc(s * 1.32, headR * 0.45, Math.max(0.7, s * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // 兵蚁大颚
    if (this.caste === 'soldier') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s * 1.75, -s * 0.35);
      ctx.quadraticCurveTo(s * 2.35, -s * 0.45, s * 2.5, -s * 0.1);
      ctx.moveTo(s * 1.75, s * 0.35);
      ctx.quadraticCurveTo(s * 2.35, s * 0.45, s * 2.5, s * 0.1);
      ctx.stroke();
    }

    // 携带发光蜜露/食物颗粒
    if (this.hasFood) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.beginPath();
      ctx.arc(s * 2.05, 0, s * 0.88, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.arc(s * 2.05, 0, s * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ccfbf1';
      ctx.beginPath();
      ctx.arc(s * 1.92, -s * 0.16, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 折线触角
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(s * 1.5, -s * 0.26);
    ctx.lineTo(s * 1.9, -s * 0.62);
    ctx.lineTo(s * 2.25, -s * 0.72);
    ctx.moveTo(s * 1.5, s * 0.26);
    ctx.lineTo(s * 1.9, s * 0.62);
    ctx.lineTo(s * 2.25, s * 0.72);
    ctx.stroke();

    ctx.restore();
  }
}

// ==================== 蚁巢类 ====================

let NEXT_NEST_ID = 1;
const COLONY_PALETTE = ['#D97724', '#C2410C', '#EAB308', '#B45309', '#DC2626', '#A16207'];

class AntNest {
  constructor(x, y, colonyGene = null, generation = 0, colonyColor = null) {
    this.id = NEXT_NEST_ID++;
    this.x = x;
    this.y = y;
    this.foodStored = 4; // 初始少量储粮支持起步
    this.size = 16;
    this.color = '#654321';
    this.colonyColor = colonyColor || COLONY_PALETTE[(this.id - 1) % COLONY_PALETTE.length];
    this.colonyGene = colonyGene ? { ...colonyGene } : GeneUtils.createDefaultGene('ant');
    this.generation = generation;

    this.maxAnts = 55;
    this.spawnCooldown = 0;
    this.spawnInterval = 52;
    this.swarmCooldown = 400;
    this.antCount = 0;
    this.totalAntsInColony = 0;
    this.foodDeliveredTotal = 0;
    this.alarmLevel = 0;
  }

  update(ants, pheromoneGrid = null, world = null, existingNests = [], particles = null) {
    const colonyAnts = [];
    let insideCount = 0;

    for (let i = 0; i < ants.length; i++) {
      const ant = ants[i];
      if (!ant.isAlive) continue;
      if (ant.nestX === this.x && ant.nestY === this.y) {
        colonyAnts.push(ant);
        if (ant.isInsideNest) insideCount++;
      }
    }

    this.antCount = insideCount;
    this.totalAntsInColony = colonyAnts.length;

    // 监测蚁巢附近的警报信息素
    if (pheromoneGrid) {
      const alarmHere = pheromoneGrid.getStrength(this.x, this.y, 'alarm');
      this.alarmLevel = Math.min(1, alarmHere / 80);
    }

    if (this.spawnCooldown > 0) this.spawnCooldown--;
    if (this.swarmCooldown > 0) this.swarmCooldown--;

    // 动态调整巢穴大小
    this.size = 15 + Math.min(8, Math.floor(this.foodStored * 0.25));

    let spawnedAnt = null;
    const spawnCost = colonyAnts.length < 10 ? 1 : 2;
    if (this.foodStored >= spawnCost && colonyAnts.length < this.maxAnts && this.spawnCooldown === 0) {
      spawnedAnt = this.spawnAnt(colonyAnts, spawnCost);
    }

    // 繁盛蚁巢会分群迁徙建立子巢
    let newNest = null;
    if (
      world &&
      colonyAnts.length >= 26 &&
      this.foodStored >= 16 &&
      existingNests.length < 7 &&
      this.swarmCooldown === 0
    ) {
      newNest = this.trySwarmNewNest(world, existingNests, particles);
    }

    return { spawnedAnt, newNest };
  }

  canSpawnAnt(ants) {
    const nestAnts = ants.filter(ant =>
      ant.nestX === this.x && ant.nestY === this.y && ant.isAlive
    );
    return this.foodStored >= 2 && nestAnts.length < this.maxAnts && this.spawnCooldown === 0;
  }

  spawnAnt(colonyAnts = [], cost = 2) {
    this.foodStored = Math.max(0, this.foodStored - cost);
    this.spawnCooldown = this.spawnInterval;

    // 根据警报状态与当前兵蚁比例决定孵化工蚁还是兵蚁
    const soldierCount = colonyAnts.filter(a => a.caste === 'soldier').length;
    const soldierRatio = colonyAnts.length > 0 ? soldierCount / colonyAnts.length : 0;
    const targetSoldierRatio = this.alarmLevel > 0.25 ? 0.34 : 0.18;
    const caste = (soldierRatio < targetSoldierRatio && Math.random() < 0.65) ? 'soldier' : 'worker';

    const childGene = GeneUtils.mutate(this.colonyGene);
    const angle = Math.random() * Math.PI * 2;
    const distance = this.size + 5;
    const spawnX = this.x + Math.cos(angle) * distance;
    const spawnY = this.y + Math.sin(angle) * distance;

    const ant = new Ant(spawnX, spawnY, this.x, this.y, childGene, caste, this.colonyColor, this.id);
    ant.generation = this.generation + 1;
    ant.resetAsJuvenile();
    return ant;
  }

  trySwarmNewNest(world, existingNests, particles = null) {
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 300 + Math.random() * 220;
      const nx = this.x + Math.cos(a) * dist;
      const ny = this.y + Math.sin(a) * dist;

      if (!world.isInBounds(nx, ny, 80)) continue;
      if (world.isInWater(nx, ny, 25) || world.isInsideRock(nx, ny, 25)) continue;
      const tooClose = existingNests.some(n => Math.hypot(n.x - nx, n.y - ny) < 220);
      if (tooClose) continue;

      this.foodStored -= 8;
      this.swarmCooldown = 1400;
      const childNest = new AntNest(
        nx,
        ny,
        GeneUtils.mutate(this.colonyGene),
        this.generation + 1,
        shiftHexHue(this.colonyColor, (Math.random() - 0.5) * 30, 0)
      );
      childNest.foodStored = 6;
      if (particles) {
        particles.emitRing(nx, ny, this.colonyColor, 36, 32, 2);
        particles.emitHeart(nx, ny);
      }
      return childNest;
    }
    this.swarmCooldown = 200;
    return null;
  }

  /**
   * 携食归来时存储食物，并让成功觅食者的基因微调蚁群基因池（实现蚁群进化）
   */
  storeFood(amount = 1, foragerGene = null) {
    this.foodStored += amount;
    this.foodDeliveredTotal += amount;
    if (foragerGene) {
      const alpha = 0.14;
      this.colonyGene.speed = this.colonyGene.speed * (1 - alpha) + foragerGene.speed * alpha;
      this.colonyGene.perception = this.colonyGene.perception * (1 - alpha) + foragerGene.perception * alpha;
      this.colonyGene.size = this.colonyGene.size * (1 - alpha) + foragerGene.size * alpha;
    }
  }

  consumeFoodForWorker() {
    if (this.foodStored >= 0.5) {
      this.foodStored = Math.max(0, this.foodStored - 0.5);
      return true;
    }
    return false;
  }

  stealFood(amount = 1) {
    // 保留蚁后核心最低2份应急储粮，防止被彻底掏空灭巢
    const stealable = Math.max(0, this.foodStored - 2);
    const stolen = Math.min(amount, stealable);
    this.foodStored -= stolen;
    return stolen;
  }

  draw(ctx) {
    ctx.save();
    const s = this.size;

    // 警戒圈脉冲
    if (this.alarmLevel > 0.15) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${(this.alarmLevel * 0.65).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, s + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 柔和地面土坡阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(this.x + 4, this.y + 6, s * 1.38, s * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();

    // 立体渐变蚁丘外坡
    if (ctx.createRadialGradient) {
      const moundGrad = ctx.createRadialGradient(this.x - s * 0.25, this.y - s * 0.3, s * 0.2, this.x, this.y, s * 1.28);
      moundGrad.addColorStop(0, '#8d5b32');
      moundGrad.addColorStop(0.55, '#6b4222');
      moundGrad.addColorStop(1, '#3b2313');
      ctx.fillStyle = moundGrad;
    } else {
      ctx.fillStyle = '#6b4222';
    }
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 1, s * 1.25, s * 1.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // 火山口形蚁丘顶脊
    ctx.fillStyle = '#7c4d27';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y - s * 0.1, s * 0.72, s * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // 深邃巢穴洞口
    ctx.fillStyle = '#0c0a09';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y - s * 0.05, s * 0.38, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // 种群识别光环
    ctx.strokeStyle = this.colonyColor;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 1, s * 1.28, s * 1.03, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 精致圆角信息胶囊
    const label = `🍖${Math.floor(this.foodStored)}  🐜${this.totalAntsInColony}`;
    ctx.font = '600 10px sans-serif';
    const textW = ctx.measureText ? ctx.measureText(label).width : 54;
    const pillW = textW + 12;
    const pillH = 16;
    const px = this.x - pillW / 2;
    const py = this.y - s - 22;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = this.colonyColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(px, py, pillW, pillH, 8);
    } else {
      ctx.rect(px, py, pillW, pillH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.fillText(label, this.x, py + 11.5);

    ctx.restore();
  }

  getInfo() {
    return {
      id: `nest-${this.id}`,
      type: `蚁巢 #${this.id}`,
      icon: '🏰',
      foodStored: Math.floor(this.foodStored),
      foodDeliveredTotal: this.foodDeliveredTotal,
      totalAnts: this.totalAntsInColony,
      insideAnts: this.antCount,
      generation: this.generation,
      gene: GeneUtils.formatGene(this.colonyGene),
      position: { x: Math.round(this.x), y: Math.round(this.y) }
    };
  }
}
