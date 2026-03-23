// Canvas rendering for the world, creatures, and neural network visualization

import { CELL, CELL_COLORS } from './world.js';
import { getActivations } from './ctrnn.js';

const TAU = Math.PI * 2;

// --- Particle system (little sparkles when eating, etc.) ---

const particles = [];

export function spawnParticles(x, y, color, count = 5) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2 - 1,
      life: 1.0,
      color,
      size: 1.5 + Math.random() * 2,
    });
  }
}

function tickParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.05; // gravity
    p.life -= dt * 0.03;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles(ctx) {
  for (const p of particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, TAU);
    ctx.fillStyle = p.color.replace(')', `, ${p.life})`).replace('rgb', 'rgba');
    ctx.fill();
  }
}

// --- Renderer ---

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

export function renderWorld(r, world, cellSize) {
  const { ctx } = r;

  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const cell = world.grid[y][x];
      const px = x * cellSize;
      const py = y * cellSize;

      // Base tile
      ctx.fillStyle = '#141422';
      ctx.fillRect(px, py, cellSize, cellSize);

      // Subtle grid
      ctx.strokeStyle = '#ffffff06';
      ctx.strokeRect(px, py, cellSize, cellSize);

      if (cell === CELL.FOOD) {
        // Little green berry
        const cx = px + cellSize / 2;
        const cy = py + cellSize / 2;
        const r = cellSize * 0.28;

        // Berry body
        ctx.beginPath();
        ctx.arc(cx, cy + 1, r, 0, TAU);
        ctx.fillStyle = '#6ee7a0';
        ctx.fill();

        // Highlight
        ctx.beginPath();
        ctx.arc(cx - r * 0.25, cy - r * 0.15, r * 0.35, 0, TAU);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fill();

        // Little stem
        ctx.beginPath();
        ctx.moveTo(cx, cy - r + 1);
        ctx.lineTo(cx + 2, cy - r - 3);
        ctx.strokeStyle = '#4a9';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (cell === CELL.HAZARD) {
        // Spiky red danger
        const cx = px + cellSize / 2;
        const cy = py + cellSize / 2;
        const r = cellSize * 0.3;
        const spikes = 6;

        ctx.beginPath();
        for (let s = 0; s < spikes * 2; s++) {
          const angle = (s / (spikes * 2)) * TAU - Math.PI / 2;
          const dist = s % 2 === 0 ? r : r * 0.5;
          const sx = cx + Math.cos(angle) * dist;
          const sy = cy + Math.sin(angle) * dist;
          if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fillStyle = '#f87171';
        ctx.fill();

        // Inner dot
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.25, 0, TAU);
        ctx.fillStyle = '#fca5a5';
        ctx.fill();
      }

      if (cell === CELL.WALL) {
        // Rounded wall block
        const inset = 1;
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(px + inset, py + inset, cellSize - inset * 2, cellSize - inset * 2, 3);
        ctx.fill();

        // Brick lines
        ctx.strokeStyle = '#374151';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(px + cellSize * 0.5, py + inset);
        ctx.lineTo(px + cellSize * 0.5, py + cellSize * 0.5);
        ctx.moveTo(px + inset, py + cellSize * 0.5);
        ctx.lineTo(px + cellSize - inset, py + cellSize * 0.5);
        ctx.moveTo(px + cellSize * 0.25, py + cellSize * 0.5);
        ctx.lineTo(px + cellSize * 0.25, py + cellSize - inset);
        ctx.stroke();
      }
    }
  }

  // Tick + draw particles
  tickParticles(1);
  drawParticles(ctx);
}

// --- Creature rendering ---

