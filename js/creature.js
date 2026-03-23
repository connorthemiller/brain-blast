// Creature — wraps a CTRNN with sensory inputs, motor outputs, drives, and learning

import { createCTRNN, stepCTRNN, setInput, getActivations, createNeuron } from './ctrnn.js';
import { senseDirectional, CELL, setCell, getCell } from './world.js';
import { buildCTRNN, buildModularCTRNN, BRAIN_IO_NODES, ARM_IO_NODES } from './genome.js';
import { randomName } from './names.js';
import { spawnParticles } from './renderer.js';

// Neuron layout for a 12-neuron creature:
// 0-4: sensory (food-dx, food-dy, hazard-dx, hazard-dy, wall proximity)
// 5-6: drive (hunger, safety)
// 7:   modulator (slow mood/arousal)
// 8-9: internal (hidden processing)
// 10-11: motor (dx tendency, dy tendency)

const LAYOUT = {
  SENSE_FOOD_DX: 0,
  SENSE_FOOD_DY: 1,
  SENSE_HAZARD_DX: 2,
  SENSE_HAZARD_DY: 3,
  SENSE_WALL: 4,
  DRIVE_HUNGER: 5,
  DRIVE_SAFETY: 6,
  MODULATOR: 7,
  INTERNAL_A: 8,
  INTERNAL_B: 9,
  MOTOR_X: 10,
  MOTOR_Y: 11,
};

const SCAN_RADIUS = 5;
const METABOLIC_RATE = 0.002;

export function createCreature(x, y, opts = {}) {
  const net = createCTRNN(12);
  const hue = opts.hue ?? Math.random() * 360;

  // Configure neuron types, labels, and time constants
  const config = [
    { type: 'sensory',    label: 'food-dx',   tau: 0.3 },
    { type: 'sensory',    label: 'food-dy',   tau: 0.3 },
    { type: 'sensory',    label: 'hazard-dx', tau: 0.3 },
    { type: 'sensory',    label: 'hazard-dy', tau: 0.3 },
    { type: 'sensory',    label: 'wall',      tau: 0.3 },
    { type: 'drive',      label: 'hunger',    tau: 3.0 },
    { type: 'drive',      label: 'safety',    tau: 3.0 },
    { type: 'modulator',  label: 'mood',      tau: 8.0 },
    { type: 'internal',   label: 'int-a',     tau: 1.0 },
    { type: 'internal',   label: 'int-b',     tau: 1.5 },
    { type: 'motor',      label: 'move-x',    tau: 0.5 },
    { type: 'motor',      label: 'move-y',    tau: 0.5 },
  ];

  config.forEach((c, i) => {
    net.neurons[i].type = c.type;
    net.neurons[i].label = c.label;
    net.neurons[i].tau = c.tau;
    net.neurons[i].bias = (Math.random() - 0.5) * 2;
  });

  // Initialize weights with sparse random connections
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      if (i === j) continue;
      // ~40% connectivity
      if (Math.random() < 0.4) {
        net.weights[i][j] = (Math.random() - 0.5) * 4;
      }
    }
  }

  // Ensure some key pathways exist
  // Food bearing -> internals (dx component drives int-a, dy drives int-b)
  net.weights[LAYOUT.INTERNAL_A][LAYOUT.SENSE_FOOD_DX] = Math.random() * 3;
  net.weights[LAYOUT.INTERNAL_A][LAYOUT.SENSE_FOOD_DY] = Math.random() * 3;
  net.weights[LAYOUT.INTERNAL_B][LAYOUT.SENSE_HAZARD_DX] = Math.random() * -3;
  net.weights[LAYOUT.INTERNAL_B][LAYOUT.SENSE_HAZARD_DY] = Math.random() * -3;
  // Drives -> modulator
  net.weights[LAYOUT.MODULATOR][LAYOUT.DRIVE_HUNGER] = -1.5;
  net.weights[LAYOUT.MODULATOR][LAYOUT.DRIVE_SAFETY] = 1.5;
  // Internals -> motors
  net.weights[LAYOUT.MOTOR_X][LAYOUT.INTERNAL_A] = (Math.random() - 0.5) * 4;
  net.weights[LAYOUT.MOTOR_Y][LAYOUT.INTERNAL_B] = (Math.random() - 0.5) * 4;
  // Direct food bearing -> motors (shortcut for immediate approach)
  net.weights[LAYOUT.MOTOR_X][LAYOUT.SENSE_FOOD_DX] = Math.random() * 2;
  net.weights[LAYOUT.MOTOR_Y][LAYOUT.SENSE_FOOD_DY] = Math.random() * 2;
  // Modulator -> motors (mood biases movement)
  net.weights[LAYOUT.MOTOR_X][LAYOUT.MODULATOR] = (Math.random() - 0.5) * 2;
  net.weights[LAYOUT.MOTOR_Y][LAYOUT.MODULATOR] = (Math.random() - 0.5) * 2;

  return {
    net,
    x, y,
    hue,
    name: opts.name ?? randomName(),
    hunger: 0.5,  // 0 = full, 1 = starving
    safety: 1.0,  // 1 = safe, 0 = threatened
    age: 0,
    trail: [],    // recent positions for visualization
    prevActivations: null,
    thought: null,
    thoughtTimer: 0,
    layout: LAYOUT,
  };
}

