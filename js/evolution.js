// NEAT-style evolution: population management, arena loop, fitness, selection

import {
  createMinimalGenome, createMinimalBrainGenome, createMinimalArmGenome,
  mutate, crossover, cloneGenome, cloneGenomePair, resetInnovation,
  BRAIN_IO_NODES, ARM_IO_NODES,
} from './genome.js';
import { createCreatureFromGenome, createModularCreature, stepCreature } from './creature.js';
import { createWorld, tickWorld } from './world.js';

// --- Default Config ---

const DEFAULT_CONFIG = {
  popSize: 20,
  ticksPerGen: 2000,
  eliteCount: 2,
  offspringCount: 8,
  crossoverRate: 0.7,
  modular: false,
  fitnessWeights: {
    food: 3,
    survive: 1,
    explore: 1,
    hazard: -2,
    activity: 0.5,
  },
};

// --- Population ---

export function createEvolution(worldW, worldH, config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  cfg.fitnessWeights = { ...DEFAULT_CONFIG.fitnessWeights, ...config.fitnessWeights };

  resetInnovation();

  const genomes = [];
  for (let i = 0; i < cfg.popSize; i++) {
    if (cfg.modular) {
      genomes.push({ brain: createMinimalBrainGenome(), arm: createMinimalArmGenome() });
    } else {
      genomes.push(createMinimalGenome());
    }
  }

  return {
    cfg,
    worldW,
    worldH,
    genomes,
    creatures: [],
    world: null,
    stats: [],        // per-creature stats for current gen
    fitnesses: [],     // computed fitness scores
    generation: 0,
    ticksInGen: 0,
    history: [],       // { best, avg, worst } per generation
    selectedIdx: -1,   // index of selected creature for display
    running: false,
  };
}

// --- Arena Lifecycle ---

export function startGeneration(evo) {
  evo.world = createWorld(evo.worldW, evo.worldH);
  evo.ticksInGen = 0;
  evo.fitnesses = [];

  // Create creatures from genomes
  evo.creatures = evo.genomes.map((genome, i) => {
    const x = Math.random() * evo.worldW;
    const y = Math.random() * evo.worldH;
    const hue = (i / evo.cfg.popSize) * 360;
    if (evo.cfg.modular) {
      return createModularCreature(x, y, genome.brain, genome.arm, { hue });
    }
    return createCreatureFromGenome(x, y, genome, { hue });
  });

  // Reset per-creature stats
  evo.stats = evo.creatures.map(() => ({
    foodEaten: 0,
    hazardHits: 0,
    cellsVisited: new Set(),
    distanceTraveled: 0,
    alive: true,
    prevX: 0,
    prevY: 0,
  }));

  // Record starting positions
  for (let i = 0; i < evo.creatures.length; i++) {
    const c = evo.creatures[i];
    evo.stats[i].prevX = c.x;
    evo.stats[i].prevY = c.y;
    evo.stats[i].cellsVisited.add(`${Math.floor(c.x)},${Math.floor(c.y)}`);
  }
}

export function trackCreatureInteractions(evo, dt) {
  // Snapshot drives before step
  const prevHunger = evo.creatures.map(c => c.hunger);
  const prevSafety = evo.creatures.map(c => c.safety);

  for (let i = 0; i < evo.creatures.length; i++) {
    const creature = evo.creatures[i];
    const stat = evo.stats[i];

    stepCreature(creature, evo.world, dt);

    // Detect food eaten (hunger decreased by more than drift)
    if (creature.hunger < prevHunger[i] - 0.01) {
      stat.foodEaten++;
    }

    // Detect hazard hit (safety decreased)
    if (creature.safety < prevSafety[i] - 0.01) {
      stat.hazardHits++;
    }

    // Track movement
    const cellX = Math.floor(creature.x);
    const cellY = Math.floor(creature.y);
    stat.cellsVisited.add(`${cellX},${cellY}`);

    const dx = creature.x - stat.prevX;
    const dy = creature.y - stat.prevY;
    stat.distanceTraveled += Math.sqrt(dx * dx + dy * dy);
    stat.prevX = creature.x;
    stat.prevY = creature.y;
  }

  tickWorld(evo.world);
  evo.ticksInGen++;

  return evo.ticksInGen < evo.cfg.ticksPerGen;
}

// --- Fitness ---

export function scoreFitness(evo) {
  const w = evo.cfg.fitnessWeights;
  const totalCells = evo.worldW * evo.worldH;

  evo.fitnesses = evo.stats.map(stat => {
    return (
      w.food * stat.foodEaten +
      w.survive * (stat.alive ? 1 : 0) +
      w.explore * (stat.cellsVisited.size / totalCells) +
      w.hazard * stat.hazardHits +
      w.activity * stat.distanceTraveled
    );
  });

  return evo.fitnesses;
}

