// Save/load genome templates via localStorage

import { serializeGenome, deserializeGenome, serializeGenomePair, deserializeGenomePair } from './genome.js';

const STORAGE_KEY = 'brainblast-templates';

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function saveTemplate(name, genome, meta = {}) {
  const store = loadStore();
  const isModular = genome.brain && genome.arm;
  store[name] = {
    name,
    savedAt: new Date().toISOString(),
    generation: meta.generation ?? 0,
    fitness: meta.fitness ?? 0,
    modular: isModular,
    nodeCount: isModular
      ? genome.brain.nodes.length + genome.arm.nodes.length
      : genome.nodes.length,
    connectionCount: isModular
      ? genome.brain.connections.length + genome.arm.connections.length
      : genome.connections.length,
    genome: isModular ? serializeGenomePair(genome) : serializeGenome(genome),
  };
  saveStore(store);
}

export function loadTemplate(name) {
  const store = loadStore();
  const entry = store[name];
  if (!entry) return null;
  return {
    genome: entry.modular
      ? deserializeGenomePair(entry.genome)
      : deserializeGenome(entry.genome),
    meta: {
      name: entry.name,
      savedAt: entry.savedAt,
      generation: entry.generation,
      fitness: entry.fitness,
      nodeCount: entry.nodeCount,
      connectionCount: entry.connectionCount,
      modular: !!entry.modular,
    },
  };
}

export function listTemplates() {
  const store = loadStore();
  return Object.values(store).map(entry => ({
    name: entry.name,
    savedAt: entry.savedAt,
    generation: entry.generation,
    fitness: entry.fitness,
    nodeCount: entry.nodeCount,
    connectionCount: entry.connectionCount,
    modular: !!entry.modular,
  }));
}

export function deleteTemplate(name) {
  const store = loadStore();
  delete store[name];
  saveStore(store);
}
