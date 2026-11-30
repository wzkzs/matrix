// ==================== 生物基类 ====================
// 提供生命周期、年龄阶段、障碍回避、求偶、能量与通用运动接口

let NEXT_CREATURE_ID = 1;

class Creature {
  constructor(x, y, type, gene = null) {
    this.id = NEXT_CREATURE_ID++;
    this.x = x;
    this.y = y;
    this.type = type;

    const angle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(angle);
    this.vy = Math.sin(angle);

    const speciesConfig = SPECIES[type];
    this.gene = gene
      ? { ...speciesConfig.baseGene, ...gene, traits: [...(gene.traits || [])] }
      : { ...speciesConfig.baseGene, traits: [] };

    this.energy = CONFIG.INITIAL_ENERGY;
    this.isAlive = true;
    this.generation = 0;
    this.reproductionCooldown = 0;
    this.pregnancyTimer = 0;
    this.mateGene = null;

    // 生命周期与生命值
    const lifespanBase = speciesConfig.baseLifespan || 4500;
    this.maxAge = Math.floor(lifespanBase * (0.85 + Math.random() * 0.3));
    this.age = Math.floor(this.maxAge * 0.18);
    this.stage = 'adult';

    // 统计与观察面板信息
    this.wanderAngle = 0;
    this.foodEaten = 0;
    this.kills = 0;
    this.offspringCount = 0;
    this.stateLabel = '探索';
    this.speedTraitMult = 1.0;
    this.perceptionTraitMult = 1.0;
    this.energyCostTraitMult = 1.0;
    this.hasCamoTrait = false;

    this.applyGeneExpression();
  }

  applyGeneExpression() {
    const speciesConfig = SPECIES[this.type];
    const traits = this.gene.traits || [];
    this.speedTraitMult = traits.includes('swift') ? 1.22 : 1.0;
    this.perceptionTraitMult = traits.includes('hawkeye') ? 1.32 : 1.0;
    this.energyCostTraitMult = traits.includes('efficient') ? 0.75 : 1.0;
    this.hasCamoTrait = traits.includes('camo');
    const titanSizeMult = traits.includes('titan') ? 1.15 : 1.0;
    const titanHpMult = traits.includes('titan') ? 1.4 : 1.0;

    const sizeRatio = (this.gene.size * titanSizeMult) / (speciesConfig.baseGene.size || 1);
    this.maxHp = Math.max(10, Math.round((speciesConfig.baseHp || 30) * sizeRatio * titanHpMult));
    this.hp = Math.min(this.maxHp, this.hp ? this.hp : this.maxHp);

    this.baseSize = (speciesConfig.size * this.gene.size * titanSizeMult) / this.getSizeDivisor();
    this.size = this.stage === 'juvenile' ? this.baseSize * 0.72 : this.baseSize;
    this.color = shiftHexHue(speciesConfig.color, this.gene.hueShift || 0, 0);
  }

  getEffectivePerception() {
    return this.gene.perception * this.perceptionTraitMult;
  }

  isChampion() {
    return this.kills >= 4 || this.foodEaten >= 14 || this.generation >= 5;
  }

  forceMutate(particles = null) {
    this.gene = GeneUtils.mutate(this.gene, 0.85, 0.25, 0);
    const newTrait = GeneUtils.grantRandomTrait(this.gene);
    this.applyGeneExpression();
    if (particles) {
      particles.emitRing(this.x, this.y, 'rgba(168, 85, 247, 0.75)', (this.size || 10) + 18, 22, 1.8);
    }
    return newTrait;
  }

  getSizeDivisor() {
    return 1;
  }

  resetAsJuvenile() {
    this.age = 0;
    this.stage = 'juvenile';
    this.size = this.baseSize * 0.65;
  }

  updateLifecycle() {
    this.age++;
    const ratio = this.age / this.maxAge;
    if (ratio < 0.14) {
      this.stage = 'juvenile';
      this.size = this.baseSize * (0.65 + 0.35 * (ratio / 0.14));
    } else if (ratio > 0.80) {
      this.stage = 'elder';
      this.size = this.baseSize * 0.94;
    } else {
      this.stage = 'adult';
      this.size = this.baseSize;
    }

    // 能量充足时缓慢自愈
    if (this.hp < this.maxHp && this.energy > CONFIG.INITIAL_ENERGY * 0.5) {
      this.hp = Math.min(this.maxHp, this.hp + 0.04);
    }
  }

  getStageLabel() {
    if (this.stage === 'juvenile') return '幼年';
    if (this.stage === 'elder') return '老年';
    return '成年';
  }

