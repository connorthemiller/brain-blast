# The Stomatogastric Nervous System

The biological proof-of-concept for modular behavioral circuits, and the single most important biological reference for this project's architecture.

---

## What It Is

The stomatogastric ganglion (STG) is a neural circuit found in crustaceans (lobsters, crabs, crayfish) that controls the rhythmic movements of the stomach. It contains roughly **30 neurons**. It is the most completely characterized neural circuit in all of neuroscience — every neuron has been identified, every synapse mapped, every neuromodulatory input catalogued.

Despite its tiny size and seemingly mundane function (chewing food), the STG is one of the most important circuits in neuroscience because it demonstrates, in a fully understood system, principles that scale up to explain far more complex behavior.

---

## Why It Matters for This Project

The STG is not a metaphor. It is a **working proof** that the architecture this toolkit is built around actually produces the properties we want.

### 1. Small Parts, Complex Behavior

30 neurons. Multiple distinct, complex rhythmic motor patterns. The STG proves you do not need a large system to produce rich behavior — you need a **well-organized** system. This is the core argument for the toolkit approach: a small number of well-designed, well-interfaced subsystems can produce behavioral complexity that far exceeds what any individual part could generate.

### 2. The Same Circuit, Many Behaviors

The STG does not have one circuit per behavior. It has **one circuit** that can be reconfigured to produce **multiple distinct behavioral patterns**. The pyloric rhythm (~1 Hz, continuous) and the gastric mill rhythm (~0.1 Hz, episodic) are produced by overlapping subsets of the same neurons. The same physical hardware expresses different functional circuits depending on context.

**Toolkit lesson:** Subsystems should not be single-purpose. A well-designed module should be capable of participating in multiple behavioral patterns depending on how it's connected and modulated.

### 3. Neuromodulation as Reconfiguration

The key mechanism is **neuromodulation**. Modulatory neurons and hormones don't just turn the circuit on or off — they change the *properties* of individual neurons (firing thresholds, burst durations, synaptic strengths) in ways that reconfigure which functional circuit is active. A single bath application of a neuropeptide can switch the STG from one motor pattern to a completely different one.

**Toolkit lesson:** The interesting flexibility is not in swapping parts at the macro level — it is in **modulating the parameters** of existing parts. Each subsystem should expose tunable parameters that change its behavior without changing its identity. Configuration is not just "which modules are connected" but "how are the connected modules currently tuned."

### 4. Central Pattern Generators

The STG's rhythmic patterns are produced by **Central Pattern Generators (CPGs)** — circuits that produce rhythmic output without requiring rhythmic input. The rhythm is an intrinsic property of the circuit, not a reflection of incoming signals. Sensory input modulates the pattern but does not create it.

**Toolkit lesson:** Entities built from this toolkit should have **endogenous activity** — patterns of behavior that arise from the system's own dynamics, not from external stimulation. An entity should "do things" even when nothing is happening to it. Idle behavior, self-initiated exploration, and spontaneous mood shifts are not features to add later — they are evidence that the architecture is working.

### 5. Robustness Through Degeneracy

Eve Marder's lab discovered that STGs from individual animals of the *same species* have dramatically different underlying parameters (conductance values, synaptic weights) while producing functionally identical output. There is no single "correct" parameterization. Many different configurations of the parts produce the same behavior.

**Toolkit lesson:** Do not over-specify. The system should be robust to variation in its components' internal parameters. If the behavior only works with one exact configuration, the architecture is too brittle. Multiple roads should lead to the same functional output — this is what allows for individuality and development.

---

## The STG as Design Pattern

The STG suggests a specific architectural pattern for this toolkit:

```
┌─────────────────────────────────────────────┐
│           MODULATORY INPUTS                  │
│  (context, drives, environmental signals)    │
└──────────────────┬──────────────────────────┘
                   │ modulate
                   ▼
┌─────────────────────────────────────────────┐
│           CORE CIRCUIT                       │
│  (connected subsystems with tunable params)  │
│                                              │
│   ┌─────┐    ┌─────┐    ┌─────┐            │
│   │  A  │◄──►│  B  │◄──►│  C  │            │
│   └──┬──┘    └──┬──┘    └──┬──┘            │
│      │          │          │                │
│      └──────────┼──────────┘                │
│                 │                            │
└─────────────────┼───────────────────────────┘
                  │ produces
                  ▼
┌─────────────────────────────────────────────┐
│           BEHAVIORAL OUTPUT                  │
│  (actions, expressions, environmental acts)  │
└─────────────────────────────────────────────┘
```

The same modules (A, B, C) can produce different behavioral outputs depending on how modulatory inputs have tuned their parameters and connection strengths. The modules themselves don't change — their *configuration* changes.

---

## Key Concepts to Internalize

| STG Concept | Toolkit Analog |
|---|---|
| Neuron | Subsystem / module |
| Synapse | Interface / connection between modules |
| Neuromodulation | Parameter tuning / context-dependent configuration |
| Central Pattern Generator | Endogenous behavioral rhythm (self-initiated activity) |
| Degeneracy | Multiple valid configurations producing equivalent behavior |
| Pyloric vs. gastric rhythm | Different behavioral modes from the same module set |
| Sensory feedback | Environmental perception modulating (not driving) behavior |

---

## Key Researchers & References

- **Eve Marder** (Brandeis University) — The central figure in STG research. Her work on neuromodulation, degeneracy, and circuit robustness is directly applicable. Key papers span decades; her review articles are the best entry point.
- **Allen Selverston** — Early mapping of the STG circuit.
- **Ronald Calabrese** — Work on heartbeat CPGs, related circuit principles.
- **Marder & Bucher (2007)** — "Understanding circuit dynamics using the stomatogastric nervous system of lobsters and crabs" — comprehensive review.
- **Prinz, Bucher & Marder (2004)** — "Similar network activity from disparate circuit parameters" — the landmark degeneracy paper.
- **Marder & Taylor (2011)** — "Multiple models to capture the variability in biological neurons and networks" — on why there's no single correct parameterization.

---

> [!LLM-CONTEXT]
> The STG is the architectural north star for this toolkit. When designing or evaluating any subsystem, apply these STG-derived tests:
>
> 1. **Can this module participate in multiple behavioral patterns** without being redesigned?
> 2. **Does this module expose tunable parameters** that allow its behavior to be modulated by context?
> 3. **Does the overall system produce endogenous activity** (behavior without external input)?
> 4. **Is the system robust to parameter variation** — would it still work if the internal values were somewhat different?
> 5. **Is the complexity in the connections and modulation**, not in the individual parts?
>
> If a design requires adding a new special-purpose module for each new behavior, it is diverging from the STG pattern. Prefer reconfiguration over addition.
