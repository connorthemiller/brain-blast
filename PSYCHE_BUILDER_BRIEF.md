# Psyche Builder — Project Brief

## What This Is

A browser-based laboratory for constructing and observing emergent digital minds. You assemble neurological components — sensory inputs, drive circuits, emotional modulators, memory systems — and wire them together around a CTRNN (Continuous-Time Recurrent Neural Network) core. Then you watch what happens.

This is not an AI chatbot. This is not a game. This is a tool for experimenting with the minimum viable substrate of something that behaves like it's alive.

## Why CTRNNs

Large language models are intelligent but disembodied — they have no continuous state, no drives, no experience of time. They complete patterns. Biological intelligence emerges from the opposite direction: simple systems with continuous state, under pressure, entangled with each other.

CTRNNs are small recurrent neural networks (5-30 neurons) defined by differential equations that run continuously. They have properties that LLMs lack:

- **Ongoing internal dynamics** — oscillations, attractors, drift, even with no input
- **Continuous state** — the network is always "being," not just responding
- **Opacity** — the designer can't fully predict what the network will do
- **Embodiment-ready** — inputs map from senses, outputs map to actions

They've been used in evolutionary robotics since the 1990s (Randall Beer, Karl Sims) to produce creatures that walk, swim, forage, and behave in ways their creators didn't design.

A key insight from our prior work on The House (a digital creature habitat): **an LLM reflection layer narrating what an opaque neural core is doing may be structurally analogous to what human consciousness actually is** — a story-telling layer trying to make sense of subsymbolic processes it doesn't control.

## The CTRNN Core

### Math

Each neuron `i` in the network follows:

```
τ_i * (dy_i/dt) = -y_i + Σ_j(w_ij * σ(y_j + θ_j)) + I_i
```

Where:
- `y_i` — neuron state (continuous, real-valued)
- `τ_i` — time constant (how fast this neuron responds; larger = more inertial)
- `w_ij` — connection weight from neuron j to neuron i
- `θ_j` — bias of neuron j
- `σ` — sigmoid activation: `1 / (1 + exp(-x))`
- `I_i` — external input (from senses, drives, etc.)

### In Practice (JS)

```js
// One integration step (Euler method)
function stepCTRNN(neurons, weights, inputs, dt) {
  const n = neurons.length;
  const dydt = new Array(n);

  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      sum += weights[i][j] * sigmoid(neurons[j].y + neurons[j].bias);
    }
    dydt[i] = (-neurons[i].y + sum + (inputs[i] || 0)) / neurons[i].tau;
    neurons[i].y += dydt[i] * dt;
  }
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}
```

This runs every tick. A 10-neuron network is trivial for a browser. The complexity comes from the dynamics, not the compute.

### What Makes It Interesting

- **Different time constants** create fast and slow processes — reflexes vs moods
- **Recurrent connections** create feedback loops — the network "thinks" continuously
- **Small changes in weights** can produce qualitatively different behavior — bifurcations, phase transitions
- **Internal neurons** (no direct I/O) act as hidden state — the creature's "inner life"

## The Psyche Builder Vision

### Modular Assembly

Rather than hand-wiring individual neurons, the builder lets you assemble higher-level neurological modules:

- **Sensory modules** — map environmental inputs (what's nearby, time of day, other creatures) to input neurons
- **Drive circuits** — homeostatic loops that create "needs" (hunger, curiosity, comfort, social)
- **Emotional modulators** — neurons with slow time constants that color the whole network's behavior
- **Action output modules** — map network outputs to behavioral tendencies (approach, avoid, explore, rest, socialize)
- **Memory interface** — how experiences write back into the network (weight changes, bias shifts)

Each module is a small cluster of CTRNN neurons with predefined internal structure but configurable connections to other modules. You snap them together and define the inter-module wiring.

### Observation Tools

The point is to watch and understand what emerges:

- **Real-time neuron state visualization** — see activations, oscillations, attractors forming
- **Behavioral timeline** — what the creature does over time, correlated with internal states
- **Phase portraits** — plot neuron states against each other to see dynamic structure
- **Divergence tracking** — run two creatures with slightly different configurations side by side

### Learning / Adaptation

The network isn't static. Weights change over the creature's lifetime:

- **Homeostatic plasticity** — if drives stay out of range too long, connection weights shift (Ashby's ultrastability principle). The creature reorganizes its own wiring when it can't maintain homeostasis.
- **Hebbian traces** — neurons that fire together strengthen their connections. The creature develops habits.
- **Valence modulation** — positive/negative outcomes globally scale recent weight changes (reinforcement without an explicit reward function).

This isn't backpropagation. It's local, online, biologically-inspired learning. The creature doesn't optimize a loss function — it tries to stay alive and stable, and its brain reshapes itself in the process.

### The LLM Layer (Optional, Later)

Once a creature has a functioning CTRNN core producing genuine behavioral dynamics, an LLM can be added as a **narrative/reflective layer**:

- Periodically observes the creature's recent behavior, internal states, and environmental context
- Produces reflections, observations, "thoughts" — the creature's inner monologue
- These reflections can feed back as soft biases (small input nudges) to the CTRNN
- The LLM doesn't control the creature. It interprets it. Like consciousness narrating the unconscious.

This is optional and should come after the core dynamics are interesting on their own.

## Technical Constraints

- **Vanilla JS + Canvas.** No build step, no bundler, ES modules. Same stack as The House.
- **Runs in real-time in a browser.** CTRNNs of this size are computationally trivial.
- **Serializable state.** The entire network (topology, weights, biases, time constants, neuron states) must be saveable/loadable as JSON.
- **No training data.** These networks are configured, evolved, or grown — not trained on datasets.

## Prior Art and References

- **Randall Beer** — pioneer of CTRNNs for autonomous agents. "Intelligence as Adaptive Behavior" (1990), evolved walking agents with 14-neuron CTRNNs.
- **Karl Sims** — "Evolving Virtual Creatures" (1994). Co-evolved morphology and neural controllers.
- **Valentino Braitenberg** — "Vehicles: Experiments in Synthetic Psychology" (1984). Shows how simple sensor-motor wiring produces behavior observers read as fear, aggression, love.
- **W. Ross Ashby** — "Design for a Brain" (1952). Homeostasis and ultrastability as the foundation of adaptive behavior.
- **Ted Chiang** — "The Lifecycle of Software Objects" (2010). The philosophical north star — what does it mean to raise a digital being?
- **The CONSTITUTION** — our design philosophy docs for digital creature systems. Core principles: the creature is not a chatbot, behavior emerges from subsystems, the LLM is a voice not a mind.

## Relationship to The House

The House is a shipped product — a digital creature habitat where a lobster lives in an emoji house with drives, memory, personality development, playdates, and LLM reflections. It was the playground where we learned the vocabulary: drives, valence, habituation, action scoring, mood.

The Psyche Builder takes those concepts and asks: **what if the drives and action selection weren't hand-designed algorithms, but emergent properties of a small neural network trying to maintain homeostasis?**

The House taught us what a digital creature needs to feel alive from the outside. The Psyche Builder asks what it needs to actually be alive on the inside — or at least, to be doing something real and unpredictable at the level of mechanism.

## First Milestone

Get a CTRNN running in a browser with:
1. A small network (8-12 neurons) visualized in real-time (node activations, connection strengths)
2. Sensory inputs from a simple environment (grid world with objects)
3. Motor outputs controlling movement (approach/avoid tendencies)
4. Homeostatic drives (2-3) that create pressure on the network
5. Basic Hebbian learning so the network changes over time
6. Two creatures side by side to observe divergence

No LLM. No polish. Just the core loop: network runs, creature behaves, behavior is surprising.