// Create a creature from a NEAT genome (variable topology)
export function createCreatureFromGenome(x, y, genome, opts = {}) {
  const { ctrnn, ioMap } = buildCTRNN(genome);
  const hue = opts.hue ?? Math.random() * 360;

  return {
    net: ctrnn,
    x, y,
    hue,
    name: opts.name ?? randomName(),
    hunger: 0.5,
    safety: 1.0,
    age: 0,
    trail: [],
    prevActivations: null,
    thought: null,
    thoughtTimer: 0,
    genome,
    ioMap,
  };
}

// Create a modular creature: brain CTRNN + arm CTRNN
export function createModularCreature(x, y, brainGenome, armGenome, opts = {}) {
  const { ctrnn: brainNet, ioMap: brainIo } = buildModularCTRNN(brainGenome, BRAIN_IO_NODES);
  const { ctrnn: armNet, ioMap: armIo } = buildModularCTRNN(armGenome, ARM_IO_NODES);
  const hue = opts.hue ?? Math.random() * 360;

  return {
    net: brainNet,       // brain is primary (compatibility with existing renderer)
    armNet,
    brainIo,
    armIo,
    x, y,
    hue,
    name: opts.name ?? randomName(),
    hunger: 0.5,
    safety: 1.0,
    age: 0,
    trail: [],
    prevActivations: null,
    armActivations: null,
    thought: null,
    thoughtTimer: 0,
    brainGenome,
    armGenome,
    modular: true,
    armFeedback: 0,
    // Arm tip starts at body position, offset slightly
    armTipX: x + 0.5,
    armTipY: y,
    moveDir: { x: 0, y: 0 },
  };
}