export function renderCreature(r, creature, cellSize, opts) {
  const { ctx } = r;
  const px = creature.x * cellSize;
  const py = creature.y * cellSize;

  const small = opts?.smallCreatures;

  // Trail (skip in arena mode)
  if (creature.trail.length > 1 && !small) {
    ctx.beginPath();
    ctx.strokeStyle = `hsla(${creature.hue}, 70%, 60%, 0.12)`;
    ctx.lineWidth = 2;
    for (let i = 0; i < creature.trail.length; i++) {
      const t = creature.trail[i];
      const method = i === 0 ? 'moveTo' : 'lineTo';
      ctx[method](t.x * cellSize, t.y * cellSize);
    }
    ctx.stroke();
  }

  const radius = small ? cellSize * 0.28 : cellSize * 0.42;
  const activations = creature.prevActivations || getActivations(creature.net);

  // Find modulator (mood)
  let arousalIdx = creature.net.neurons.findIndex(n => n.type === 'modulator');
  if (arousalIdx === -1) arousalIdx = 0;
  const arousal = activations[arousalIdx] ?? 0.5;

  // Movement direction for eye tracking
  let dx = 0, dy = 0;
  if (creature.trail.length >= 2) {
    const last = creature.trail[creature.trail.length - 1];
    const prev = creature.trail[creature.trail.length - 2];
    dx = last.x - prev.x;
    dy = last.y - prev.y;
    const mag = Math.sqrt(dx * dx + dy * dy);
    if (mag > 0.01) { dx /= mag; dy /= mag; }
    else { dx = 0; dy = 0; }
  }

  // --- Shadow ---
  ctx.beginPath();
  ctx.ellipse(px, py + radius * 0.85, radius * 0.7, radius * 0.25, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fill();

  // --- Body ---
  // Slight squash when moving fast
  const speed = Math.sqrt(dx * dx + dy * dy);
  const squash = 1 + speed * 0.08;

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1 / squash, squash);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fillStyle = `hsl(${creature.hue}, ${65 + arousal * 25}%, ${45 + arousal * 15}%)`;
  ctx.fill();

  // Body outline
  ctx.strokeStyle = `hsl(${creature.hue}, 70%, ${60 + arousal * 15}%)`;
  ctx.lineWidth = small ? 1 : 1.5;
  ctx.stroke();

  // Cheek blush (more visible when happy / well-fed)
  const blush = Math.max(0, 1 - creature.hunger) * 0.3;
  if (blush > 0.05 && !small) {
    ctx.beginPath();
    ctx.arc(-radius * 0.55, radius * 0.2, radius * 0.22, 0, TAU);
    ctx.fillStyle = `hsla(350, 70%, 65%, ${blush})`;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(radius * 0.55, radius * 0.2, radius * 0.22, 0, TAU);
    ctx.fillStyle = `hsla(350, 70%, 65%, ${blush})`;
    ctx.fill();
  }

  ctx.restore();

  // --- Eyes ---
  const eyeSpacing = radius * 0.38;
  const eyeY = -radius * 0.15;
  const eyeRadius = small ? radius * 0.28 : radius * 0.3;
  const pupilRadius = eyeRadius * 0.55;
  const pupilShift = eyeRadius * 0.25;

  for (const side of [-1, 1]) {
    const ex = px + side * eyeSpacing;
    const ey = py + eyeY;

    // Eye white
    ctx.beginPath();
    ctx.arc(ex, ey, eyeRadius, 0, TAU);
    ctx.fillStyle = '#fff';
    ctx.fill();

    // Pupil (looks in movement direction)
    ctx.beginPath();
    ctx.arc(
      ex + dx * pupilShift,
      ey + dy * pupilShift,
      pupilRadius,
      0, TAU
    );
    ctx.fillStyle = '#222';
    ctx.fill();

    // Eye highlight
    ctx.beginPath();
    ctx.arc(ex + eyeRadius * 0.15, ey - eyeRadius * 0.15, eyeRadius * 0.2, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
  }

  // --- Mouth (expression based on state) ---
  if (!small) {
    const mouthY = py + radius * 0.35;
    const mouthW = radius * 0.35;

    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';

    if (creature.safety < 0.4) {
      // Scared — little O mouth
      ctx.beginPath();
      ctx.arc(px, mouthY, radius * 0.12, 0, TAU);
      ctx.strokeStyle = `hsl(${creature.hue}, 40%, 30%)`;
      ctx.stroke();
    } else if (creature.hunger > 0.7) {
      // Hungry — wavy frown
      ctx.beginPath();
      ctx.moveTo(px - mouthW, mouthY);
      ctx.quadraticCurveTo(px, mouthY + radius * 0.2, px + mouthW, mouthY);
      ctx.strokeStyle = `hsl(${creature.hue}, 40%, 30%)`;
      ctx.stroke();
    } else {
      // Happy — smile
      ctx.beginPath();
      ctx.moveTo(px - mouthW, mouthY - 1);
      ctx.quadraticCurveTo(px, mouthY + radius * 0.25, px + mouthW, mouthY - 1);
      ctx.strokeStyle = `hsl(${creature.hue}, 40%, 30%)`;
      ctx.stroke();
    }

    ctx.lineCap = 'butt';
  }

  // --- Arm tentacle (modular creatures) ---
  if (creature.modular) {
    // Compute tip relative to body, unwrapping world coordinates
    let tipDx = creature.armTipX - creature.x;
    let tipDy = creature.armTipY - creature.y;

    // If the difference is more than half the world, it wrapped
    if (opts?.worldW) {
      if (tipDx > opts.worldW / 2) tipDx -= opts.worldW;
      else if (tipDx < -opts.worldW / 2) tipDx += opts.worldW;
      if (tipDy > opts.worldH / 2) tipDy -= opts.worldH;
      else if (tipDy < -opts.worldH / 2) tipDy += opts.worldH;
    }

    const tipPx = px + tipDx * cellSize;
    const tipPy = py + tipDy * cellSize;

    // Perpendicular offset for organic curve
    const adx = tipPx - px;
    const ady = tipPy - py;
    const perpX = -ady * 0.25;
    const perpY = adx * 0.25;
    const ctrlX = (px + tipPx) / 2 + perpX;
    const ctrlY = (py + tipPy) / 2 + perpY;

    // Arm line
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipPx, tipPy);
    ctx.strokeStyle = `hsla(${creature.hue}, 60%, 55%, 0.8)`;
    ctx.lineWidth = small ? 1.5 : 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Hand (small circle at arm tip)
    ctx.beginPath();
    ctx.arc(tipPx, tipPy, small ? 2 : 3.5, 0, TAU);
    ctx.fillStyle = `hsl(${creature.hue}, 65%, 60%)`;
    ctx.fill();
    ctx.strokeStyle = `hsl(${creature.hue}, 70%, 70%)`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // --- Hunger indicator (subtle belly ring) ---
  if (creature.hunger > 0.3 && !small) {
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.55, 0, TAU * creature.hunger);
    ctx.strokeStyle = `hsla(0, 70%, 55%, ${creature.hunger * 0.5})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // --- Elite glow (if opts.elite) ---
  if (opts?.elite) {
    ctx.beginPath();
    ctx.arc(px, py, radius + 4, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // --- Name tag ---
  if (creature.name && !small) {
    ctx.fillStyle = `hsla(${creature.hue}, 60%, 75%, 0.8)`;
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(creature.name, px, py - radius - 6);
    ctx.textAlign = 'start';
  }

  // --- Thought bubble (compact, near head) ---
  if (!small && creature.thought) {
    const bx = px + radius + 6;
    const by = py - radius - 2;
    const text = creature.thought;

    ctx.font = '9px sans-serif';
    const tw = ctx.measureText(text).width + 8;

    // Bubble
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(bx, by - 10, tw, 14, 5);
    ctx.fill();

    // Little tail
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 3, by + 4);
    ctx.lineTo(bx + 4, by + 2);
    ctx.closePath();
    ctx.fill();

    // Text
    ctx.fillStyle = '#333';
    ctx.fillText(text, bx + 4, by + 1);
  }
}

// --- Network brain panel ---

export function renderNetwork(r, creature, x, y, width, height) {
  const { ctx } = r;
  const net = creature.net;
  const activations = creature.prevActivations || getActivations(net);

  // Background panel
  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = `hsla(${creature.hue}, 60%, 40%, 0.5)`;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  // Title
  ctx.fillStyle = `hsl(${creature.hue}, 70%, 70%)`;
  ctx.font = '11px sans-serif';
  const title = creature.name
    ? `${creature.name}'s brain`
    : `creature brain`;
  ctx.fillText(title, x + 8, y + 16);

  // Layout neurons in a circle
  const cx = x + width / 2;
  const cy = y + height / 2 + 12;
  const nodeRadius = Math.min(width, height) * 0.3;
  const nodeSize = net.size > 12 ? 8 : 10;

  const positions = net.neurons.map((_, i) => {
    const angle = (i / net.size) * TAU - Math.PI / 2;
    return {
      nx: cx + Math.cos(angle) * nodeRadius,
      ny: cy + Math.sin(angle) * nodeRadius,
    };
  });

  // Draw connections
  for (let i = 0; i < net.size; i++) {
    for (let j = 0; j < net.size; j++) {
      const w = net.weights[i][j];
      if (Math.abs(w) < 0.1) continue;

      const from = positions[j];
      const to = positions[i];
      const strength = Math.min(Math.abs(w) / 4, 1);

      ctx.beginPath();
      ctx.moveTo(from.nx, from.ny);
      ctx.lineTo(to.nx, to.ny);
      ctx.strokeStyle = w > 0
        ? `rgba(100, 200, 255, ${strength * 0.4})`
        : `rgba(255, 100, 100, ${strength * 0.4})`;
      ctx.lineWidth = strength * 2;
      ctx.stroke();
    }
  }

  // Friendly type labels
  const friendlyType = {
    sensory: 'senses',
    drive: 'needs',
    modulator: 'mood',
    internal: 'thinks',
    motor: 'moves',
  };

  // Draw neurons
  for (let i = 0; i < net.size; i++) {
    const { nx, ny } = positions[i];
    const act = activations[i];
    const neuron = net.neurons[i];

    ctx.beginPath();
    ctx.arc(nx, ny, nodeSize, 0, TAU);

    const typeColors = {
      sensory: `hsl(200, 80%, ${30 + act * 50}%)`,
      drive: `hsl(30, 80%, ${30 + act * 50}%)`,
      modulator: `hsl(280, 80%, ${30 + act * 50}%)`,
      internal: `hsl(0, 0%, ${30 + act * 50}%)`,
      motor: `hsl(120, 80%, ${30 + act * 50}%)`,
    };

    ctx.fillStyle = typeColors[neuron.type] || typeColors.internal;
    ctx.fill();
    ctx.strokeStyle = '#fff3';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Label
    ctx.fillStyle = '#aaa';
    ctx.font = '8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(neuron.label, nx, ny + nodeSize + 10);
  }
  ctx.textAlign = 'start';

  // Drive readouts with friendly labels
  const readoutY = y + height - 30;
  ctx.font = '10px sans-serif';

  // Hunger bar
  ctx.fillStyle = '#555';
  ctx.fillText('hunger', x + 8, readoutY);
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(x + 52, readoutY - 8, 50, 8);
  ctx.fillStyle = creature.hunger > 0.7 ? '#f87171' : '#fb923c';
  ctx.fillRect(x + 52, readoutY - 8, 50 * creature.hunger, 8);

  // Safety bar
  ctx.fillStyle = '#555';
  ctx.fillText('safety', x + 8, readoutY + 14);
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(x + 52, readoutY + 6, 50, 8);
  ctx.fillStyle = creature.safety < 0.4 ? '#f87171' : '#4ade80';
  ctx.fillRect(x + 52, readoutY + 6, 50 * creature.safety, 8);

  // Mood readout
  let moodIdx = net.neurons.findIndex(n => n.type === 'modulator');
  if (moodIdx >= 0 && moodIdx < activations.length) {
    const mood = activations[moodIdx];
    ctx.fillStyle = '#555';
    ctx.fillText('mood', x + width / 2, readoutY);
    ctx.fillStyle = '#2a2a3a';
    ctx.fillRect(x + width / 2 + 32, readoutY - 8, 50, 8);
    ctx.fillStyle = `hsl(280, 60%, ${40 + mood * 30}%)`;
    ctx.fillRect(x + width / 2 + 32, readoutY - 8, 50 * mood, 8);
  }

  // Node count for genome creatures
  if (creature.genome) {
    ctx.fillStyle = '#555';
    ctx.fillText(`${creature.genome.nodes.length} neurons`, x + width / 2, readoutY + 14);
  }
}

// --- Dual network panel (brain + arm for modular creatures) ---

export function renderDualNetwork(r, creature, x, y, width, height) {
  const { ctx } = r;

  // Background panel
  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = `hsla(${creature.hue}, 60%, 40%, 0.5)`;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  const halfW = (width - 4) / 2;
  const dividerX = x + halfW + 2;

  // Dashed divider
  ctx.beginPath();
  ctx.setLineDash([3, 3]);
  ctx.moveTo(dividerX, y + 22);
  ctx.lineTo(dividerX, y + height - 35);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);

  // Brain half (left)
  drawNetworkHalf(ctx, creature.net, creature.prevActivations, creature.hue,
    x, y, halfW, height - 35,
    creature.name ? `${creature.name}'s brain` : 'brain');

  // Arm half (right)
  drawNetworkHalf(ctx, creature.armNet, creature.armActivations, creature.hue,
    dividerX + 2, y, halfW, height - 35,
    'arm');

  // Coupling lines between the two halves
  drawCouplingLines(ctx, creature, x, y, halfW, dividerX + 2, height - 35);

  // Drive readout bars at bottom
  const readoutY = y + height - 30;
  ctx.font = '10px sans-serif';

  ctx.fillStyle = '#555';
  ctx.fillText('hunger', x + 8, readoutY);
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(x + 52, readoutY - 8, 50, 8);
  ctx.fillStyle = creature.hunger > 0.7 ? '#f87171' : '#fb923c';
  ctx.fillRect(x + 52, readoutY - 8, 50 * creature.hunger, 8);

  ctx.fillStyle = '#555';
  ctx.fillText('safety', x + 8, readoutY + 14);
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(x + 52, readoutY + 6, 50, 8);
  ctx.fillStyle = creature.safety < 0.4 ? '#f87171' : '#4ade80';
  ctx.fillRect(x + 52, readoutY + 6, 50 * creature.safety, 8);

  // Feedback strength indicator
  ctx.fillStyle = '#555';
  ctx.fillText('coupling', x + width / 2, readoutY);
  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(x + width / 2 + 50, readoutY - 8, 40, 8);
  const fbAbs = Math.min(1, Math.abs(creature.armFeedback));
  ctx.fillStyle = '#d4a446';
  ctx.fillRect(x + width / 2 + 50, readoutY - 8, 40 * fbAbs, 8);

  // Node counts
  ctx.fillStyle = '#555';
  ctx.font = '9px sans-serif';
  ctx.fillText(
    `brain: ${creature.net.size}n  arm: ${creature.armNet.size}n`,
    x + width / 2, readoutY + 14
  );
}