// --- Selection & Replacement ---

function tournamentSelect(fitnesses) {
  const a = Math.floor(Math.random() * fitnesses.length);
  let b = Math.floor(Math.random() * fitnesses.length);
  while (b === a) b = Math.floor(Math.random() * fitnesses.length);
  return fitnesses[a] >= fitnesses[b] ? a : b;
}

export function nextGeneration(evo) {
  scoreFitness(evo);

  // Sort indices by fitness (descending)
  const indices = evo.fitnesses.map((f, i) => i);
  indices.sort((a, b) => evo.fitnesses[b] - evo.fitnesses[a]);

  const { eliteCount, offspringCount, popSize, crossoverRate } = evo.cfg;

  // Record history with component breakdown
  const best = evo.fitnesses[indices[0]];
  const avg = evo.fitnesses.reduce((s, f) => s + f, 0) / popSize;
  const worst = evo.fitnesses[indices[indices.length - 1]];

  // Champion's behavioral breakdown
  const champStats = evo.stats[indices[0]];
  const champion = {
    food: champStats.foodEaten,
    hazards: champStats.hazardHits,
    explored: champStats.cellsVisited.size,
    distance: champStats.distanceTraveled,
  };

  // Population averages
  const popAvg = { food: 0, hazards: 0, explored: 0, distance: 0 };
  for (const stat of evo.stats) {
    popAvg.food += stat.foodEaten;
    popAvg.hazards += stat.hazardHits;
    popAvg.explored += stat.cellsVisited.size;
    popAvg.distance += stat.distanceTraveled;
  }
  popAvg.food /= popSize;
  popAvg.hazards /= popSize;
  popAvg.explored /= popSize;
  popAvg.distance /= popSize;

  evo.history.push({ best, avg, worst, champion, popAvg });

  const newGenomes = [];
  const isModular = evo.cfg.modular;

  // Elites: top N survive unchanged
  for (let i = 0; i < eliteCount; i++) {
    if (isModular) {
      newGenomes.push(cloneGenomePair(evo.genomes[indices[i]]));
    } else {
      newGenomes.push(cloneGenome(evo.genomes[indices[i]]));
    }
  }

  // Middle: kept but mutated
  const middleCount = popSize - eliteCount - offspringCount;
  for (let i = eliteCount; i < eliteCount + middleCount; i++) {
    if (isModular) {
      const pair = evo.genomes[indices[i]];
      newGenomes.push({ brain: mutate(pair.brain), arm: mutate(pair.arm) });
    } else {
      newGenomes.push(mutate(evo.genomes[indices[i]]));
    }
  }

  // Offspring: tournament selection → crossover + mutation
  for (let i = 0; i < offspringCount; i++) {
    const p1 = tournamentSelect(evo.fitnesses);
    const p2 = tournamentSelect(evo.fitnesses);

    if (isModular) {
      let childBrain, childArm;
      if (Math.random() < crossoverRate && p1 !== p2) {
        childBrain = crossover(
          evo.genomes[p1].brain, evo.genomes[p2].brain,
          evo.fitnesses[p1], evo.fitnesses[p2], BRAIN_IO_NODES
        );
        childArm = crossover(
          evo.genomes[p1].arm, evo.genomes[p2].arm,
          evo.fitnesses[p1], evo.fitnesses[p2], ARM_IO_NODES
        );
      } else {
        childBrain = cloneGenome(evo.genomes[p1].brain);
        childArm = cloneGenome(evo.genomes[p1].arm);
      }
      newGenomes.push({ brain: mutate(childBrain), arm: mutate(childArm) });
    } else {
      let child;
      if (Math.random() < crossoverRate && p1 !== p2) {
        child = crossover(
          evo.genomes[p1], evo.genomes[p2],
          evo.fitnesses[p1], evo.fitnesses[p2]
        );
      } else {
        child = cloneGenome(evo.genomes[p1]);
      }
      child = mutate(child);
      newGenomes.push(child);
    }
  }

  evo.genomes = newGenomes;
  evo.generation++;

  // Auto-select the best creature for display
  evo.selectedIdx = 0;
}

// --- Convenience ---

export function getBestCreature(evo) {
  if (evo.creatures.length === 0) return null;
  if (evo.fitnesses.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < evo.fitnesses.length; i++) {
      if (evo.fitnesses[i] > evo.fitnesses[bestIdx]) bestIdx = i;
    }
    return evo.creatures[bestIdx];
  }
  return evo.creatures[0];
}

export function getSelectedCreature(evo) {
  if (evo.selectedIdx >= 0 && evo.selectedIdx < evo.creatures.length) {
    return evo.creatures[evo.selectedIdx];
  }
  return getBestCreature(evo);
}
