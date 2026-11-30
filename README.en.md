# 🦎 Biological Evolution Simulator · Matrix Ecosystem

[简体中文](./README.md) | **English**

An HTML5 Canvas artificial life & ecosystem simulator featuring multi-channel Ant Colony Optimization (ACO), Boids flocking, ambush & pursuit predation, genetic crossover evolution, and dynamic natural environments.

## ✨ Highlights

- **Four Species & Food Web**
  - 🐜 **Ant (Worker & Soldier Castes)** — Multi-channel pheromones (`food`, `home`, `alarm`), obstacle avoidance around rocks and ponds, soldier defense bites, colony gene pool evolution, and daughter-colony swarming
  - 🐦 **Bird (Boids)** — Flocking flight with dynamic wing-flapping, tree canopy perching, pond drinking, flock predator alerts, and opportunistic ant swooping when hungry
  - 🦡 **Anteater** — Sniffs ant pheromone trails, lashes a sticky tongue to catch ants, raids nests for stored food, rests when full, and recoils after repeated soldier bites
  - 🐍 **Snake** — Seeks bush cover, coils into stealthy ambush posture, lunges with high-speed strike trails, and rests in low-metabolism ectothermic digestion cycles

- **Living Terrain, Day/Night & Weather**
  - **Procedural Terrain**: Water ponds, berry-dropping trees, ambush bushes, and boulders that drive emergent ACO shortest-path routing
  - **Multi-stage Plants & Nutrient Cycle**: Herbs, flowers, and berries support multiple harvest bites so ant trails visibly form foraging highways; decomposing corpses enrich soil into new sprouts
  - **Day/Night & Weather**: Smooth Dawn/Day/Dusk/Night cycle with fireflies, plus Clear/Rain/Drought weather shifts (rain accelerates plant growth and washes pheromone trails)

- **Genetics, Lifecycle & Interactive Tools**
  - **Lifecycle**: Juvenile → Adult → Elder growth stages with natural lifespans and HP
  - **Inheritance & Evolution**: Sexual crossover + random mutations in speed, perception, size, and subtle heritable hue shifts
  - **Inspector, Telemetry & Presets**: Inspect and camera-follow any creature or ant nest, watch live population & gene evolution charts, navigate via minimap, trigger rain, place food/rocks, switch `1x/2x/4x` speed, and explore 4 built-in presets

## 🎮 Controls

### Desktop
| Action | Description |
|--------|-------------|
| Left Click | Place selected species, food cluster, or rock obstacle |
| Left Click + Drag | Dynamically scatter a batch of individuals |
| Right / Middle / Shift+Left Drag | Pan camera |
| Mouse Wheel | Zoom centered on cursor |
| Alt+Click or 🔍 Inspect Tool | Inspect creature or ant nest |
| Space | Pause / Resume |
| 1 / 2 / 3 | Switch 1x / 2x / 4x simulation speed |
| P | Cycle pheromone layers (All / Food & Alarm / Off) |
| C | Toggle population & gene evolution chart |
| F | Toggle camera follow on inspected target |
| R | Reset current preset |

### Mobile
| Action | Description |
|--------|-------------|
| Tap | Place tool / inspect target |
| One-finger Drag | Pan map |
| Two-finger Pinch | Zoom view |

## 🚀 Quick Start

Open `index.html` directly in your browser, or run a local static server:

```bash
npx serve .
# Visit http://localhost:3000
```

## 📁 Project Structure

```
├── index.html      # Page layout, toolbar, and floating HUD panels
├── styles.css      # Responsive dark theme UI styles
├── config.js       # Global config, species definitions, and color helpers
├── spatial.js      # Spatial hash grid, particle effects, and stats tracker
├── world.js        # Procedural terrain, multi-serving plants, day/night & weather
├── pheromone.js    # 3-channel pheromone grid (food / home / alarm)
├── gene.js         # Mutation, sexual crossover, reproduction & decomposition
├── creature.js     # Creature base class (lifecycle, obstacle avoidance, mating, HP)
├── ant.js          # Worker/Soldier ants & evolving/swarming AntNest
├── bird.js         # Boids birds with tree perching, drinking & alerts
├── predator.js     # Trail-sniffing Anteater & bush-coiling ambush Snake
├── ui.js           # Live population/gene chart, inspector & minimap renderers
└── main.js         # Main loop, spatial queries, presets & input handling
```

## 📜 License

MIT License
