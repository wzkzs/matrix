// ==================== 游戏配置 ====================
// 全局配置常量与物种配置

const CONFIG = {
  WORLD_WIDTH: 2600,
  WORLD_HEIGHT: 1900,

  // 食物与植物
  FOOD_SPAWN_RATE: 0.55,
  MAX_FOOD: 200,
  FOOD_ENERGY: 95,

  // 能量与代谢
  INITIAL_ENERGY: 200,
  MOVE_COST: 0.03,
  REPRODUCTION_THRESHOLD: 185,
  REPRODUCTION_COST: 55,

  // 进化
  MUTATION_RATE: 0.22,
  MUTATION_AMOUNT: 0.25,

  // 信息素
  PHEROMONE_DEPOSIT: 12,
  PHEROMONE_EVAPORATION: 0.995,

  // 时间与天气
  DAY_LENGTH: 3600, // 约60秒一个昼夜（1x速）
  WEATHER_CHECK_INTERVAL: 1200,

  // 性能与种群软上限
  MAX_CREATURES: 480,
  MAX_ANTS_GLOBAL: 260,
  MAX_BIRDS_GLOBAL: 140,
  MAX_PARTICLES: 360
};

// 物种配置
const SPECIES = {
  ant: {
    name: '蚂蚁',
    icon: '🐜',
    color: '#D97724',
    size: 3.2,
    baseGene: { speed: 1.9, perception: 68, size: 1.0, hueShift: 0 },
    baseLifespan: 3400,
    baseHp: 22,
    prey: [],
    predators: ['anteater', 'bird']
  },
  bird: {
    name: '鸟',
    icon: '🐦',
    color: '#4B7BEC',
    size: 8,
    baseGene: { speed: 4.6, perception: 75, size: 3.0, hueShift: 0 },
    baseLifespan: 5800,
    baseHp: 45,
    prey: ['ant', 'food'],
    predators: ['snake', 'hawk']
  },
  anteater: {
    name: '食蚁兽',
    icon: '🦡',
    color: '#7C7D87',
    size: 20,
    baseGene: { speed: 2.9, perception: 125, size: 8.0, hueShift: 0 },
    baseLifespan: 7600,
    baseHp: 140,
    prey: ['ant'],
    predators: []
  },
  snake: {
    name: '蛇',
    icon: '🐍',
    color: '#2D9B4E',
    size: 18,
    baseGene: { speed: 3.6, perception: 100, size: 5.0, hueShift: 0 },
    baseLifespan: 8200,
    baseHp: 120,
    prey: ['bird'],
    predators: ['hawk']
  },
  hawk: {
    name: '鹰',
    icon: '🦅',
    color: '#B45309',
    size: 16,
    baseGene: { speed: 5.4, perception: 155, size: 6.2, hueShift: 0 },
    baseLifespan: 9200,
    baseHp: 135,
    prey: ['snake', 'bird'],
    predators: []
  }
};

// 可遗传的稀有进化特性
const MUTATION_TRAITS = {
  swift: { key: 'swift', name: '疾风', icon: '⚡', color: '#38bdf8', desc: '移动速度 +22%' },
  hawkeye: { key: 'hawkeye', name: '鹰眼', icon: '👁️', color: '#facc15', desc: '感知范围 +32%' },
  titan: { key: 'titan', name: '巨体', icon: '🛡️', color: '#f97316', desc: '生命 +40% · 体型 +15%' },
  camo: { key: 'camo', name: '拟态', icon: '🫥', color: '#a78bfa', desc: '更难被天敌或猎物察觉' },
  efficient: { key: 'efficient', name: '节能', icon: '🌱', color: '#4ade80', desc: '能量消耗 -25%' }
};

// 颜色辅助：基于基础 hex 与遗传色相偏移生成颜色
function shiftHexHue(hex, hueShiftDeg = 0, lightnessDelta = 0) {
  if (!hueShiftDeg && !lightnessDelta) return hex;
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;

  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  h = ((h * 360 + hueShiftDeg) % 360 + 360) % 360;
  l = Math.max(12, Math.min(82, l * 100 + lightnessDelta));
  return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l)}%)`;
}