export function stepCreature(creature, world, dt) {
  if (creature.modular) return stepModularCreature(creature, world, dt);
  const { net } = creature;
  const sense = senseDirectional(world, creature.x, creature.y, SCAN_RADIUS);

  // Use ioMap if genome-based, otherwise hardcoded LAYOUT
  const io = creature.ioMap;

  if (io) {
    // Genome-based creature
    setInput(net, io.foodDxIn, sense.foodDx);
    setInput(net, io.foodDyIn, sense.foodDy);
    setInput(net, io.hazardDxIn, sense.hazardDx);
    setInput(net, io.hazardDyIn, sense.hazardDy);
    setInput(net, io.wallIn, sense.wallNear / 3);
    setInput(net, io.hungerIn, creature.hunger * 2 - 1);
    setInput(net, io.safetyIn, (1 - creature.safety) * 2 - 1);
  } else {
    // Original sandbox creature
    setInput(net, LAYOUT.SENSE_FOOD_DX, sense.foodDx);
    setInput(net, LAYOUT.SENSE_FOOD_DY, sense.foodDy);
    setInput(net, LAYOUT.SENSE_HAZARD_DX, sense.hazardDx);
    setInput(net, LAYOUT.SENSE_HAZARD_DY, sense.hazardDy);
    setInput(net, LAYOUT.SENSE_WALL, sense.wallNear / 3);
    setInput(net, LAYOUT.DRIVE_HUNGER, creature.hunger * 2 - 1);
    setInput(net, LAYOUT.DRIVE_SAFETY, (1 - creature.safety) * 2 - 1);
  }

  // Step the network
  const activations = stepCTRNN(net, dt);
  creature.prevActivations = activations;

  // Read motor outputs
  const motorXIdx = io ? io.motorX : LAYOUT.MOTOR_X;
  const motorYIdx = io ? io.motorY : LAYOUT.MOTOR_Y;
  const moveX = (activations[motorXIdx] - 0.5) * 2;
  const moveY = (activations[motorYIdx] - 0.5) * 2;

  // Apply movement
  const speed = 0.15;
  creature.x += moveX * speed;
  creature.y += moveY * speed;

  // Wrap around world
  creature.x = ((creature.x % world.width) + world.width) % world.width;
  creature.y = ((creature.y % world.height) + world.height) % world.height;

  // Interact with world
  const cellX = Math.floor(creature.x);
  const cellY = Math.floor(creature.y);
  const cell = getCell(world, cellX, cellY);

  if (cell === CELL.FOOD) {
    creature.hunger = Math.max(0, creature.hunger - 0.3);
    setCell(world, cellX, cellY, CELL.EMPTY);
    // Sparkle particles when eating
    spawnParticles(creature.x * 20, creature.y * 20, 'rgb(110, 231, 160)', 6);
    setThought(creature, 'yum!');
  }

  if (cell === CELL.HAZARD) {
    creature.safety = Math.max(0, creature.safety - 0.2);
    spawnParticles(creature.x * 20, creature.y * 20, 'rgb(248, 113, 113)', 4);
    setThought(creature, 'ouch!');
  } else {
    creature.safety = Math.min(1, creature.safety + 0.01);
  }

  // Drives drift over time
  creature.hunger = Math.min(1, creature.hunger + 0.002);

  // Occasional thoughts based on state
  if (creature.thoughtTimer <= 0) {
    if (creature.hunger > 0.85) {
      setThought(creature, 'so hungry...');
    } else if (creature.safety < 0.3) {
      setThought(creature, 'scary!');
    } else if (creature.hunger < 0.2 && creature.safety > 0.8) {
      setThought(creature, Math.random() < 0.5 ? 'life is good' : 'happy!');
    }
  }
  creature.thoughtTimer = Math.max(0, creature.thoughtTimer - dt);

  // Hebbian learning (simple)
  applyHebbian(net, activations, dt);

  // Record trail
  creature.trail.push({ x: creature.x, y: creature.y });
  if (creature.trail.length > 100) creature.trail.shift();

  creature.age += dt;
}

