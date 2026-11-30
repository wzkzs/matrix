// ==================== 鸟类（Boids 鸟群算法） ====================
// 支持树梢栖息、水塘饮水、群体警报、翼翅动画与有性杂交

class Bird extends Creature {
  constructor(x, y, gene = null) {
    super(x, y, 'bird', gene);

    const speed = this.gene.speed;
    this.vx *= speed;
    this.vy *= speed;

    this.maxSpeed = this.gene.speed * this.speedTraitMult;
    this.maxForce = 0.12;

    this.separationWeight = 1.55;
    this.alignmentWeight = 1.05;
    this.cohesionWeight = 1.0;

    this.perceptionRadius = this.getEffectivePerception();
    this.separationRadius = this.perceptionRadius * 0.42;

    // 状态机: 'flying' | 'perching' | 'taking_off'
    this.state = 'flying';
    this.stateTimer = 0;
    this.fatigue = 0;
    this.perchedTree = null;
    this.drinkCooldown = 0;
    this.wingPhase = Math.random() * Math.PI * 2;
    this.alertCooldown = 0;
  }

  applyGeneExpression() {
    super.applyGeneExpression();
    this.maxSpeed = this.gene.speed * this.speedTraitMult;
    this.perceptionRadius = this.getEffectivePerception();
    this.separationRadius = this.perceptionRadius * 0.42;
  }

  getSizeDivisor() {
    return 3;
  }

  update(world, birdsOrNeighbors, ants = [], predators = [], particles = null, allBirds = null) {
    if (!this.isAlive) return;

    this.updateLifecycle();
    this.updateReproductionTimers();
    if (this.drinkCooldown > 0) this.drinkCooldown--;
    if (this.alertCooldown > 0) this.alertCooldown--;

    const light = world.getLightInfo ? world.getLightInfo() : { isNight: false };
    this.updateState(world, predators, light);

    if (this.state === 'perching') {
      // 树上栖息恢复更快且远离地面蛇类；不凭空产生能量，只降低静息消耗
      const restBonus = this.perchedTree ? 1.5 : 1.0;
      this.fatigue = Math.max(0, this.fatigue - 0.6 * restBonus);
      this.consumeEnergy(0.18, 0, 0.002);
      this.stateLabel = this.perchedTree ? '树梢栖息' : '地面歇息';

      const nearbyPredator = this.findNearbyPredator(predators, light);
      if (nearbyPredator) {
        this.takeOff();
        if (particles && this.alertCooldown === 0) {
          this.alertCooldown = 90;
          particles.emitRing(this.x, this.y, 'rgba(250, 204, 21, 0.55)', 28, 22, 1.3);
        }
      }

      if (!this.perchedTree) {
        this.checkFoodPickup(world, ants, particles);
      }
      return;
    }

    this.updateFlight(world, birdsOrNeighbors, ants, predators, light, particles, allBirds);
    const speedMag = Math.hypot(this.vx, this.vy);
    this.wingPhase += 0.22 + speedMag * 0.09;
    this.fatigue = Math.min(100, this.fatigue + (light.isNight ? 0.14 : 0.09));
    this.consumeEnergy(0.85, 0.0018, 0.008);
    this.moveBird();
    this.checkWaterDrink(world, particles);
    this.checkFoodPickup(world, ants, particles);
  }

  updateState(world, predators, light) {
    if (this.stateTimer > 0) this.stateTimer--;

    if (this.state === 'flying') {
      const wantRest = this.fatigue > 58 || (light.isNight && this.fatigue > 22);
      if (wantRest && this.energy > 45) {
        const nearbyPredator = this.findNearbyPredator(predators, light);
        if (!nearbyPredator) {
          // 优先降落到附近树梢
          const tree = world.getNearestTree ? world.getNearestTree(this.x, this.y, this.perceptionRadius * 2.2) : null;
          if (tree) {
            if (Math.hypot(tree.x - this.x, tree.y - this.y) < tree.canopyRadius * 0.8) {
              this.land(tree);
            }
          } else if (this.fatigue > 78 && Math.random() < 0.03) {
            this.land(null);
          }
        }
      }
    } else if (this.state === 'perching') {
      const hungryWake = this.energy < CONFIG.INITIAL_ENERGY * 0.35 && Math.random() < 0.08;
      const rested = this.fatigue < 8 && !light.isNight && Math.random() < 0.025;
      if (hungryWake || rested || (this.stateTimer <= 0 && !light.isNight)) {
        this.takeOff();
      }
    } else if (this.state === 'taking_off') {
      if (this.stateTimer <= 0) {
        this.state = 'flying';
      }
    }
  }

