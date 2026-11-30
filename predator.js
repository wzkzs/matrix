// ==================== 捕食者类（食蚁兽与蛇） ====================

class Predator extends Creature {
  constructor(x, y, type, gene = null) {
    super(x, y, type, gene);
    this.energy = CONFIG.INITIAL_ENERGY * 1.5;
    this.huntCooldown = 0;

    // 体能管理系统
    this.energyHistory = [];
    this.historyTimer = 0;
    this.energyDropRate = 0;
    this.fatigueFactor = 1.0;
    this.isHunting = false;
  }

  updateStamina() {
    this.historyTimer++;
    if (this.historyTimer >= 60) {
      this.historyTimer = 0;
      this.energyHistory.push(this.energy);
      if (this.energyHistory.length > 5) this.energyHistory.shift();

      if (this.energyHistory.length >= 2) {
        const oldestEnergy = this.energyHistory[0];
        this.energyDropRate = (oldestEnergy - this.energy) / (this.energyHistory.length - 1);
        if (this.energyDropRate > 3.2) {
          this.fatigueFactor = Math.max(0.55, this.fatigueFactor - 0.08);
        } else if (this.energyDropRate < 1.2) {
          this.fatigueFactor = Math.min(1.0, this.fatigueFactor + 0.05);
        }
      }
    }
  }

  hunt(target, turnRate = 0.14) {
    this.moveTowards(target.x, target.y, turnRate);
  }

  catchPrey(prey, energyGain = 0.55, particles = null) {
    if (!prey || !prey.isAlive) return false;

    prey.die();
    this.kills++;
    this.foodEaten++;
    this.energy = Math.min(CONFIG.INITIAL_ENERGY * 2.5, this.energy + CONFIG.FOOD_ENERGY * energyGain);

    if (particles) {
      particles.emitSpark(prey.x, prey.y, prey.color || '#ef4444', 5, 1.5, 2.2, 18);
    }

    if (this.energy > CONFIG.INITIAL_ENERGY * 1.6) {
      this.huntCooldown = this.type === 'anteater' ? 120 : 230;
    } else {
      this.huntCooldown = 20;
    }
    return true;
  }

  checkCatch(preyList, catchRadius, energyGain = 0.55, particles = null) {
    if (this.huntCooldown > 0) return false;
    for (let i = 0; i < preyList.length; i++) {
      const prey = preyList[i];
      if (!prey.isAlive || prey.isInsideNest) continue;
      if (this.distanceTo(prey) < catchRadius) {
        this.catchPrey(prey, energyGain, particles);
        return true;
      }
    }
    return false;
  }

  tryMateSeek(sameSpecies, particles = null) {
    if (!this.canReproduce()) return false;
    const mate = this.findMate(sameSpecies);
    if (!mate) return false;

    this.stateLabel = '寻找配偶';
    this.moveTowards(mate.x, mate.y, 0.15);
    if (this.distanceTo(mate) < this.size * 2.8) {
      if (this.startPregnancy(mate) && particles) {
        particles.emitHeart(this.x, this.y);
      }
      return true;
    }
    return false;
  }

  reproduceChild(ChildClass) {
    const cost = ReproductionUtils.getReproductionCost(this.type);
    this.energy -= cost * 0.5;
    this.reproductionCooldown = ReproductionUtils.getReproductionCooldown(this.type);
    this.offspringCount++;

    const childGene = this.mutateGene();
    const offset = ReproductionUtils.getSpawnOffset(this.type);
    const child = new ChildClass(this.x + offset.offsetX, this.y + offset.offsetY, childGene);
    child.generation = this.generation + 1;
    child.energy = ReproductionUtils.getOffspringEnergy(this.type);
    child.resetAsJuvenile();
    this.mateGene = null;
    return child;
  }
}

/**
 * 食蚁兽类 - 嗅探信息素循迹、伸舌捕蚁、袭巢与被兵蚁反击退却
 */
class Anteater extends Predator {
  constructor(x, y, gene = null) {
    super(x, y, 'anteater', gene);
    this.walkPhase = Math.random() * Math.PI * 2;
    this.tongueTimer = 0;
    this.tongueTarget = null;
    this.stingAccum = 0;
    this.recoilTimer = 0;
    this.restTimer = 0;
    this.raidCooldown = 0;
  }

  getSizeDivisor() {
    return 8;
  }

  registerAntBite(ant) {
    this.stingAccum++;
    if (this.stingAccum >= 6 || this.hp < this.maxHp * 0.35) {
      this.recoilTimer = 75;
      this.stingAccum = 0;
      this.fleeFrom(ant, 0.4);
    }
  }

