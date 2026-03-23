// NEAT-style genome for evolving CTRNN topologies
// Sits on top of ctrnn.js — converts genome representation to dense CTRNN matrices

import { createCTRNN, createNeuron } from './ctrnn.js';

// --- Innovation Tracking (global, shared across all genomes in a run) ---

let nextInnovation = 0;
const innovationHistory = new Map(); // "from:to" → innovation number

export function resetInnovation() {
  nextInnovation = 0;
  innovationHistory.clear();
}

export function getInnovation(from, to) {
  const key = `${from}:${to}`;
  if (innovationHistory.has(key)) return innovationHistory.get(key);
  const inn = nextInnovation++;
  innovationHistory.set(key, inn);
  return inn;
}

// Advance innovation counter past existing genomes (for deserialization)
export function syncInnovation(genomes) {
  let max = nextInnovation;
  for (const g of genomes) {
    for (const c of g.connections) {
      if (c.innovation >= max) max = c.innovation + 1;
    }
  }
  nextInnovation = max;
}

// --- Mandatory I/O node IDs ---

export const IO_NODES = [
  { id: 0, type: 'sensory', label: 'food-dx',   tau: 0.3, bias: 0 },
  { id: 1, type: 'sensory', label: 'food-dy',   tau: 0.3, bias: 0 },
  { id: 2, type: 'sensory', label: 'hazard-dx', tau: 0.3, bias: 0 },
  { id: 3, type: 'sensory', label: 'hazard-dy', tau: 0.3, bias: 0 },
  { id: 4, type: 'sensory', label: 'wall',      tau: 0.3, bias: 0 },
  { id: 5, type: 'drive',   label: 'hunger',    tau: 3.0, bias: 0 },
  { id: 6, type: 'drive',   label: 'safety',    tau: 3.0, bias: 0 },
  { id: 7, type: 'motor',   label: 'move-x',    tau: 0.5, bias: 0 },
  { id: 8, type: 'motor',   label: 'move-y',    tau: 0.5, bias: 0 },
];

const SENSOR_IDS = [0, 1, 2, 3, 4]; // food-dx, food-dy, hazard-dx, hazard-dy, wall
const DRIVE_IDS = [5, 6];           // hunger, safety
const MOTOR_IDS = [7, 8];           // move-x, move-y
const INPUT_IDS = [...SENSOR_IDS, ...DRIVE_IDS];

// --- Modular body: brain + arm I/O nodes ---

export const BRAIN_IO_NODES = [
  { id: 0, type: 'sensory', label: 'food-dx',   tau: 0.3, bias: 0 },
  { id: 1, type: 'sensory', label: 'food-dy',   tau: 0.3, bias: 0 },
  { id: 2, type: 'sensory', label: 'hazard-dx', tau: 0.3, bias: 0 },
  { id: 3, type: 'sensory', label: 'hazard-dy', tau: 0.3, bias: 0 },
  { id: 4, type: 'sensory', label: 'wall',      tau: 0.3, bias: 0 },
  { id: 5, type: 'drive',   label: 'hunger',    tau: 3.0, bias: 0 },
  { id: 6, type: 'drive',   label: 'safety',    tau: 3.0, bias: 0 },
  { id: 7, type: 'motor',   label: 'signal-a',  tau: 0.5, bias: 0 },
  { id: 8, type: 'motor',   label: 'signal-b',  tau: 0.5, bias: 0 },
  { id: 9, type: 'sensory', label: 'arm-fb',    tau: 0.5, bias: 0 },
];

const BRAIN_SENSOR_IDS = [0, 1, 2, 3, 4, 9]; // food-dx/dy, hazard-dx/dy, wall, arm-feedback
const BRAIN_DRIVE_IDS = [5, 6];
const BRAIN_MOTOR_IDS = [7, 8]; // signal-a, signal-b
const BRAIN_INPUT_IDS = [...BRAIN_SENSOR_IDS.slice(0, 5), ...BRAIN_DRIVE_IDS]; // exclude arm-fb from initial connections