function drawNetworkHalf(ctx, net, activations, hue, x, y, w, h, title) {
  const acts = activations || getActivations(net);

  // Title
  ctx.fillStyle = `hsl(${hue}, 70%, 70%)`;
  ctx.font = '10px sans-serif';
  ctx.fillText(title, x + 6, y + 14);

  // Layout neurons in a circle
  const cx = x + w / 2;
  const cy = y + h / 2 + 10;
  const nodeRadius = Math.min(w, h) * 0.28;
  const nodeSize = net.size > 10 ? 6 : 8;

  const positions = net.neurons.map((_, i) => {
    const angle = (i / net.size) * TAU - Math.PI / 2;
    return {
      nx: cx + Math.cos(angle) * nodeRadius,
      ny: cy + Math.sin(angle) * nodeRadius,
    };
  });

  // Draw connections
  for (let i = 0; i < net.size; i++) {
    for (let j = 0; j < net.size; j++) {
      const w2 = net.weights[i][j];
      if (Math.abs(w2) < 0.1) continue;

      const from = positions[j];
      const to = positions[i];
      const strength = Math.min(Math.abs(w2) / 4, 1);

      ctx.beginPath();
      ctx.moveTo(from.nx, from.ny);
      ctx.lineTo(to.nx, to.ny);
      ctx.strokeStyle = w2 > 0
        ? `rgba(100, 200, 255, ${strength * 0.35})`
        : `rgba(255, 100, 100, ${strength * 0.35})`;
      ctx.lineWidth = strength * 1.5;
      ctx.stroke();
    }
  }

  const typeColors = {
    sensory: (act) => `hsl(200, 80%, ${30 + act * 50}%)`,
    drive: (act) => `hsl(30, 80%, ${30 + act * 50}%)`,
    modulator: (act) => `hsl(280, 80%, ${30 + act * 50}%)`,
    internal: (act) => `hsl(0, 0%, ${30 + act * 50}%)`,
    motor: (act) => `hsl(120, 80%, ${30 + act * 50}%)`,
  };

  // Draw neurons
  for (let i = 0; i < net.size; i++) {
    const { nx, ny } = positions[i];
    const act = acts[i];
    const neuron = net.neurons[i];

    ctx.beginPath();
    ctx.arc(nx, ny, nodeSize, 0, TAU);
    const colorFn = typeColors[neuron.type] || typeColors.internal;
    ctx.fillStyle = colorFn(act);
    ctx.fill();
    ctx.strokeStyle = '#fff3';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Label
    ctx.fillStyle = '#999';
    ctx.font = '7px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(neuron.label, nx, ny + nodeSize + 8);
  }
  ctx.textAlign = 'start';
}