function stepModularCreature(creature, world, dt) {
  const { net: brainNet, armNet, brainIo, armIo } = creature;

  // 1. Sense world at body position → brain inputs (directional)
  const sense = senseDirectional(world, creature.x, creature.y, SCAN_RADIUS);
  setInput(brainNet, brainIo['food-dx'], sense.foodDx);
  setInput(brainNet, brainIo['food-dy'], sense.foodDy);
  setInput(brainNet, brainIo['hazard-dx'], sense.hazardDx);
  setInput(brainNet, brainIo['hazard-dy'], sense.hazardDy);
  setInput(brainNet, brainIo['wall'], sense.wallNear / 3);
  setInput(brainNet, brainIo['hunger'], creature.hunger * 2 - 1);
  setInput(brainNet, brainIo['safety'], (1 - creature.safety) * 2 - 1);
  setInput(brainNet, brainIo['arm-fb'], creature.armFeedback);

  // 2. Step brain
  const brainAct = stepCTRNN(brainNet, dt);
  creature.prevActivations = brainAct;

  const signalA = (brainAct[brainIo['signal-a']] - 0.5) * 2;
  const signalB = (brainAct[brainIo['signal-b']] - 0.5) * 2;

  // 3. Sense at arm tip position
  const armCellX = Math.floor(((creature.armTipX % world.width) + world.width) % world.width);
  const armCellY = Math.floor(((creature.armTipY % world.height) + world.height) % world.height);
  const armCell = getCell(world, armCellX, armCellY);
  const armTouchVal = armCell / 3; // normalize cell type
  const armFoodVal = armCell === CELL.FOOD ? 1 : 0;

  // 4. Set arm inputs
  setInput(armNet, armIo['arm-touch'], armTouchVal);
  setInput(armNet, armIo['arm-food'], armFoodVal);
  setInput(armNet, armIo['sig-a-in'], signalA);
  setInput(armNet, armIo['sig-b-in'], signalB);

  // 5. Step arm
  const armAct = stepCTRNN(armNet, dt);
  creature.armActivations = armAct;

  const moveX = (armAct[armIo['move-x']] - 0.5) * 2;
  const moveY = (armAct[armIo['move-y']] - 0.5) * 2;
  creature.armFeedback = (armAct[armIo['feedback']] - 0.5) * 2;

  // 6. Apply movement from arm outputs
  const speed = 0.15;
  creature.moveDir.x = moveX;
  creature.moveDir.y = moveY;
  creature.x += moveX * speed;
  creature.y += moveY * speed;

  // Wrap body
  creature.x = ((creature.x % world.width) + world.width) % world.width;
  creature.y = ((creature.y % world.height) + world.height) % world.height;

  // Update arm tip: trails behind body in movement direction
  const armLen = 1.2;
  creature.armTipX = creature.x + creature.moveDir.x * armLen;
  creature.armTipY = creature.y + creature.moveDir.y * armLen;
  // Wrap arm tip
  creature.armTipX = ((creature.armTipX % world.width) + world.width) % world.width;
  creature.armTipY = ((creature.armTipY % world.height) + world.height) % world.height;

  // 7. Interactions: arm grabs food, body hits hazards
  const tipCellX = Math.floor(creature.armTipX);
  const tipCellY = Math.floor(creature.armTipY);
  const tipCell = getCell(world, tipCellX, tipCellY);

  if (tipCell === CELL.FOOD) {
    creature.hunger = Math.max(0, creature.hunger - 0.3);
    setCell(world, tipCellX, tipCellY, CELL.EMPTY);
    spawnParticles(creature.armTipX * 20, creature.armTipY * 20, 'rgb(110, 231, 160)', 6);
    setThought(creature, 'grabbed food!');
  }

  const bodyCellX = Math.floor(creature.x);
  const bodyCellY = Math.floor(creature.y);
  const bodyCell = getCell(world, bodyCellX, bodyCellY);

  if (bodyCell === CELL.HAZARD) {
    creature.safety = Math.max(0, creature.safety - 0.2);
    spawnParticles(creature.x * 20, creature.y * 20, 'rgb(248, 113, 113)', 4);
    setThought(creature, 'ouch!');
  } else {
    creature.safety = Math.min(1, creature.safety + 0.01);
  }

  // Drives drift
  creature.hunger = Math.min(1, creature.hunger + 0.002);

  // Thoughts
  if (creature.thoughtTimer <= 0) {
    if (creature.hunger > 0.85) {
      setThought(creature, 'so hungry...');
    } else if (creature.safety < 0.3) {
      setThought(creature, 'scary!');
    } else if (creature.hunger < 0.2 && creature.safety > 0.8) {
      setThought(creature, Math.random() < 0.5 ? 'life is good' : 'happy!');
    }
  }
  creature.thoughtTimer = Math.max(0, creature.thoughtTimer - dt);

  // 8. Hebbian learning on both networks
  applyHebbian(brainNet, brainAct, dt);
  applyHebbian(armNet, armAct, dt);

  // Record trail
  creature.trail.push({ x: creature.x, y: creature.y });
  if (creature.trail.length > 100) creature.trail.shift();

  creature.age += dt;
}

function setThought(creature, text) {
  creature.thought = text;
  creature.thoughtTimer = 30; // fades after ~3 seconds
  // Auto-clear after timeout (in render ticks)
  setTimeout(() => {
    if (creature.thought === text) creature.thought = null;
  }, 2500);
}

function applyHebbian(net, activations, dt) {
  const rate = 0.001 * dt;
  const decay = 0.0002 * dt;

  for (let i = 0; i < net.size; i++) {
    for (let j = 0; j < net.size; j++) {
      if (net.weights[i][j] === 0) continue; // only modify existing connections

      // Hebbian: strengthen co-active connections
      const hebbian = activations[i] * activations[j];
      net.weights[i][j] += rate * (hebbian - 0.25); // subtract baseline to prevent runaway

      // Weight decay toward zero
      net.weights[i][j] *= (1 - decay);

      // Clamp weights
      net.weights[i][j] = Math.max(-6, Math.min(6, net.weights[i][j]));
    }
  }
}