  land(tree = null) {
    this.state = 'perching';
    this.perchedTree = tree;
    this.stateTimer = 110 + Math.random() * 200;
    if (tree) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * tree.canopyRadius * 0.55;
      this.x = tree.x + Math.cos(a) * r;
      this.y = tree.y + Math.sin(a) * r;
    }
    this.vx = 0;
    this.vy = 0;
  }

  takeOff() {
    this.state = 'taking_off';
    this.perchedTree = null;
    this.stateTimer = 18;
    const angle = Math.random() * Math.PI * 2;
    this.vx = Math.cos(angle) * this.maxSpeed * 0.65;
    this.vy = Math.sin(angle) * this.maxSpeed * 0.65;
  }

  updateFlight(world, birdsOrNeighbors, ants, predators, light, particles, allBirds) {
    let ax = 0;
    let ay = 0;

    const nearbyPredator = this.findNearbyPredator(predators, light);
    if (nearbyPredator) {
      // 大鸟群集体驱赶暴露的蛇（Mobbing），遇到鹰或小群时逃跑
      const canMobSnake = nearbyPredator.type === 'snake' &&
        nearbyPredator.state !== 'ambush' &&
        birdsOrNeighbors.length >= 6 &&
        this.stage === 'adult' &&
        this.energy > CONFIG.INITIAL_ENERGY * 0.6;

      if (canMobSnake) {
        this.stateLabel = '群起驱蛇';
        const dive = this.steerToward(nearbyPredator.x, nearbyPredator.y, 1.5);
        ax += dive.x * 2.1;
        ay += dive.y * 2.1;
        if (this.distanceTo(nearbyPredator) < this.size + nearbyPredator.size + 6 && Math.random() < 0.18) {
          nearbyPredator.takeDamage(3, particles);
          nearbyPredator.vx = -nearbyPredator.vx;
          nearbyPredator.vy = -nearbyPredator.vy;
        }
      } else {
        this.stateLabel = '逃离天敌';
        const flee = this.flee(nearbyPredator);
        ax += flee.x * 3.2;
        ay += flee.y * 3.2;
      }
      if (particles && this.alertCooldown === 0) {
        this.alertCooldown = 90;
        particles.emitRing(this.x, this.y, 'rgba(250, 204, 21, 0.5)', 24, 18, 1.2);
      }
    } else {
      const flockForce = this.flock(birdsOrNeighbors);
      ax += flockForce.x;
      ay += flockForce.y;

      // 累了且不饿时主动朝大树靠拢以便栖息
      if ((this.fatigue > 55 || light.isNight) && this.energy > 55 && world.getNearestTree) {
        const tree = world.getNearestTree(this.x, this.y, this.perceptionRadius * 2.5);
        if (tree) {
          this.stateLabel = '飞向树梢';
          const steer = this.steerToward(tree.x, tree.y, 1.1);
          ax += steer.x;
          ay += steer.y;
        }
      } else if (this.canReproduce()) {
        // 寻找伴侣有性杂交
        const mateList = allBirds || birdsOrNeighbors;
        const mate = this.findMate(mateList);
        if (mate) {
          this.stateLabel = '求偶同行';
          const steer = this.steerToward(mate.x, mate.y, 1.2);
          ax += steer.x;
          ay += steer.y;
          if (this.distanceTo(mate) < this.size * 3.5) {
            if (this.startPregnancy(mate) && particles) {
              particles.emitHeart(this.x, this.y);
            }
          }
        } else {
          this.stateLabel = '群体飞行';
        }
      } else {
        this.stateLabel = '群体飞行';
      }

      const seekForce = this.seekFood(world, ants);
      ax += seekForce.x * 0.95;
      ay += seekForce.y * 0.95;
      if (seekForce.x !== 0 || seekForce.y !== 0) {
        this.stateLabel = '觅食飞行';
      }
    }

    this.vx += ax;
    this.vy += ay;
    this.limitSpeed();
  }

  steerToward(tx, ty, weight = 1.0) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 0.1) return { x: 0, y: 0 };
    const desiredVx = (dx / dist) * this.maxSpeed;
    const desiredVy = (dy / dist) * this.maxSpeed;
    let sx = (desiredVx - this.vx) * weight;
    let sy = (desiredVy - this.vy) * weight;
    const mag = Math.hypot(sx, sy);
    if (mag > this.maxForce * 1.5) {
      sx = (sx / mag) * this.maxForce * 1.5;
      sy = (sy / mag) * this.maxForce * 1.5;
    }
    return { x: sx, y: sy };
  }

  moveBird() {
    if (this.state !== 'perching') {
      const stageSpeed = this.stage === 'juvenile' ? 0.85 : this.stage === 'elder' ? 0.9 : 1.0;
      this.x += this.vx * stageSpeed;
      this.y += this.vy * stageSpeed;
    }
  }

  limitSpeed() {
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed > this.maxSpeed) {
      this.vx = (this.vx / speed) * this.maxSpeed;
      this.vy = (this.vy / speed) * this.maxSpeed;
    }
    const minSpeed = this.maxSpeed * 0.35;
    if (speed < minSpeed && speed > 0) {
      this.vx = (this.vx / speed) * minSpeed;
      this.vy = (this.vy / speed) * minSpeed;
    }
  }

  separation(neighbors) {
    let steerX = 0;
    let steerY = 0;
    let count = 0;

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other === this || !other.isAlive) continue;
      const dist = this.distanceTo(other);
      if (dist > 0 && dist < this.separationRadius) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        steerX += dx / (dist * dist);
        steerY += dy / (dist * dist);
        count++;
      }
    }

    if (count > 0) {
      steerX /= count;
      steerY /= count;
      const mag = Math.sqrt(steerX * steerX + steerY * steerY);
      if (mag > 0) {
        steerX = (steerX / mag) * this.maxForce;
        steerY = (steerY / mag) * this.maxForce;
      }
    }
    return { x: steerX, y: steerY };
  }

  alignment(neighbors) {
    let avgVx = 0;
    let avgVy = 0;
    let count = 0;

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other === this || !other.isAlive || other.state === 'perching') continue;
      avgVx += other.vx;
      avgVy += other.vy;
      count++;
    }

    if (count > 0) {
      avgVx /= count;
      avgVy /= count;
      let steerX = avgVx - this.vx;
      let steerY = avgVy - this.vy;
      const mag = Math.sqrt(steerX * steerX + steerY * steerY);
      if (mag > this.maxForce) {
        steerX = (steerX / mag) * this.maxForce;
        steerY = (steerY / mag) * this.maxForce;
      }
      return { x: steerX, y: steerY };
    }
    return { x: 0, y: 0 };
  }

  cohesion(neighbors) {
    let centerX = 0;
    let centerY = 0;
    let count = 0;

    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other === this || !other.isAlive) continue;
      centerX += other.x;
      centerY += other.y;
      count++;
    }

    if (count > 0) {
      centerX /= count;
      centerY /= count;
      const dx = centerX - this.x;
      const dy = centerY - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0) {
        const desiredVx = (dx / dist) * this.maxSpeed;
        const desiredVy = (dy / dist) * this.maxSpeed;
        let steerX = desiredVx - this.vx;
        let steerY = desiredVy - this.vy;
        const mag = Math.sqrt(steerX * steerX + steerY * steerY);
        if (mag > this.maxForce) {
          steerX = (steerX / mag) * this.maxForce;
          steerY = (steerY / mag) * this.maxForce;
        }
        return { x: steerX, y: steerY };
      }
    }
    return { x: 0, y: 0 };
  }

  flock(birds) {
    const neighbors = this.getNeighbors(birds);
    if (neighbors.length === 0) return { x: 0, y: 0 };

    const sep = this.separation(neighbors);
    const ali = this.alignment(neighbors);
    const coh = this.cohesion(neighbors);

    return {
      x: sep.x * this.separationWeight + ali.x * this.alignmentWeight + coh.x * this.cohesionWeight,
      y: sep.y * this.separationWeight + ali.y * this.alignmentWeight + coh.y * this.cohesionWeight
    };
  }

  getNeighbors(birds) {
    const neighbors = [];
    const rSq = this.perceptionRadius * this.perceptionRadius;
    for (let i = 0; i < birds.length; i++) {
      const other = birds[i];
      if (other === this || !other.isAlive) continue;
      const dx = other.x - this.x;
      const dy = other.y - this.y;
      if (dx * dx + dy * dy < rSq) {
        neighbors.push(other);
      }
    }
    return neighbors;
  }

  seekFood(world, ants) {
    const hungerFactor = this.energy < 80 ? 1.8 : 1.0;
    let targetX = null;
    let targetY = null;
    let minDist = this.perceptionRadius * 1.25;

    const nearestPlant = world.getNearestPlant(this.x, this.y, minDist);
    if (nearestPlant) {
      const dist = this.distanceTo(nearestPlant);
      if (dist < minDist) {
        minDist = dist;
        targetX = nearestPlant.x;
        targetY = nearestPlant.y;
      }
    }

    // 较饥饿时俯冲捕食地表蚂蚁
    if (this.energy < CONFIG.INITIAL_ENERGY * 0.48 && ants && ants.length > 0) {
      for (let i = 0; i < ants.length; i++) {
        const ant = ants[i];
        if (!ant.isAlive || ant.isInsideNest) continue;
        const dist = this.distanceTo(ant);
        if (dist < minDist) {
          minDist = dist;
          targetX = ant.x;
          targetY = ant.y;
        }
      }
    }

    if (targetX !== null) {
      return this.steerToward(targetX, targetY, hungerFactor);
    }
    return { x: 0, y: 0 };
  }

  checkWaterDrink(world, particles = null) {
    if (this.drinkCooldown > 0 || this.fatigue < 25) return;
    if (world.isInWater && world.isInWater(this.x, this.y, 4)) {
      this.fatigue = Math.max(0, this.fatigue - 22);
      this.drinkCooldown = 260;
      if (particles) {
        particles.emitRing(this.x, this.y, 'rgba(125, 211, 252, 0.55)', 18, 20, 1.2);
      }
    }
  }

  checkFoodPickup(world, ants, particles = null) {
    const eatRadius = this.size + 4;

    const nearestPlant = world.getNearestPlant(this.x, this.y, eatRadius);
    if (nearestPlant && nearestPlant.isEdible()) {
      const bite = nearestPlant.takeBite();
      this.energy = Math.min(CONFIG.INITIAL_ENERGY * 1.8, this.energy + bite.energy);
      this.foodEaten++;
      if (particles) {
        particles.emitSpark(nearestPlant.x, nearestPlant.y, nearestPlant.color, 4, 1.2, 2.0, 18);
      }
      return;
    }

    if (this.energy < CONFIG.INITIAL_ENERGY * 0.55) {
      for (let i = 0; i < ants.length; i++) {
        const ant = ants[i];
        if (!ant.isAlive || ant.isInsideNest) continue;
        if (this.distanceTo(ant) < eatRadius) {
          // 兵蚁会反击啄伤鸟类
          if (ant.caste === 'soldier') {
            this.takeDamage(6, particles);
          }
          ant.die();
          this.kills++;
          this.energy = Math.min(CONFIG.INITIAL_ENERGY * 1.8, this.energy + CONFIG.FOOD_ENERGY * 0.35);
          if (particles) {
            particles.emitSpark(ant.x, ant.y, ant.color, 4, 1.4, 2.0, 16);
          }
          return;
        }
      }
    }
  }

  findNearbyPredator(predators, light = { isNight: false }) {
    let nearest = null;
    let minDist = this.perceptionRadius;

    for (let i = 0; i < predators.length; i++) {
      const predator = predators[i];
      if (!predator.isAlive) continue;
      if (!SPECIES.bird.predators.includes(predator.type)) continue;

      const dist = this.distanceTo(predator);
      const camoMult = predator.hasCamoTrait ? 0.6 : 1.0;
      if (predator.type === 'snake' && predator.state === 'ambush') {
        const stealthMult = predator.isConcealed ? 0.2 : 0.3;
        const nightMult = light.isNight ? 0.75 : 1.0;
        if (dist > this.perceptionRadius * stealthMult * nightMult * camoMult) {
          continue;
        }
      } else if (dist > this.perceptionRadius * camoMult) {
        continue;
      }

      if (dist < minDist) {
        minDist = dist;
        nearest = predator;
      }
    }
    return nearest;
  }

  flee(predator) {
    const dx = this.x - predator.x;
    const dy = this.y - predator.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 0) {
      const fleeX = (dx / dist) * this.maxSpeed;
      const fleeY = (dy / dist) * this.maxSpeed;
      let steerX = fleeX - this.vx;
      let steerY = fleeY - this.vy;
      const mag = Math.sqrt(steerX * steerX + steerY * steerY);
      if (mag > this.maxForce * 3) {
        steerX = (steerX / mag) * this.maxForce * 3;
        steerY = (steerY / mag) * this.maxForce * 3;
      }
      return { x: steerX, y: steerY };
    }
    return { x: 0, y: 0 };
  }

  reproduce() {
    const cost = ReproductionUtils.getReproductionCost(this.type);
    this.energy -= cost * 0.5;
    this.reproductionCooldown = ReproductionUtils.getReproductionCooldown(this.type);
    this.offspringCount++;

    const childGene = this.mutateGene();
    const offset = ReproductionUtils.getSpawnOffset(this.type);
    const child = new Bird(this.x + offset.offsetX, this.y + offset.offsetY, childGene);
    child.generation = this.generation + 1;
    child.energy = ReproductionUtils.getOffspringEnergy(this.type);
    child.resetAsJuvenile();
    child.vx = this.vx + (Math.random() - 0.5) * 2;
    child.vy = this.vy + (Math.random() - 0.5) * 2;
    child.limitSpeed();
    this.mateGene = null;
    return child;
  }

  drawShadow(ctx) {
    if (!this.isAlive) return;
    const alt = this.state === 'perching' ? 3 : 13;
    const s = this.size * (this.state === 'perching' ? 0.85 : 0.72);
    ctx.save();
    ctx.translate(this.x + alt * 0.75, this.y + alt);
    let angle = 0;
    if (Math.abs(this.vx) > 0.08 || Math.abs(this.vy) > 0.08) {
      angle = Math.atan2(this.vy, this.vx);
    }
    ctx.rotate(angle);
    ctx.fillStyle = this.state === 'perching' ? 'rgba(0, 0, 0, 0.24)' : 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.1, s * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  draw(ctx) {
    if (!this.isAlive) return;

    ctx.save();
    ctx.translate(this.x, this.y);

    let angle = 0;
    if (Math.abs(this.vx) > 0.08 || Math.abs(this.vy) > 0.08) {
      angle = Math.atan2(this.vy, this.vx);
    }
    ctx.rotate(angle);

    const s = this.size;
    const wingDark = shiftHexHue('#1e40af', this.gene.hueShift || 0, -6);
    const bellyColor = shiftHexHue('#93c5fd', this.gene.hueShift || 0, 8);

    if (this.state === 'perching') {
      // 优雅收翼栖息轮廓
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(-s * 0.15, 0, s * 0.95, s * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      // 尾羽
      ctx.fillStyle = wingDark;
      ctx.beginPath();
      ctx.moveTo(-s * 0.9, -s * 0.22);
      ctx.lineTo(-s * 1.45, -s * 0.35);
      ctx.lineTo(-s * 1.35, 0);
      ctx.lineTo(-s * 1.45, s * 0.35);
      ctx.lineTo(-s * 0.9, s * 0.22);
      ctx.closePath();
      ctx.fill();

      // 头部与眼神
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(s * 0.68, 0, s * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(s * 0.78, -s * 0.14, s * 0.11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(s * 1.02, -s * 0.12);
      ctx.lineTo(s * 1.4, 0);
      ctx.lineTo(s * 1.02, s * 0.12);
      ctx.closePath();
      ctx.fill();
    } else {
      // 贝塞尔流线羽翼（带翼尖渐暗）
      const flap = Math.sin(this.wingPhase);
      const wingSpan = s * (0.75 + 0.65 * flap);
      const sweep = -s * (0.45 + 0.25 * flap);

      // 展开扇形尾羽
      ctx.fillStyle = wingDark;
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, 0);
      ctx.lineTo(-s * 1.35, -s * 0.42);
      ctx.lineTo(-s * 1.2, 0);
      ctx.lineTo(-s * 1.35, s * 0.42);
      ctx.closePath();
      ctx.fill();

      // 双翼主羽
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.moveTo(s * 0.65, 0);
      ctx.quadraticCurveTo(s * 0.15, -wingSpan * 0.85, sweep, -wingSpan);
      ctx.quadraticCurveTo(-s * 0.55, -wingSpan * 0.45, -s * 0.6, 0);
      ctx.quadraticCurveTo(-s * 0.55, wingSpan * 0.45, sweep, wingSpan);
      ctx.quadraticCurveTo(s * 0.15, wingSpan * 0.85, s * 0.65, 0);
      ctx.closePath();
      ctx.fill();

      // 翼纹与浅色胸脊
      ctx.strokeStyle = bellyColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(s * 0.4, -s * 0.15);
      ctx.quadraticCurveTo(0, -wingSpan * 0.55, sweep * 0.9, -wingSpan * 0.78);
      ctx.moveTo(s * 0.4, s * 0.15);
      ctx.quadraticCurveTo(0, wingSpan * 0.55, sweep * 0.9, wingSpan * 0.78);
      ctx.stroke();

      // 流线身体与头部
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(s * 0.28, 0, s * 0.85, s * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // 头部高光冠羽
      ctx.fillStyle = bellyColor;
      ctx.beginPath();
      ctx.ellipse(s * 0.78, 0, s * 0.35, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // 明亮喙部
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(s * 1.05, -s * 0.13);
      ctx.lineTo(s * 1.55, 0);
      ctx.lineTo(s * 1.05, s * 0.13);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