function drawCouplingLines(ctx, creature, panelX, panelY, halfW, armX, contentH) {
  // Draw gold lines representing signal-a, signal-b (brain→arm) and feedback (arm→brain)
  const brainCx = panelX + halfW / 2;
  const armCx = armX + halfW / 2;
  const midY = panelY + contentH / 2 + 10;

  const couplingColor = '#d4a446';
  const couplingAlpha = 0.6;

  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.2;

  // Signal A (brain → arm, upper)
  ctx.beginPath();
  ctx.moveTo(brainCx + halfW * 0.3, midY - 12);
  ctx.lineTo(armCx - halfW * 0.3, midY - 12);
  ctx.strokeStyle = `rgba(212, 164, 70, ${couplingAlpha})`;
  ctx.stroke();

  // Signal B (brain → arm, lower)
  ctx.beginPath();
  ctx.moveTo(brainCx + halfW * 0.3, midY + 4);
  ctx.lineTo(armCx - halfW * 0.3, midY + 4);
  ctx.strokeStyle = `rgba(212, 164, 70, ${couplingAlpha})`;
  ctx.stroke();

  // Feedback (arm → brain, bottom)
  ctx.beginPath();
  ctx.moveTo(armCx - halfW * 0.3, midY + 20);
  ctx.lineTo(brainCx + halfW * 0.3, midY + 20);
  ctx.strokeStyle = `rgba(180, 140, 60, ${couplingAlpha * 0.7})`;
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.restore();

  // Labels
  ctx.fillStyle = '#a08030';
  ctx.font = '7px sans-serif';
  ctx.textAlign = 'center';
  const labelX = (brainCx + armCx) / 2;
  ctx.fillText('sig-a', labelX, midY - 14);
  ctx.fillText('sig-b', labelX, midY + 2);
  ctx.fillText('fb', labelX, midY + 18);
  ctx.textAlign = 'start';
}