  update(world, ants = [], pheromoneGrid = null, antNests = [], allAnteaters = [], particles = null) {
    if (!this.isAlive) return;

    this.updateLifecycle();
    if (this.huntCooldown > 0) this.huntCooldown--;
    if (this.tongueTimer > 0) this.tongueTimer--;
    if (this.raidCooldown > 0) this.raidCooldown--;
    if (this.stingAccum > 0 && Math.random() < 0.01) this.stingAccum--;
    this.updateReproductionTimers();

    // 受伤退却状态
    if (this.recoilTimer > 0) {
      this.recoilTimer--;
      this.stateLabel = '被蛰退却';
      this.avoidObstacles(world, 2.0);
      this.move(1.15);
      this.walkPhase += 0.25;
      this.consumeEnergy(1.1, 0.004, 0.012);
      return;
    }

    // 饱腹休憩
    if (this.restTimer > 0) {
      this.restTimer--;
      this.stateLabel = '饱腹小憩';
      this.consumeEnergy(0.25, 0, 0.004);
      if (particles && this.restTimer % 55 === 0) {
        particles.emitSymbol(this.x, this.y - this.size, '💤', '#94a3b8', 35);
      }
      return;
    }

    if (this.energy > CONFIG.INITIAL_ENERGY * 2.1 && Math.random() < 0.015) {
      this.restTimer = 150;
      return;
    }

    // 求偶优先（能量充沛且附近有成熟配偶）
    if (this.tryMateSeek(allAnteaters, particles)) {
      this.avoidObstacles(world, 1.8);
      this.move(0.95);
      this.walkPhase += 0.2;
      this.consumeEnergy(1.1, 0.004, 0.01);
      return;
    }

    this.isHunting = false;
    let target = null;

    if (this.huntCooldown === 0) {
      target = this.findNearest(ants, this.gene.perception, a => !a.isInsideNest);
    }

    if (target) {
      this.isHunting = true;
      this.stateLabel = '追捕蚂蚁';
      this.hunt(target, 0.16);

      // 伸出粘液长舌捕食
      const reach = this.size * 2.4 + 4;
      if (this.huntCooldown === 0 && this.distanceTo(target) < reach) {
        this.tongueTarget = { x: target.x, y: target.y };
        this.tongueTimer = 9;
        if (target.caste === 'soldier') {
          this.takeDamage(2, particles);
          this.registerAntBite(target);
        }
        this.catchPrey(target, 0.52, particles);
      }
    } else if (this.huntCooldown === 0 && pheromoneGrid) {
      // 嗅探蚂蚁信息素轨迹或靠近有储粮的蚁巢
      const trail = pheromoneGrid.sniffTrail(this.x, this.y, 4);
      if (trail) {
        this.stateLabel = '嗅迹追踪';
        this.moveTowards(trail.x, trail.y, 0.14);
      } else {
        const nest = this.findRaidableNest(antNests);
        if (nest) {
          this.stateLabel = '袭扰蚁巢';
          this.moveTowards(nest.x, nest.y, 0.12);
          if (this.distanceTo(nest) < this.size + nest.size + 6 && this.raidCooldown === 0) {
            const stolen = nest.stealFood(1);
            if (stolen > 0) {
              this.energy += CONFIG.FOOD_ENERGY * 0.4;
              this.foodEaten++;
              this.raidCooldown = 160;
              pheromoneGrid.deposit(nest.x, nest.y, 90, 'alarm');
              if (particles) {
                particles.emitRing(nest.x, nest.y, 'rgba(239, 68, 68, 0.7)', 34, 24, 1.8);
              }
            }
          }
        } else {
          this.stateLabel = '漫步嗅探';
          this.wanderSmooth();
        }
      }
    } else {
      this.stateLabel = '漫步消化';
      this.wanderSmooth();
    }

    this.avoidObstacles(world, 2.0);
    const speedMultiplier = this.isHunting ? 1.12 : this.fatigueFactor * 0.85;
    this.move(speedMultiplier);
    this.walkPhase += 0.22 * speedMultiplier;

    this.updateStamina();
    this.consumeEnergy(0.55, 0.0022, 0.0045);
  }

