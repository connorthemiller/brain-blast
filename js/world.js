// Simple grid world with objects for creatures to sense and interact with

export const CELL = {
  EMPTY: 0,
  FOOD: 1,
  WALL: 2,
  HAZARD: 3,
};

export const CELL_COLORS = {
  [CELL.EMPTY]: '#1a1a2e',
  [CELL.FOOD]: '#4ade80',
  [CELL.WALL]: '#475569',
  [CELL.HAZARD]: '#f87171',
};

export function createWorld(width, height) {
  const grid = [];
  for (let y = 0; y < height; y++) {
    grid[y] = new Uint8Array(width);
  }

  const world = { grid, width, height };

  // Scatter some food
  for (let i = 0; i < Math.floor(width * height * 0.08); i++) {
    const x = Math.floor(Math.random() * width);
    const y = Math.floor(Math.random() * height);
    if (grid[y][x] === CELL.EMPTY) {
      grid[y][x] = CELL.FOOD;
    }
  }

  // A few hazards
  for (let i = 0; i < Math.floor(width * height * 0.03); i++) {
    const x = Math.floor(Math.random() * width);
    const y = Math.floor(Math.random() * height);
    if (grid[y][x] === CELL.EMPTY) {
      grid[y][x] = CELL.HAZARD;
    }
  }

  return world;
}

export function getCell(world, x, y) {
  const wx = ((x % world.width) + world.width) % world.width;
  const wy = ((y % world.height) + world.height) % world.height;
  return world.grid[wy][wx];
}

export function setCell(world, x, y, value) {
  const wx = ((x % world.width) + world.width) % world.width;
  const wy = ((y % world.height) + world.height) % world.height;
  world.grid[wy][wx] = value;
}

// Sense the 8 neighbors + current cell around a position
export function senseAround(world, x, y) {
  const dirs = [
    [-1, -1], [0, -1], [1, -1],
    [-1,  0],          [1,  0],
    [-1,  1], [0,  1], [1,  1],
  ];

  const current = getCell(world, Math.floor(x), Math.floor(y));
  const nearby = dirs.map(([dx, dy]) => getCell(world, Math.floor(x) + dx, Math.floor(y) + dy));

  return {
    current,
    nearby,      // 8 surrounding cells
    foodNear: nearby.filter(c => c === CELL.FOOD).length,
    hazardNear: nearby.filter(c => c === CELL.HAZARD).length,
    wallNear: nearby.filter(c => c === CELL.WALL).length,
  };
}

// Directional sensing: bearing vectors toward nearest food/hazard within scan radius
export function senseDirectional(world, x, y, radius = 5) {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const w = world.width;
  const h = world.height;

  let nearestFood = null;
  let nearestHazard = null;
  let foodDist = Infinity;
  let hazardDist = Infinity;
  let wallNear = 0;

  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;

      const gx = ((cx + dx) % w + w) % w;
      const gy = ((cy + dy) % h + h) % h;
      const cell = world.grid[gy][gx];

      // Toroidal shortest path
      let sdx = dx;
      let sdy = dy;
      if (sdx > w / 2) sdx -= w;
      else if (sdx < -w / 2) sdx += w;
      if (sdy > h / 2) sdy -= h;
      else if (sdy < -h / 2) sdy += h;

      const dist = Math.sqrt(sdx * sdx + sdy * sdy);
      if (dist > radius) continue;

      // Wall count from immediate neighbors only
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && cell === CELL.WALL) {
        wallNear++;
      }

      if (cell === CELL.FOOD && dist < foodDist) {
        foodDist = dist;
        nearestFood = { dx: sdx, dy: sdy };
      }

      if (cell === CELL.HAZARD && dist < hazardDist) {
        hazardDist = dist;
        nearestHazard = { dx: sdx, dy: sdy };
      }
    }
  }

  // Compute bearing vectors: unit direction * inverse distance strength
  let foodDx = 0, foodDy = 0;
  if (nearestFood) {
    const strength = 1 - (foodDist / radius);
    foodDx = (nearestFood.dx / foodDist) * strength;
    foodDy = (nearestFood.dy / foodDist) * strength;
  }

  let hazardDx = 0, hazardDy = 0;
  if (nearestHazard) {
    const strength = 1 - (hazardDist / radius);
    hazardDx = (nearestHazard.dx / hazardDist) * strength;
    hazardDy = (nearestHazard.dy / hazardDist) * strength;
  }

  return { foodDx, foodDy, hazardDx, hazardDy, wallNear };
}

// Respawn food occasionally to keep the world alive
export function tickWorld(world) {
  if (Math.random() < 0.02) {
    const x = Math.floor(Math.random() * world.width);
    const y = Math.floor(Math.random() * world.height);
    if (world.grid[y][x] === CELL.EMPTY) {
      world.grid[y][x] = CELL.FOOD;
    }
  }
}