export const ARM_IO_NODES = [
  { id: 0, type: 'sensory', label: 'arm-touch', tau: 0.3, bias: 0 },
  { id: 1, type: 'sensory', label: 'arm-food',  tau: 0.3, bias: 0 },
  { id: 2, type: 'sensory', label: 'sig-a-in',  tau: 0.3, bias: 0 },
  { id: 3, type: 'sensory', label: 'sig-b-in',  tau: 0.3, bias: 0 },
  { id: 4, type: 'motor',   label: 'move-x',    tau: 0.5, bias: 0 },
  { id: 5, type: 'motor',   label: 'move-y',    tau: 0.5, bias: 0 },
  { id: 6, type: 'motor',   label: 'feedback',  tau: 0.5, bias: 0 },
];

const ARM_SENSOR_IDS = [0, 1, 2, 3];
const ARM_MOTOR_IDS = [4, 5, 6];
const ARM_INPUT_IDS = ARM_SENSOR_IDS;

// --- Genome Creation ---

function createMinimalGenomeFrom(ioNodes, inputIds, motorIds, nextNodeId) {
  const nodes = ioNodes.map(n => ({ ...n }));

  for (const node of nodes) {
    node.bias = (Math.random() - 0.5) * 2;
  }

  const connections = [];

  for (const fromId of inputIds) {
    for (const toId of motorIds) {
      if (Math.random() < 0.5) {
        connections.push({
          from: fromId,
          to: toId,
          weight: (Math.random() - 0.5) * 4,
          enabled: true,
          innovation: getInnovation(fromId, toId),
        });
      }
    }
  }

  if (connections.length < 2) {
    const from = inputIds[Math.floor(Math.random() * inputIds.length)];
    const to = motorIds[Math.floor(Math.random() * motorIds.length)];
    connections.push({
      from, to,
      weight: (Math.random() - 0.5) * 4,
      enabled: true,
      innovation: getInnovation(from, to),
    });
    const from2 = inputIds[Math.floor(Math.random() * inputIds.length)];
    const to2 = motorIds[Math.floor(Math.random() * motorIds.length)];
    connections.push({
      from: from2, to: to2,
      weight: (Math.random() - 0.5) * 4,
      enabled: true,
      innovation: getInnovation(from2, to2),
    });
  }

  return { nodes, connections, nextNodeId };
}

export function createMinimalGenome() {
  return createMinimalGenomeFrom(IO_NODES, INPUT_IDS, MOTOR_IDS, 9);
}

export function createMinimalBrainGenome() {
  return createMinimalGenomeFrom(BRAIN_IO_NODES, BRAIN_INPUT_IDS, BRAIN_MOTOR_IDS, 10);
}

export function createMinimalArmGenome() {
  return createMinimalGenomeFrom(ARM_IO_NODES, ARM_INPUT_IDS, ARM_MOTOR_IDS, 7);
}

// --- Build CTRNN from Genome ---

export function buildCTRNN(genome) {
  const size = genome.nodes.length;
  const net = createCTRNN(size);

  // Map genome node IDs to CTRNN indices
  const idToIndex = new Map();
  genome.nodes.forEach((node, i) => {
    idToIndex.set(node.id, i);
    net.neurons[i].type = node.type;
    net.neurons[i].label = node.label;
    net.neurons[i].tau = node.tau;
    net.neurons[i].bias = node.bias;
    net.neurons[i].y = (Math.random() * 2 - 1) * 0.1;
  });

  // Build weight matrix from connection genes
  for (const conn of genome.connections) {
    if (!conn.enabled) continue;
    const i = idToIndex.get(conn.to);
    const j = idToIndex.get(conn.from);
    if (i !== undefined && j !== undefined) {
      net.weights[i][j] = conn.weight;
    }
  }

  // Build ioMap: semantic roles → CTRNN indices
  const ioMap = {
    foodDxIn: idToIndex.get(0),
    foodDyIn: idToIndex.get(1),
    hazardDxIn: idToIndex.get(2),
    hazardDyIn: idToIndex.get(3),
    wallIn: idToIndex.get(4),
    hungerIn: idToIndex.get(5),
    safetyIn: idToIndex.get(6),
    motorX: idToIndex.get(7),
    motorY: idToIndex.get(8),
  };

  return { ctrnn: net, ioMap };
}

