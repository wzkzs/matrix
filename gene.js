// ==================== 基因、繁殖与生命周期系统 ====================

const GeneUtils = {
  createDefaultGene(speciesType) {
    const species = SPECIES[speciesType];
    if (!species) {
      return { speed: 1, perception: 30, size: 1, hueShift: 0, traits: [] };
    }
    return { ...species.baseGene, traits: [] };
  },

  /**
   * 基因变异（包含轻微自然个体差异、色相漂移与稀有特性觉醒）
   */
  mutate(parentGene, mutationRate = CONFIG.MUTATION_RATE, mutationAmount = CONFIG.MUTATION_AMOUNT, bonusTraitChance = 0.04) {
    const mutateValue = (value, minValue, maxValue) => {
      if (Math.random() < mutationRate) {
        const change = (Math.random() - 0.5) * 2 * mutationAmount;
        const newValue = value * (1 + change);
        return Math.max(minValue, Math.min(maxValue, newValue));
      }
      return value;
    };

    let hueShift = parentGene.hueShift || 0;
    if (Math.random() < mutationRate * 0.9) {
      hueShift += (Math.random() - 0.5) * 18;
      hueShift = Math.max(-42, Math.min(42, hueShift));
    }

    const traits = [];
    const parentTraits = Array.isArray(parentGene.traits) ? parentGene.traits : [];
    for (let i = 0; i < parentTraits.length; i++) {
      if (Math.random() < 0.88) traits.push(parentTraits[i]);
    }
    if (traits.length < 2 && Math.random() < bonusTraitChance) {
      const keys = Object.keys(MUTATION_TRAITS);
      const pick = keys[Math.floor(Math.random() * keys.length)];
      if (!traits.includes(pick)) traits.push(pick);
    }

    return {
      speed: mutateValue(parentGene.speed, 0.6, 12),
      perception: mutateValue(parentGene.perception, 18, 260),
      size: mutateValue(parentGene.size, 0.4, 12),
      hueShift,
      traits
    };
  },

  grantRandomTrait(gene) {
    const traits = Array.isArray(gene.traits) ? [...gene.traits] : [];
    const keys = Object.keys(MUTATION_TRAITS).filter(k => !traits.includes(k));
    if (keys.length === 0) return null;
    const pick = keys[Math.floor(Math.random() * keys.length)];
    if (traits.length >= 2) traits.shift();
    traits.push(pick);
    gene.traits = traits;
    return pick;
  },

  /**
   * 有性基因交叉（融合双亲特征）
   */
  crossover(gene1, gene2) {
    const blend = (a, b) => {
      const r = Math.random();
      if (r < 0.35) return a;
      if (r < 0.7) return b;
      return (a + b) * 0.5;
    };
    const pool = new Set([...(gene1.traits || []), ...(gene2.traits || [])]);
    const traits = [];
    for (const t of pool) {
      if (traits.length < 2 && Math.random() < 0.78) traits.push(t);
    }
    return {
      speed: blend(gene1.speed, gene2.speed),
      perception: blend(gene1.perception, gene2.perception),
      size: blend(gene1.size, gene2.size),
      hueShift: blend(gene1.hueShift || 0, gene2.hueShift || 0),
      traits
    };
  },

  calculateFitness(gene, speciesType) {
    const weights = {
      ant: { speed: 0.35, perception: 0.4, size: 0.25 },
      bird: { speed: 0.4, perception: 0.35, size: 0.25 },
      anteater: { speed: 0.25, perception: 0.5, size: 0.25 },
      snake: { speed: 0.35, perception: 0.4, size: 0.25 },
      hawk: { speed: 0.45, perception: 0.35, size: 0.2 }
    };

    const w = weights[speciesType] || { speed: 0.33, perception: 0.33, size: 0.34 };
    const baseGene = SPECIES[speciesType]?.baseGene || { speed: 1, perception: 30, size: 1 };

    return (
      (gene.speed / baseGene.speed) * w.speed +
      (gene.perception / baseGene.perception) * w.perception +
      (gene.size / baseGene.size) * w.size
    );
  },

  formatGene(gene) {
    return {
      speed: gene.speed.toFixed(2),
      perception: gene.perception.toFixed(1),
      size: gene.size.toFixed(2),
      traits: Array.isArray(gene.traits) ? gene.traits : []
    };
  }
};

