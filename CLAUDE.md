# Brain Blast — CLAUDE.md

## What This Is

A browser-based CTRNN (Continuous-Time Recurrent Neural Network) laboratory for constructing and observing emergent digital minds. Creatures are 10-neuron recurrent networks with sensory inputs, homeostatic drives, emotional modulators, and motor outputs, placed in a grid world. The point is to watch emergent behavior from simple neural dynamics — not to build a chatbot.

Part of the **Digital Psyche** strand. Builds on ideas from The House and the CONSTITUTION design philosophy. Biological north star: the lobster stomatogastric ganglion (30 neurons, multiple reconfigurable behaviors through neuromodulation).

## Stack

- **Vanilla JS + Canvas** — no build step, no bundler, ES modules only
- **No dependencies** — just open `index.html` in a browser
- Runs at 60fps with `requestAnimationFrame`

## Running

```bash
# Any static server works, or just open the file
open index.html
# or
python3 -m http.server 8000  # then visit localhost:8000
```

ES modules require serving over HTTP (not `file://`), so use a local server.

## Architecture

```
index.html           — entry point, canvas, controls
css/style.css        — dark theme styling
js/
  main.js            — init, simulation loop, controls
  ctrnn.js           — CTRNN core (neurons, weights, Euler integration, serialization)
  creature.js        — creature class (wraps CTRNN + senses + drives + learning)
  world.js           — grid world (food, hazards, walls)
  renderer.js        — canvas rendering (world, creatures, network visualization)
```

### Neuron Layout (12-neuron creature)

| Index | Type      | Label     | Tau | Purpose |
|-------|-----------|-----------|-----|---------|
| 0     | sensory   | food-dx   | 0.3 | Bearing X toward nearest food |
| 1     | sensory   | food-dy   | 0.3 | Bearing Y toward nearest food |
| 2     | sensory   | hazard-dx | 0.3 | Bearing X toward nearest hazard |
| 3     | sensory   | hazard-dy | 0.3 | Bearing Y toward nearest hazard |
| 4     | sensory   | wall      | 0.3 | Nearby wall count |
| 5     | drive     | hunger    | 3.0 | Hunger homeostatic pressure |
| 6     | drive     | safety    | 3.0 | Safety homeostatic pressure |
| 7     | modulator | mood      | 8.0 | Slow arousal/mood (colors all behavior) |
| 8     | internal  | int-a     | 1.0 | Hidden processing |
| 9     | internal  | int-b     | 1.5 | Hidden processing |
| 10    | motor     | move-x    | 0.5 | Horizontal movement tendency |
| 11    | motor     | move-y    | 0.5 | Vertical movement tendency |

### CTRNN Math

Each neuron: `τ_i * (dy_i/dt) = -y_i + Σ_j(w_ij * σ(y_j + θ_j)) + I_i`

- Euler integration per tick (dt = 0.1)
- Sigmoid activation with clamping to prevent overflow
- Time constants create fast (sensory, motor) and slow (drives, mood) dynamics

### Learning

- **Hebbian**: co-active neurons strengthen connections (with baseline subtraction to prevent runaway)
- **Weight decay**: connections slowly decay toward zero
- **Weight clamping**: bounded to [-6, 6]

## Key Design Principles (from CONSTITUTION & STOMATOGASTRIC.md)

1. **Prefer reconfiguration over addition** — don't add a new module for each behavior
2. **Endogenous activity** — creatures should "do things" even with no input
3. **Robustness through degeneracy** — many parameterizations should produce viable behavior
4. **Neuromodulation** — change parameter tuning, not module identity
5. **The LLM is a voice, not a mind** — narrative layer comes later, never controls

## First Milestone Checklist

- [x] CTRNN running in-browser with 12 neurons (directional sensing)
- [x] Real-time neuron activation visualization
- [x] Grid world with food and hazards
- [x] Sensory inputs from environment
- [x] Motor outputs controlling movement
- [x] 2 homeostatic drives (hunger, safety)
- [x] Basic Hebbian learning
- [x] Two creatures side by side for divergence observation
- [ ] Phase portraits / neuron-vs-neuron plots
- [ ] Behavioral timeline

## Future Directions

- More sensory modalities (other creatures, time-of-day)
- Homeostatic plasticity (Ashby's ultrastability)
- Valence modulation (reinforcement without explicit reward)
- Modular assembly UI (snap modules together)
- LLM narrative layer (observe + interpret, never control)
- Save/load creature state (serialization already in ctrnn.js)