// Build CTRNN from genome with label-keyed ioMap (for modular brain/arm)
export function buildModularCTRNN(genome, ioNodeDefs) {
  const size = genome.nodes.length;
  const net = createCTRNN(size);

  const idToIndex = new Map();
  genome.nodes.forEach((node, i) => {
    idToIndex.set(node.id, i);
    net.neurons[i].type = node.type;
    net.neurons[i].label = node.label;
    net.neurons[i].tau = node.tau;
    net.neurons[i].bias = node.bias;
    net.neurons[i].y = (Math.random() * 2 - 1) * 0.1;
  });

  for (const conn of genome.connections) {
    if (!conn.enabled) continue;
    const i = idToIndex.get(conn.to);
    const j = idToIndex.get(conn.from);
    if (i !== undefined && j !== undefined) {
      net.weights[i][j] = conn.weight;
    }
  }

  // Label-keyed ioMap: { 'food': 0, 'hazard': 1, ... }
  const ioMap = {};
  for (const def of ioNodeDefs) {
    const idx = idToIndex.get(def.id);
    if (idx !== undefined) {
      ioMap[def.label] = idx;
    }
  }

  return { ctrnn: net, ioMap };
}

// --- Mutation Operators ---

function gaussNoise(scale = 1) {
  // Box-Muller transform
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1 || 1e-10)) * Math.cos(2 * Math.PI * u2) * scale;
}

export function mutate(genome) {
  const g = cloneGenome(genome);

  // Perturb weight (80%)
  if (Math.random() < 0.8 && g.connections.length > 0) {
    const conn = g.connections[Math.floor(Math.random() * g.connections.length)];
    conn.weight += gaussNoise(0.5);
    conn.weight = Math.max(-6, Math.min(6, conn.weight));
  }

  // Perturb bias (30%)
  if (Math.random() < 0.3) {
    const node = g.nodes[Math.floor(Math.random() * g.nodes.length)];
    node.bias += gaussNoise(0.3);
    node.bias = Math.max(-3, Math.min(3, node.bias));
  }

  // Perturb tau (20%)
  if (Math.random() < 0.2) {
    const node = g.nodes[Math.floor(Math.random() * g.nodes.length)];
    node.tau += gaussNoise(0.2);
    node.tau = Math.max(0.1, Math.min(10.0, node.tau));
  }

  // Add connection (10%)
  if (Math.random() < 0.1) {
    mutateAddConnection(g);
  }

  // Add node (5%)
  if (Math.random() < 0.05) {
    mutateAddNode(g);
  }

  // Toggle connection (5%)
  if (Math.random() < 0.05 && g.connections.length > 0) {
    const conn = g.connections[Math.floor(Math.random() * g.connections.length)];
    conn.enabled = !conn.enabled;
  }

  return g;
}

function mutateAddConnection(genome) {
  const nodeIds = genome.nodes.map(n => n.id);

  // Try up to 20 times to find an unconnected pair
  for (let attempt = 0; attempt < 20; attempt++) {
    const from = nodeIds[Math.floor(Math.random() * nodeIds.length)];
    const to = nodeIds[Math.floor(Math.random() * nodeIds.length)];
    if (from === to) continue;

    // Check if connection already exists
    const exists = genome.connections.some(c => c.from === from && c.to === to);
    if (exists) continue;

    genome.connections.push({
      from, to,
      weight: (Math.random() - 0.5) * 4,
      enabled: true,
      innovation: getInnovation(from, to),
    });
    return;
  }
}