  takeDamage(amount, particles = null) {
    this.hp -= amount;
    if (particles) {
      particles.emitSpark(this.x, this.y, '#ef4444', 3, 1.5, 2.0, 14);
    }
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  update() {
    throw new Error('子类必须实现 update 方法');
  }

  draw() {
    throw new Error('子类必须实现 draw 方法');
  }

  move(speedMultiplier = 1) {
    const stageSpeed = this.stage === 'juvenile' ? 0.85 : this.stage === 'elder' ? 0.88 : 1.0;
    const speed = this.gene.speed * speedMultiplier * stageSpeed * this.speedTraitMult;
    this.x += this.vx * speed;
    this.y += this.vy * speed;
  }

  /**
   * 地形障碍回避（岩石与水塘）
   */
  avoidObstacles(world, steerWeight = 1.8) {
    if (!world || !world.getObstacleRepulsion) return;
    const rep = world.getObstacleRepulsion(this.x, this.y, this.size + 4);
    if (rep.x !== 0 || rep.y !== 0) {
      this.vx += rep.x * steerWeight;
      this.vy += rep.y * steerWeight;
      this.normalizeVelocity();
      if (rep.blocked) {
        this.x += rep.x * 1.5;
        this.y += rep.y * 1.5;
      }
    }
  }

  wander(turnAmount = 0.5) {
    const currentAngle = Math.atan2(this.vy, this.vx);
    const turn = (Math.random() - 0.5) * turnAmount;
    const newAngle = currentAngle + turn;
    this.vx = Math.cos(newAngle);
    this.vy = Math.sin(newAngle);
  }

  moveTowards(targetX, targetY, turnRate = 0.2) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 1) {
      this.vx = this.vx * (1 - turnRate) + (dx / dist) * turnRate;
      this.vy = this.vy * (1 - turnRate) + (dy / dist) * turnRate;
      this.normalizeVelocity();
    }
  }

  fleeFrom(target, randomness = 0.3) {
    const dx = this.x - target.x;
    const dy = this.y - target.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 0) {
      this.vx = dx / dist + (Math.random() - 0.5) * randomness;
      this.vy = dy / dist + (Math.random() - 0.5) * randomness;
      this.normalizeVelocity();
    }
  }

  normalizeVelocity() {
    const mag = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (mag > 0.01) {
      this.vx /= mag;
      this.vy /= mag;
    } else {
      const randomAngle = Math.random() * Math.PI * 2;
      this.vx = Math.cos(randomAngle);
      this.vy = Math.sin(randomAngle);
    }
  }

  consumeEnergy(baseMultiplier = 1, speedMultiplier = 0.005, sizeMultiplier = 0.01) {
    const ageMult = this.stage === 'elder' ? 1.15 : 1.0;
    const speedCost = (this.gene.speed * this.gene.speed) * speedMultiplier;
    const sizeCost = this.gene.size * sizeMultiplier;
    this.energy -= ((CONFIG.MOVE_COST * baseMultiplier) + speedCost + sizeCost) * ageMult * this.energyCostTraitMult;
  }

  die() {
    this.isAlive = false;
  }

  findNearest(targets, maxDistance = Infinity, filter = null) {
    let nearest = null;
    let minDistSq = maxDistance * maxDistance;

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (!target || !target.isAlive) continue;
      if (filter && !filter(target)) continue;

      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < minDistSq) {
        minDistSq = distSq;
        nearest = target;
      }
    }
    return nearest;
  }

  distanceTo(target) {
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  updateReproductionTimers() {
    if (this.reproductionCooldown > 0) this.reproductionCooldown--;
    if (this.pregnancyTimer > 0) this.pregnancyTimer--;
  }

  canReproduce() {
    if (this.pregnancyTimer > 0) return false;
    return ReproductionUtils.canReproduce(this);
  }

  findMate(sameSpeciesList) {
    return this.findNearest(
      sameSpeciesList,
      this.gene.perception * 2.4,
      other => other !== this && other.canReproduce && other.canReproduce()
    );
  }

  startPregnancy(mate = null) {
    if (!this.canReproduce()) return false;
    const cost = ReproductionUtils.getReproductionCost(this.type);
    this.energy -= cost * 0.5;
    this.pregnancyTimer = ReproductionUtils.getPregnancyDuration(this.type);

    if (mate && mate !== this) {
      this.mateGene = { ...mate.gene };
      mate.energy -= cost * 0.3;
      mate.reproductionCooldown = Math.floor(ReproductionUtils.getReproductionCooldown(this.type) * 0.7);
    } else {
      this.mateGene = null;
    }
    return true;
  }

  mutateGene() {
    const base = this.mateGene
      ? GeneUtils.crossover(this.gene, this.mateGene)
      : this.gene;
    return GeneUtils.mutate(base);
  }

  getInfo() {
    return {
      id: this.id,
      type: SPECIES[this.type]?.name || this.type,
      icon: SPECIES[this.type]?.icon || '',
      stage: this.getStageLabel(),
      state: this.stateLabel,
      energy: Math.round(this.energy),
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      age: this.age,
      maxAge: this.maxAge,
      generation: this.generation,
      foodEaten: this.foodEaten,
      kills: this.kills,
      offspringCount: this.offspringCount,
      champion: this.isChampion(),
      gene: GeneUtils.formatGene(this.gene)
    };
  }
}