// --- Behavioral breakdown panel ---

export function renderBehaviorBreakdown(r, history, x, y, width, height) {
  const { ctx } = r;

  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#888';
  ctx.font = '10px sans-serif';
  ctx.fillText('champion breakdown', x + 4, y + 12);

  if (history.length === 0) return;

  const latest = history[history.length - 1];
  if (!latest.champion) return;

  // Running max across all generations for normalization
  let maxFood = 1, maxHazards = 1, maxExplored = 1, maxDistance = 1;
  for (const h of history) {
    if (!h.champion) continue;
    if (h.champion.food > maxFood) maxFood = h.champion.food;
    if (h.champion.hazards > maxHazards) maxHazards = h.champion.hazards;
    if (h.champion.explored > maxExplored) maxExplored = h.champion.explored;
    if (h.champion.distance > maxDistance) maxDistance = h.champion.distance;
  }

  const champ = latest.champion;
  const barMaxW = (width - 16) / 2 - 50;
  const barH = 8;
  const leftCol = x + 4;
  const rightCol = x + width / 2 + 4;
  const row1Y = y + 24;
  const row2Y = y + 40;

  const bars = [
    { label: 'food',     val: champ.food,     max: maxFood,     color: '#4ade80', x: leftCol,  y: row1Y },
    { label: 'explored', val: champ.explored, max: maxExplored, color: '#60a5fa', x: rightCol, y: row1Y },
    { label: 'hazards',  val: champ.hazards,  max: maxHazards,  color: '#f87171', x: leftCol,  y: row2Y },
    { label: 'moved',    val: champ.distance, max: maxDistance,  color: '#fbbf24', x: rightCol, y: row2Y },
  ];

  ctx.font = '9px sans-serif';
  for (const bar of bars) {
    // Label
    ctx.fillStyle = '#777';
    ctx.fillText(bar.label, bar.x, bar.y + 7);

    // Background
    const bx = bar.x + 48;
    ctx.fillStyle = '#2a2a3a';
    ctx.fillRect(bx, bar.y, barMaxW, barH);

    // Fill
    const fill = bar.max > 0 ? (bar.val / bar.max) : 0;
    ctx.fillStyle = bar.color;
    ctx.fillRect(bx, bar.y, barMaxW * Math.min(fill, 1), barH);

    // Value text
    ctx.fillStyle = '#aaa';
    const valStr = bar.val % 1 === 0 ? String(bar.val) : bar.val.toFixed(1);
    ctx.fillText(valStr, bx + barMaxW + 4, bar.y + 7);
  }
}