const ReproductionUtils = {
  canReproduce(creature, threshold = null) {
    if (!creature.isAlive) return false;
    if (creature.stage && creature.stage !== 'adult') return false;
    if (creature.reproductionCooldown && creature.reproductionCooldown > 0) {
      return false;
    }

    const speciesThresholds = {
      ant: CONFIG.REPRODUCTION_THRESHOLD,
      bird: CONFIG.REPRODUCTION_THRESHOLD * 1.05,
      anteater: CONFIG.REPRODUCTION_THRESHOLD * 1.9,
      snake: CONFIG.REPRODUCTION_THRESHOLD * 2.05,
      hawk: CONFIG.REPRODUCTION_THRESHOLD * 2.35
    };

    const requiredEnergy = threshold || speciesThresholds[creature.type] || CONFIG.REPRODUCTION_THRESHOLD;
    return creature.energy >= requiredEnergy;
  },

  getReproductionCooldown(speciesType) {
    const cooldowns = {
      ant: 300,
      bird: 420,
      anteater: 1450,
      snake: 1750,
      hawk: 2200
    };
    return cooldowns[speciesType] || 600;
  },

  getPregnancyDuration(speciesType) {
    const durations = {
      ant: 160,
      bird: 280,
      anteater: 480,
      snake: 420,
      hawk: 540
    };
    return durations[speciesType] || 300;
  },

  getReproductionCost(speciesType) {
    const costs = {
      ant: CONFIG.REPRODUCTION_COST,
      bird: CONFIG.REPRODUCTION_COST * 1.15,
      anteater: CONFIG.REPRODUCTION_COST * 1.8,
      snake: CONFIG.REPRODUCTION_COST * 1.8,
      hawk: CONFIG.REPRODUCTION_COST * 2.1
    };
    return costs[speciesType] || CONFIG.REPRODUCTION_COST;
  },

  getOffspringEnergy(speciesType) {
    const initialBySpecies = {
      ant: CONFIG.INITIAL_ENERGY * 0.85,
      bird: CONFIG.INITIAL_ENERGY * 0.8,
      anteater: CONFIG.INITIAL_ENERGY * 1.15,
      snake: CONFIG.INITIAL_ENERGY * 1.15,
      hawk: CONFIG.INITIAL_ENERGY * 1.3
    };
    return initialBySpecies[speciesType] || CONFIG.INITIAL_ENERGY * 0.8;
  },

  getSpawnOffset(speciesType) {
    const offsets = {
      ant: 20,
      bird: 30,
      anteater: 40,
      snake: 45,
      hawk: 55
    };
    const range = offsets[speciesType] || 25;
    return {
      offsetX: (Math.random() - 0.5) * range,
      offsetY: (Math.random() - 0.5) * range
    };
  }
};

const DeathUtils = {
  shouldDie(creature) {
    if (creature.energy <= 0) return true;
    if (creature.hp !== undefined && creature.hp <= 0) return true;
    if (creature.maxAge && creature.age >= creature.maxAge) return true;
    return false;
  },

  getDeathReason(creature) {
    if (creature.hp !== undefined && creature.hp <= 0) return 'predation_or_combat';
    if (creature.energy <= 0) return 'starvation';
    if (creature.maxAge && creature.age >= creature.maxAge) return 'old_age';
    return 'unknown';
  },

  handleDeath(creature, world = null, particles = null) {
    if (!creature.isAlive && creature._deathHandled) return;
    if (!this.shouldDie(creature) && creature.isAlive) return;

    creature.isAlive = false;
    creature._deathHandled = true;

    if (particles) {
      particles.emitSpark(creature.x, creature.y, '#94a3b8', 5, 1.1, 2.0, 20);
    }

    // 尸体分解进入腐殖营养循环（非被直接吞食的死亡才会留下较大尸体养分）
    const reason = this.getDeathReason(creature);
    if (world && reason !== 'predation_or_combat' && Math.random() < 0.85) {
      const plantCount = creature.type === 'ant' ? 1 : 2;
      if (world.addNutrientSpot) {
        world.addNutrientSpot(creature.x, creature.y, plantCount);
      } else {
        world.spawnPlant(creature.x, creature.y);
      }
    }
  }
};