  findRaidableNest(antNests) {
    let best = null;
    let minDist = this.gene.perception * 1.4;
    for (let i = 0; i < antNests.length; i++) {
      const nest = antNests[i];
      if (nest.foodStored < 1) continue;
      const d = Math.hypot(nest.x - this.x, nest.y - this.y);
      if (d < minDist) {
        minDist = d;
        best = nest;
      }
    }
    return best;
  }

  wanderSmooth() {
    this.wanderAngle += (Math.random() - 0.5) * 0.2;
    this.wanderAngle = Math.max(-1, Math.min(1, this.wanderAngle)) * 0.98;
    const currentAngle = Math.atan2(this.vy, this.vx);
    const newAngle = currentAngle + this.wanderAngle * 0.05;
    if (Math.random() < 0.005) {
      this.wanderAngle += (Math.random() > 0.5 ? 1 : -1) * 1.8;
    }
    this.vx = Math.cos(newAngle);
    this.vy = Math.sin(newAngle);
  }

  reproduce() {
    return this.reproduceChild(Anteater);
  }

  draw(ctx) {
    if (!this.isAlive) return;

    ctx.save();

    // 绘制长舌吐出动画（世界坐标）
    if (this.tongueTimer > 0 && this.tongueTarget) {
      const angle = Math.atan2(this.vy, this.vx);
      const snoutX = this.x + Math.cos(angle) * this.size * 2.4;
      const snoutY = this.y + Math.sin(angle) * this.size * 2.4;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(snoutX, snoutY);
      ctx.lineTo(this.tongueTarget.x, this.tongueTarget.y);
      ctx.stroke();
    }

    ctx.translate(this.x, this.y);
    const angle = Math.atan2(this.vy, this.vx);
    ctx.rotate(angle);

    // 腿部摆动
    const step = this.restTimer > 0 ? 0 : Math.sin(this.walkPhase) * this.size * 0.25;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.size * 0.16;
    ctx.beginPath();
    ctx.moveTo(this.size * 0.5, -this.size * 0.45);
    ctx.lineTo(this.size * 0.5 + step, -this.size * 0.98);
    ctx.moveTo(this.size * 0.5, this.size * 0.45);
    ctx.lineTo(this.size * 0.5 - step, this.size * 0.98);
    ctx.moveTo(-this.size * 0.5, -this.size * 0.45);
    ctx.lineTo(-this.size * 0.5 - step, -this.size * 0.98);
    ctx.moveTo(-this.size * 0.5, this.size * 0.45);
    ctx.lineTo(-this.size * 0.5 + step, this.size * 0.98);
    ctx.stroke();

    // 尾巴
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.ellipse(-this.size * 1.45, 0, this.size * 0.85, this.size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // 身体
    ctx.beginPath();
    ctx.ellipse(0, 0, this.size * 1.2, this.size * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // 食蚁兽标志性肩部暗条纹
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.ellipse(this.size * 0.25, 0, this.size * 0.42, this.size * 0.55, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // 头部与长鼻
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.ellipse(this.size * 1.25, 0, this.size * 0.5, this.size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(this.size * 1.55, -this.size * 0.12);
    ctx.lineTo(this.size * 2.5, 0);
    ctx.lineTo(this.size * 1.55, this.size * 0.12);
    ctx.closePath();
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(this.size * 1.38, -this.size * 0.15, this.size * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * 蛇类 - 寻找草丛掩护、盘踞伏击、闪电突袭捕食鸟类
 */
class Snake extends Predator {
  constructor(x, y, gene = null) {
    super(x, y, 'snake', gene);

    // 'wander' | 'seek_cover' | 'stopping' | 'ambush' | 'strike' | 'recover'
    this.state = 'wander';
    this.stateTimer = 90 + Math.random() * 140;
    this.strikeTarget = null;
    this.coverTarget = null;
    this.isConcealed = false;
    this.slitherPhase = Math.random() * Math.PI * 2;

    this.bodySegments = [];
    this.maxSegments = 24;
    this.segmentSpacing = this.size * 0.42;

    for (let i = 0; i < this.maxSegments; i++) {
      this.bodySegments.push({
        x: this.x - i * this.segmentSpacing * this.vx,
        y: this.y - i * this.segmentSpacing * this.vy
      });
    }
  }

  getSizeDivisor() {
    return 5;
  }

  update(world, birds = [], allSnakes = [], particles = null) {
    if (!this.isAlive) return;

    this.updateLifecycle();
    if (this.huntCooldown > 0) this.huntCooldown--;
    this.updateReproductionTimers();

    this.isConcealed = world.isInsideBush ? world.isInsideBush(this.x, this.y) : false;

    // 成熟且准备繁殖时求偶
    if (this.state === 'wander' && this.tryMateSeek(allSnakes, particles)) {
      this.avoidObstacles(world, 1.8);
      this.moveSnake();
      this.updateBodySegments();
      this.consumeEnergy(1.0, 0.003, 0.009);
      return;
    }

    this.updateState(world, birds, particles);
    if (this.state !== 'ambush') {
      this.avoidObstacles(world, 2.0);
    }
    this.moveSnake();
    this.updateBodySegments();

    if (this.state === 'strike' || (this.state === 'wander' && this.huntCooldown === 0)) {
      const catchR = this.size + 10;
      if (this.checkCatch(birds, catchR, 1.0, particles)) {
        this.state = 'recover';
        this.stateTimer = 180;
        this.huntCooldown = Math.max(this.huntCooldown, 240);
      }
    }

    // 变温动物伏击静止时代谢极低，突袭耗能高
    const metabolicMult =
      this.state === 'ambush' ? 0.10 :
      this.state === 'strike' ? 1.55 :
      this.state === 'recover' ? 0.32 : 0.52;
    this.consumeEnergy(metabolicMult, 0.0024, 0.006);
  }

  updateState(world, birds, particles) {
    this.stateTimer--;
    const light = world.getLightInfo ? world.getLightInfo() : { isNight: false };
    const strikeRange = (135 + this.size * 3.0) * (light.isNight ? 1.15 : 1.0);

    switch (this.state) {
      case 'wander': {
        const nearbyBird = this.huntCooldown === 0
          ? this.findNearest(birds, this.gene.perception * 2.8)
          : null;

        if (nearbyBird) {
          const dist = this.distanceTo(nearbyBird);
          if (dist < 85) {
            this.state = 'strike';
            this.stateTimer = 60;
            this.strikeTarget = nearbyBird;
            break;
          }
          // 潜行到附近灌木准备伏击
          this.stateLabel = '潜行逼近';
          this.slitherPhase += 0.15;
          this.moveTowards(nearbyBird.x, nearbyBird.y, 0.11);
        } else {
          this.stateLabel = '游走搜寻';
          this.wanderSnake(world);
        }

        if (this.stateTimer <= 0) {
          // 寻找附近灌木丛作为伏击掩体
          this.coverTarget = world.getNearestBush ? world.getNearestBush(this.x, this.y, this.gene.perception * 2.2) : null;
          if (this.coverTarget) {
            this.state = 'seek_cover';
            this.stateTimer = 110;
          } else {
            this.state = 'stopping';
            this.stateTimer = 35;
          }
        }
        break;
      }

      case 'seek_cover':
        this.stateLabel = '潜入草丛';
        if (!this.coverTarget || this.stateTimer <= 0) {
          this.state = 'stopping';
          this.stateTimer = 40;
          break;
        }
        this.moveTowards(this.coverTarget.x, this.coverTarget.y, 0.22);
        if (Math.hypot(this.coverTarget.x - this.x, this.coverTarget.y - this.y) < this.coverTarget.radius * 0.7) {
          this.state = 'stopping';
          this.stateTimer = 35;
        }
        break;

      case 'stopping':
        this.stateLabel = '盘身隐蔽';
        if (this.stateTimer <= 0) {
          this.state = 'ambush';
          this.stateTimer = (light.isNight ? 280 : 210) + Math.random() * 240;
          this.vx = 0;
          this.vy = 0;
        }
        break;

      case 'ambush': {
        this.stateLabel = this.isConcealed ? '草丛伏击' : '静默伏击';
        if (this.huntCooldown === 0) {
          const target = this.findNearest(birds, strikeRange);
          if (target) {
            this.state = 'strike';
            this.stateTimer = 75;
            this.strikeTarget = target;
            break;
          }
        }
        if (this.stateTimer <= 0) {
          this.state = 'wander';
          this.stateTimer = 110 + Math.random() * 140;
          const angle = Math.random() * Math.PI * 2;
          this.vx = Math.cos(angle);
          this.vy = Math.sin(angle);
        }
        break;
      }

      case 'strike':
        this.stateLabel = '闪电突袭';
        if (particles && this.stateTimer % 3 === 0) {
          particles.emitAfterimage(this.x, this.y, this.size * 0.65, 'rgba(220, 38, 38, 0.3)');
        }
        if (this.strikeTarget && this.strikeTarget.isAlive) {
          this.huntStrike(this.strikeTarget, particles);
        } else {
          this.state = 'recover';
          this.stateTimer = 70;
        }
        if (this.stateTimer <= 0) {
          this.state = 'recover';
          this.stateTimer = 110;
        }
        break;

      case 'recover':
        this.stateLabel = '缓慢消化';
        if (this.stateTimer <= 0) {
          this.state = 'wander';
          this.stateTimer = 100 + Math.random() * 120;
        }
        break;
    }
  }

  wanderSnake(world = null) {
    if (this.state === 'ambush') return;
    this.slitherPhase += 0.16;
    const wave = Math.sin(this.slitherPhase) * 0.25;

    // 偏爱向鸟类常去的树木或浆果丛移动
    if (world && world.getNearestTree && Math.random() < 0.08) {
      const tree = world.getNearestTree(this.x, this.y, 460);
      if (tree) {
        this.moveTowards(tree.x, tree.y, 0.12);
        return;
      }
    }

    this.wanderAngle += (Math.random() - 0.5) * 0.2;
    this.wanderAngle = Math.max(-1, Math.min(1, this.wanderAngle));

    const currentAngle = Math.atan2(this.vy, this.vx);
    const newAngle = currentAngle + this.wanderAngle * 0.05 + wave * 0.12;
    this.vx = Math.cos(newAngle);
    this.vy = Math.sin(newAngle);
  }

  huntStrike(target, particles = null) {
    const dist = this.distanceTo(target);
    const currentSpeed = this.gene.speed * 3.45;

    if (dist < currentSpeed + this.size + 2) {
      this.x = target.x;
      this.y = target.y;
      if (this.catchPrey(target, 1.0, particles)) {
        this.state = 'recover';
        this.stateTimer = 180;
        this.huntCooldown = Math.max(this.huntCooldown, 240);
      }
      return;
    }
    this.moveTowards(target.x, target.y, 0.35);
  }

  moveSnake() {
    let currentSpeed = 0;
    switch (this.state) {
      case 'ambush':
        currentSpeed = 0;
        break;
      case 'stopping': {
        const progress = Math.max(0, this.stateTimer) / 35;
        currentSpeed = this.gene.speed * 0.4 * (progress * progress);
        break;
      }
      case 'strike':
        currentSpeed = this.gene.speed * 3.45;
        break;
      case 'recover':
        currentSpeed = this.gene.speed * 0.28;
        break;
      case 'seek_cover':
        currentSpeed = this.gene.speed * 0.72;
        break;
      default:
        currentSpeed = this.gene.speed * 0.58;
    }
    const stageSpeed = this.stage === 'juvenile' ? 0.85 : 1.0;
    this.x += this.vx * currentSpeed * stageSpeed;
    this.y += this.vy * currentSpeed * stageSpeed;
  }

  updateBodySegments() {
    this.segmentSpacing = this.size * 0.42;

    if (this.state === 'ambush') {
      // 伏击时身体平滑卷曲成盘蛇警戒姿态
      this.bodySegments[0].x = this.x;
      this.bodySegments[0].y = this.y;
      for (let i = 1; i < this.bodySegments.length; i++) {
        const spiralAngle = i * 0.46;
        const spiralRadius = Math.max(2, this.size * 0.35 + i * 0.58);
        const targetX = this.x + Math.cos(spiralAngle) * spiralRadius;
        const targetY = this.y + Math.sin(spiralAngle) * spiralRadius;
        const curr = this.bodySegments[i];
        curr.x += (targetX - curr.x) * 0.08;
        curr.y += (targetY - curr.y) * 0.08;
      }
      return;
    }

    this.bodySegments[0].x = this.x;
    this.bodySegments[0].y = this.y;

    for (let i = 1; i < this.bodySegments.length; i++) {
      const prev = this.bodySegments[i - 1];
      const curr = this.bodySegments[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 0.001) {
        const scale = this.segmentSpacing / dist;
        curr.x = prev.x + dx * scale;
        curr.y = prev.y + dy * scale;
      } else {
        let fallbackAngle;
        if (i >= 2) {
          const pp = this.bodySegments[i - 2];
          fallbackAngle = Math.atan2(prev.y - pp.y, prev.x - pp.x) + Math.PI;
        } else {
          fallbackAngle = Math.atan2(this.vy, this.vx) + Math.PI;
          if (this.vx === 0 && this.vy === 0) fallbackAngle = Math.random() * Math.PI * 2;
        }
        curr.x = prev.x + Math.cos(fallbackAngle) * this.segmentSpacing;
        curr.y = prev.y + Math.sin(fallbackAngle) * this.segmentSpacing;
      }
    }
  }

  reproduce() {
    return this.reproduceChild(Snake);
  }

  draw(ctx) {
    if (!this.isAlive) return;

    ctx.save();
    if (this.state === 'ambush') {
      ctx.globalAlpha = this.isConcealed ? 0.5 : 0.72;
    }

    const segmentSize = this.size * 0.72;
    const hueOffset = this.gene.hueShift || 0;

    for (let i = this.bodySegments.length - 1; i >= 0; i--) {
      const segment = this.bodySegments[i];
      const sizeFactor = i < 4 ? 1 : 1 - ((i - 4) / (this.bodySegments.length - 4)) * 0.8;
      const currentSize = segmentSize * sizeFactor;

      if (this.state === 'strike') {
        const intensity = Math.floor(110 + (i / this.bodySegments.length) * 50);
        ctx.fillStyle = `rgb(${intensity + 60}, 45, 45)`;
      } else if (this.state === 'ambush') {
        const h = (135 + hueOffset + 360) % 360;
        const l = Math.max(18, 34 - i * 0.6);
        ctx.fillStyle = `hsl(${Math.round(h)}, 48%, ${Math.round(l)}%)`;
      } else {
        const h = (138 + hueOffset + Math.sin(i * 0.4) * 6 + 360) % 360;
        const l = Math.max(20, 40 - i * 0.7);
        ctx.fillStyle = `hsl(${Math.round(h)}, 58%, ${Math.round(l)}%)`;
      }

      ctx.beginPath();
      ctx.arc(segment.x, segment.y, currentSize, 0, Math.PI * 2);
      ctx.fill();

      if (i % 3 === 0 && i > 0 && i < this.bodySegments.length - 2) {
        const prev = this.bodySegments[i - 1];
        const patternAngle = Math.atan2(segment.y - prev.y, segment.x - prev.x);
        ctx.fillStyle = 'rgba(0, 40, 10, 0.38)';
        ctx.beginPath();
        ctx.ellipse(segment.x, segment.y, currentSize * 0.8, currentSize * 0.4, patternAngle, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 蛇头
    const head = this.bodySegments[0];
    const neck = this.bodySegments[1] || { x: head.x - this.vx, y: head.y - this.vy };
    const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);

    ctx.translate(head.x, head.y);
    ctx.rotate(headAngle);

    ctx.fillStyle = this.state === 'strike' ? '#b91c1c' : shiftHexHue('#2e8b57', hueOffset, 0);
    ctx.beginPath();
    ctx.ellipse(segmentSize * 0.25, 0, segmentSize * 1.15, segmentSize * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = this.state === 'strike' ? '#ef4444' : '#facc15';
    ctx.beginPath();
    ctx.arc(segmentSize * 0.42, -segmentSize * 0.42, segmentSize * 0.25, 0, Math.PI * 2);
    ctx.arc(segmentSize * 0.42, segmentSize * 0.42, segmentSize * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // 竖瞳
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(segmentSize * 0.47, -segmentSize * 0.42, segmentSize * 0.08, segmentSize * 0.2, 0, 0, Math.PI * 2);
    ctx.ellipse(segmentSize * 0.47, segmentSize * 0.42, segmentSize * 0.08, segmentSize * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 突袭毒牙
    if (this.state === 'strike') {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(segmentSize * 1.1, -segmentSize * 0.3);
      ctx.lineTo(segmentSize * 1.45, -segmentSize * 0.15);
      ctx.lineTo(segmentSize * 1.1, -segmentSize * 0.05);
      ctx.moveTo(segmentSize * 1.1, segmentSize * 0.3);
      ctx.lineTo(segmentSize * 1.45, segmentSize * 0.15);
      ctx.lineTo(segmentSize * 1.1, segmentSize * 0.05);
      ctx.fill();
    }

    // 分叉红信
    const showTongue = this.state === 'strike' ||
      (this.state === 'wander' && Math.sin(this.slitherPhase * 2) > 0.85) ||
      (this.state === 'ambush' && Math.random() < 0.025);
    if (showTongue) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(segmentSize * 0.85, 0);
      ctx.lineTo(segmentSize * 1.55, 0);
      ctx.lineTo(segmentSize * 1.85, -segmentSize * 0.3);
      ctx.moveTo(segmentSize * 1.55, 0);
      ctx.lineTo(segmentSize * 1.85, segmentSize * 0.3);
      ctx.stroke();
    }

    ctx.restore();
  }
}
