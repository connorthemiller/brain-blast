// Built-in genome presets — starting points for evolution or sandbox play

import { getInnovation } from './genome.js';

// Minimal: just the 7 I/O nodes with sparse sensor→motor connections
export function makeMinimalPreset() {
  return {
    nodes: [
      { id: 0, type: 'sensory', label: 'food',   tau: 0.3, bias: 0.1 },
      { id: 1, type: 'sensory', label: 'hazard', tau: 0.3, bias: -0.1 },
      { id: 2, type: 'sensory', label: 'wall',   tau: 0.3, bias: 0 },
      { id: 3, type: 'drive',   label: 'hunger', tau: 3.0, bias: 0.2 },
      { id: 4, type: 'drive',   label: 'safety', tau: 3.0, bias: 0 },
      { id: 5, type: 'motor',   label: 'move-x', tau: 0.5, bias: 0 },
      { id: 6, type: 'motor',   label: 'move-y', tau: 0.5, bias: 0 },
    ],
    connections: [
      { from: 0, to: 5, weight: 2.0, enabled: true, innovation: getInnovation(0, 5) },
      { from: 0, to: 6, weight: 1.5, enabled: true, innovation: getInnovation(0, 6) },
      { from: 1, to: 5, weight: -1.5, enabled: true, innovation: getInnovation(1, 5) },
      { from: 1, to: 6, weight: -2.0, enabled: true, innovation: getInnovation(1, 6) },
      { from: 3, to: 5, weight: 1.0, enabled: true, innovation: getInnovation(3, 5) },
      { from: 3, to: 6, weight: 1.0, enabled: true, innovation: getInnovation(3, 6) },
    ],
    nextNodeId: 7,
  };
}

// All presets available in the app
export const PRESETS = {
  minimal: { name: 'Minimal', make: makeMinimalPreset },
};