// --- Arena rendering helpers ---

export function renderEliteGlow(r, creature, cellSize) {
  // Handled by opts.elite in renderCreature now
}

export function renderFitnessChart(r, fitnesses, x, y, width, height) {
  const { ctx } = r;

  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#888';
  ctx.font = '10px sans-serif';
  ctx.fillText('scores', x + 4, y + 12);

  if (fitnesses.length === 0) return;

  const sorted = [...fitnesses].sort((a, b) => b - a);
  const maxFit = Math.max(...sorted, 1);
  const barW = Math.max(1, (width - 8) / sorted.length);
  const chartH = height - 20;

  for (let i = 0; i < sorted.length; i++) {
    const barH = Math.max(0, (sorted[i] / maxFit) * chartH);
    const bx = x + 4 + i * barW;
    const by = y + height - 4 - barH;

    ctx.fillStyle = i < 2
      ? `rgba(255, 215, 0, 0.7)`
      : `rgba(100, 180, 255, 0.5)`;
    ctx.fillRect(bx, by, Math.max(1, barW - 1), barH);
  }
}

export function renderGenerationStats(r, stats, x, y) {
  const { ctx } = r;

  ctx.fillStyle = '#aaa';
  ctx.font = '12px sans-serif';
  ctx.fillText(`generation ${stats.generation}`, x, y);

  ctx.fillStyle = '#777';
  ctx.font = '10px sans-serif';
  ctx.fillText(`champion: ${stats.bestFitness.toFixed(1)}`, x, y + 16);
  ctx.fillText(`average: ${stats.avgFitness.toFixed(1)}`, x, y + 30);

  // Progress bar for ticks
  const barX = x;
  const barY = y + 38;
  const barW = 140;
  const barH = 6;
  const progress = stats.ticksInGen / stats.ticksPerGen;

  ctx.fillStyle = '#2a2a3a';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = `hsl(${progress * 120}, 60%, 50%)`;
  ctx.fillRect(barX, barY, barW * progress, barH);
}