function mutateAddNode(genome) {
  // Pick a random enabled connection to split
  const enabled = genome.connections.filter(c => c.enabled);
  if (enabled.length === 0) return;

  const conn = enabled[Math.floor(Math.random() * enabled.length)];
  conn.enabled = false;

  // New internal node
  const newId = genome.nextNodeId++;
  genome.nodes.push({
    id: newId,
    type: 'internal',
    label: `n${newId}`,
    tau: 0.5 + Math.random() * 2,
    bias: 0,
  });

  // Two new connections: from → newNode (weight 1.0), newNode → to (original weight)
  genome.connections.push({
    from: conn.from,
    to: newId,
    weight: 1.0,
    enabled: true,
    innovation: getInnovation(conn.from, newId),
  });

  genome.connections.push({
    from: newId,
    to: conn.to,
    weight: conn.weight,
    enabled: true,
    innovation: getInnovation(newId, conn.to),
  });
}

// --- Crossover ---

export function crossover(genome1, genome2, fitness1, fitness2, mandatoryNodes = IO_NODES) {
  // Determine fitter parent
  const [fitter, weaker] = fitness1 >= fitness2
    ? [genome1, genome2]
    : [genome2, genome1];

  const child = {
    nodes: [],
    connections: [],
    nextNodeId: Math.max(fitter.nextNodeId, weaker.nextNodeId),
  };

  // Build innovation maps
  const fitterConns = new Map();
  for (const c of fitter.connections) fitterConns.set(c.innovation, c);

  const weakerConns = new Map();
  for (const c of weaker.connections) weakerConns.set(c.innovation, c);

  // Align by innovation number
  const allInnovations = new Set([...fitterConns.keys(), ...weakerConns.keys()]);

  for (const inn of allInnovations) {
    const fc = fitterConns.get(inn);
    const wc = weakerConns.get(inn);

    if (fc && wc) {
      // Matching gene: pick randomly
      const source = Math.random() < 0.5 ? fc : wc;
      child.connections.push({ ...source });
    } else if (fc) {
      // Disjoint/excess from fitter parent: include
      child.connections.push({ ...fc });
    }
    // Disjoint/excess from weaker parent: skip
  }

  // Node genes: union of both parents, mandatory I/O always included
  const nodeMap = new Map();
  for (const n of mandatoryNodes) nodeMap.set(n.id, { ...n });

  for (const n of fitter.nodes) {
    if (!nodeMap.has(n.id)) nodeMap.set(n.id, { ...n });
  }
  for (const n of weaker.nodes) {
    if (!nodeMap.has(n.id)) nodeMap.set(n.id, { ...n });
  }

  // For matching nodes, randomly pick bias/tau from either parent
  for (const n of fitter.nodes) {
    const weakerNode = weaker.nodes.find(wn => wn.id === n.id);
    if (weakerNode && nodeMap.has(n.id)) {
      const node = nodeMap.get(n.id);
      if (Math.random() < 0.5) {
        node.bias = weakerNode.bias;
        node.tau = weakerNode.tau;
      }
    }
  }

  child.nodes = Array.from(nodeMap.values()).sort((a, b) => a.id - b.id);

  // Remove connections referencing nodes not in the child
  const childNodeIds = new Set(child.nodes.map(n => n.id));
  child.connections = child.connections.filter(
    c => childNodeIds.has(c.from) && childNodeIds.has(c.to)
  );

  return child;
}

// --- Utility ---

export function cloneGenome(genome) {
  return {
    nodes: genome.nodes.map(n => ({ ...n })),
    connections: genome.connections.map(c => ({ ...c })),
    nextNodeId: genome.nextNodeId,
  };
}

// --- Serialization ---

export function serializeGenome(genome) {
  return JSON.parse(JSON.stringify(genome));
}

export function deserializeGenome(data) {
  return {
    nodes: data.nodes.map(n => ({ ...n })),
    connections: data.connections.map(c => ({ ...c })),
    nextNodeId: data.nextNodeId,
  };
}

// --- Genome Pair Utilities (modular body) ---

export function cloneGenomePair(pair) {
  return {
    brain: cloneGenome(pair.brain),
    arm: cloneGenome(pair.arm),
  };
}

export function serializeGenomePair(pair) {
  return {
    modular: true,
    brain: serializeGenome(pair.brain),
    arm: serializeGenome(pair.arm),
  };
}

export function deserializeGenomePair(data) {
  return {
    brain: deserializeGenome(data.brain),
    arm: deserializeGenome(data.arm),
  };
}
