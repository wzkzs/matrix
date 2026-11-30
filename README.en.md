# 🦎 Biological Evolution Simulator · Matrix Ecosystem

[简体中文](./README.md) | **English**

An HTML5 Canvas artificial life & 3D-layered ecosystem simulator featuring multi-channel Ant Colony Optimization (ACO), Boids flocking, rival colony turf wars, an aerial-to-ground food web, heritable mutation traits, and interactive creator sandbox tools.

## ✨ Highlights

- **Five Species & Food Web (`Plants → Ants/Birds → Anteaters/Snakes → Hawks`)**
  - 🐜 **Ant (Worker & Soldier)** — Multi-channel glowing pheromones (`food`, `home`, `alarm`), obstacle routing, **inter-colony turf wars** between rival nests, colony gene-pool evolution, and daughter-colony swarming
  - 🐦 **Bird (Boids)** — Flocking flight with curved feathered wings & altitude ground shadows, tree canopy perching, pond drinking, **collective mobbing** against exposed snakes, and ant swooping
  - 🦡 **Anteater** — Sniffs pheromone trails, lashes a sticky tongue, raids nests, recoils from soldier stings, and naps when satiated
  - 🐍 **Snake** — Seamless tapered polygon body, seeks bush cover for coiled ambush, lunges with fangs & strike trails, and rests in low-metabolism digestion
  - 🦅 **Hawk (Aerial Apex Predator)** — Soars in wide thermals, scans for exposed snakes and stray birds, dives at high speed, and perches in trees at night

- **Heritable Mutation Traits & Bio-Lab Inspector**
  - **Evolutionary Traits**: Rare mutations and Mutagen waves can awaken `⚡ Swift`, `👁️ Hawkeye`, `🛡️ Titan`, `🫥 Camo`, and `🌱 Efficient` traits passed down through sexual `crossover`
  - **Interactive Bio-Lab**: Click any creature (`🔍` or `Alt+Click`) to inspect live stats/traits and directly **Feed (`🍎`)**, **Mutate (`🧬`)**, **Breed (`🥚`)**, or **Follow (`🎯`)**
  - **Champions**: High-achieving veterans and pioneers earn a `👑` crown aura

- **Creator Powers, Live Chronicle & Zen Mode**
  - **God Powers**: `☄️ Meteor` (shockwave & scorched crater succession), `🧬 Mutagen Pulse` (area-of-effect genetic leaps), `🌧️ Rain`, `🌱 Food Clusters`, `🪨 Rock Obstacles`
  - **Clickable Nature Chronicle (`📜`)**: Narrates colony splits, generation breakthroughs, hawk hunts, and weather shifts — click any event to pan & focus on the moment
  - **Procedural Web Audio (`🔊`)**: Zero-asset synthesized ambient & event audio (muted by default)
  - **Zen Mode (`👁️` / `H`)**: Hide all floating HUD panels for pure observation

## 🎮 Controls

### Desktop
| Action | Description |
|--------|-------------|
| Left Click | Place species/food/rock or unleash Meteor / Mutagen |
| Left Click + Drag | Dynamically scatter a batch of individuals |
| Right / Middle / Shift+Left Drag | Pan camera |
| Mouse Wheel | Zoom centered on cursor |
| Alt+Click or 🔍 Inspect Tool | Open creature/nest Bio-Lab Inspector |
| Space | Pause / Resume |
| 1 / 2 / 3 | Switch 1x / 2x / 4x speed |
| P | Cycle pheromone layers (All / Food & Alarm / Off) |
| C | Toggle population & gene evolution chart |
| H | Toggle Zen mode (hide/show floating HUD) |
| F | Toggle camera follow on inspected target |
| R | Reset current preset |

## 🚀 Quick Start

Open `index.html` directly in your browser, or run a local static server:

```bash
npx serve .
# Visit http://localhost:3000
```

## 📜 License

MIT License