export function renderFitnessHistory(r, history, x, y, width, height) {
  const { ctx } = r;

  if (history.length < 2) return;

  ctx.fillStyle = '#0d0d1a';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = '#888';
  ctx.font = '10px sans-serif';
  ctx.fillText('progress over time', x + 4, y + 12);

  const maxVal = Math.max(...history.map(h => h.best), 1);
  const chartH = height - 20;
  const chartW = width - 8;
  const step = chartW / Math.max(history.length - 1, 1);

  // Component trend lines (behind the main fitness lines)
  const hasComponents = history.some(h => h.champion);
  if (hasComponents) {
    // Find per-component running maxes
    let maxFood = 1, maxExplored = 1, maxHazards = 1, maxDist = 1;
    for (const h of history) {
      if (!h.champion) continue;
      if (h.champion.food > maxFood) maxFood = h.champion.food;
      if (h.champion.explored > maxExplored) maxExplored = h.champion.explored;
      if (h.champion.hazards > maxHazards) maxHazards = h.champion.hazards;
      if (h.champion.distance > maxDist) maxDist = h.champion.distance;
    }

    const components = [
      { key: 'food',     max: maxFood,     color: 'rgba(74, 222, 128, 0.35)' },
      { key: 'explored', max: maxExplored, color: 'rgba(96, 165, 250, 0.35)' },
      { key: 'hazards',  max: maxHazards,  color: 'rgba(248, 113, 113, 0.35)', invert: true },
      { key: 'distance', max: maxDist,     color: 'rgba(251, 191, 36, 0.35)' },
    ];

    for (const comp of components) {
      ctx.beginPath();
      ctx.strokeStyle = comp.color;
      ctx.lineWidth = 0.8;
      let started = false;
      for (let i = 0; i < history.length; i++) {
        const h = history[i];
        if (!h.champion) continue;
        const hx = x + 4 + i * step;
        let norm = h.champion[comp.key] / comp.max;
        if (comp.invert) norm = 1 - norm;
        const hy = y + height - 4 - norm * chartH;
        if (!started) { ctx.moveTo(hx, hy); started = true; }
        else ctx.lineTo(hx, hy);
      }
      ctx.stroke();
    }
  }

  // Best fitness line (gold)
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.8)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < history.length; i++) {
    const hx = x + 4 + i * step;
    const hy = y + height - 4 - (history[i].best / maxVal) * chartH;
    if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
  }
  ctx.stroke();

  // Average fitness line (blue)
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(100, 180, 255, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < history.length; i++) {
    const hx = x + 4 + i * step;
    const hy = y + height - 4 - (history[i].avg / maxVal) * chartH;
    if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
  }
  ctx.stroke();
}
