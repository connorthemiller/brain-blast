// Brain Blast — main entry point and simulation loop

import { createWorld, tickWorld } from './world.js';
import { createCreature, stepCreature, createCreatureFromGenome } from './creature.js';
import {
  createRenderer, renderWorld, renderCreature, renderNetwork, renderDualNetwork,
  renderFitnessChart, renderGenerationStats, renderFitnessHistory,
  renderBehaviorBreakdown,
} from './renderer.js';
import {
  createEvolution, startGeneration, trackCreatureInteractions,
  nextGeneration, scoreFitness, getSelectedCreature,
} from './evolution.js';
import { saveTemplate, loadTemplate, listTemplates, deleteTemplate } from './templates.js';
import { cloneGenome, cloneGenomePair } from './genome.js';
import { createNarrator, generateNarrative, toggleLLM, resetNarrator, attachToDOM } from './narrator.js';

// --- Config ---
const WORLD_W = 24;
const WORLD_H = 24;
const CELL_SIZE = 20;
const SIM_DT = 0.1;
const NETWORK_PANEL_W = 260;
const NETWORK_PANEL_H = 260;
const FITNESS_CHART_W = 200;
const FITNESS_CHART_H = 100;
const HISTORY_CHART_W = 200;
const HISTORY_CHART_H = 80;
const BREAKDOWN_PANEL_H = 65;

// --- State ---
let world;
let creatures = [];
let renderer;
let paused = false;
let simSpeed = 1;
let tickCount = 0;
let mode = 'sandbox'; // 'sandbox' | 'arena'
let evo = null;
let narrator = null;

// --- DOM refs ---
let btnSandbox, btnArena, btnPause, btnReset, btnSpeed;
let arenaControls, arenaGen, arenaBest, arenaAvg;
let wFoodSlider, wHazardSlider, wExploreSlider, wActivitySlider;
let wFoodVal, wHazardVal, wExploreVal, wActivityVal;
let btnSaveBest, templateSelect, btnLoadTemplate, btnDeleteTemplate;
let btnModular;
let narrativePanel, narrativeText, btnLlmToggle;

function init() {
  const canvas = document.getElementById('canvas');

  renderer = createRenderer(canvas);

  // Cache DOM elements
  btnSandbox = document.getElementById('btn-sandbox');
  btnArena = document.getElementById('btn-arena');
  btnPause = document.getElementById('btn-pause');
  btnReset = document.getElementById('btn-reset');
  btnSpeed = document.getElementById('btn-speed');
  arenaControls = document.getElementById('arena-controls');
  arenaGen = document.getElementById('arena-gen');
  arenaBest = document.getElementById('arena-best');
  arenaAvg = document.getElementById('arena-avg');
  wFoodSlider = document.getElementById('w-food');
  wHazardSlider = document.getElementById('w-hazard');
  wExploreSlider = document.getElementById('w-explore');
  wActivitySlider = document.getElementById('w-activity');
  wFoodVal = document.getElementById('w-food-val');
  wHazardVal = document.getElementById('w-hazard-val');
  wExploreVal = document.getElementById('w-explore-val');
  wActivityVal = document.getElementById('w-activity-val');
  btnSaveBest = document.getElementById('btn-save-best');
  templateSelect = document.getElementById('template-select');
  btnLoadTemplate = document.getElementById('btn-load-template');
  btnDeleteTemplate = document.getElementById('btn-delete-template');
  btnModular = document.getElementById('btn-modular');
  narrativePanel = document.getElementById('narrative-panel');
  narrativeText = document.getElementById('narrative-text');
  btnLlmToggle = document.getElementById('btn-llm-toggle');

  // Narrator
  narrator = createNarrator();
  attachToDOM(narrator, narrativeText);
  btnLlmToggle.addEventListener('click', async () => {
    const enabled = await toggleLLM(narrator);
    btnLlmToggle.classList.toggle('active', enabled);
  });

  // Mode toggle
  btnSandbox.addEventListener('click', () => switchMode('sandbox'));
  btnArena.addEventListener('click', () => switchMode('arena'));

  // Shared controls
  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.textContent = paused ? 'play' : 'pause';
  });

  btnReset.addEventListener('click', () => {
    if (mode === 'sandbox') resetSandbox();
    else resetArena();
  });

  btnSpeed.addEventListener('click', () => {
    simSpeed = simSpeed === 1 ? 3 : simSpeed === 3 ? 10 : simSpeed === 10 ? 20 : 1;
    btnSpeed.textContent = `speed: ${simSpeed}x`;
  });

  // Fitness weight sliders
  for (const [slider, valEl] of [
    [wFoodSlider, wFoodVal],
    [wHazardSlider, wHazardVal],
    [wExploreSlider, wExploreVal],
    [wActivitySlider, wActivityVal],
  ]) {
    slider.addEventListener('input', () => {
      valEl.textContent = slider.value;
      if (evo) syncFitnessWeights();
    });
  }

  // Template controls
  btnSaveBest.addEventListener('click', saveBestTemplate);
  btnLoadTemplate.addEventListener('click', loadSelectedTemplate);
  btnDeleteTemplate.addEventListener('click', deleteSelectedTemplate);

  // Modular body toggle
  btnModular.addEventListener('click', () => {
    btnModular.classList.toggle('active');
    resetArena();
  });

  // Click canvas to select creature in arena
  canvas.addEventListener('click', (e) => {
    if (mode !== 'arena' || !evo) return;
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / (rect.width / canvas.width);
    const my = (e.clientY - rect.top) / (rect.height / canvas.height);
    selectCreatureAt(mx, my);
  });

  // Start in sandbox
  resetSandbox();
  loop();
}

// --- Mode Switching ---

function switchMode(newMode) {
  mode = newMode;
  paused = false;
  btnPause.textContent = 'pause';

  btnSandbox.classList.toggle('active', mode === 'sandbox');
  btnArena.classList.toggle('active', mode === 'arena');
  arenaControls.classList.toggle('hidden', mode === 'sandbox');
  narrativePanel.classList.toggle('hidden', mode === 'sandbox');

  if (mode === 'sandbox') {
    evo = null;
    resetSandbox();
  } else {
    resetArena();
  }

  sizeCanvas();
}

function sizeCanvas() {
  const canvas = renderer.canvas;
  const worldPixelW = WORLD_W * CELL_SIZE;
  const worldPixelH = WORLD_H * CELL_SIZE;

  if (mode === 'sandbox') {
    const totalW = Math.max(worldPixelW, NETWORK_PANEL_W * 2 + 20);
    const totalH = worldPixelH + NETWORK_PANEL_H + 10;
    canvas.width = totalW;
    canvas.height = totalH;
  } else {
    // Arena: world + side panels for network + fitness charts
    const sideW = NETWORK_PANEL_W + 20;
    const totalW = worldPixelW + sideW;
    // Side panel: 15 padding + 55 stats + 65 breakdown + 5 gap + 260 network + 5 gap + 100 chart + 5 gap + 80 history + 10 bottom
    const sideH = 15 + 55 + BREAKDOWN_PANEL_H + 5 + NETWORK_PANEL_H + 5 + FITNESS_CHART_H + 5 + HISTORY_CHART_H + 10;
    const totalH = Math.max(worldPixelH, sideH);
    canvas.width = totalW;
    canvas.height = totalH;
  }
}

// --- Sandbox ---

function resetSandbox() {
  world = createWorld(WORLD_W, WORLD_H);
  creatures = [
    createCreature(WORLD_W * 0.3, WORLD_H * 0.5, { hue: 200 }),
    createCreature(WORLD_W * 0.7, WORLD_H * 0.5, { hue: 30 }),
  ];
  tickCount = 0;
  sizeCanvas();
}

function updateSandbox() {
  for (let s = 0; s < simSpeed; s++) {
    for (const creature of creatures) {
      stepCreature(creature, world, SIM_DT);
    }
    tickWorld(world);
    tickCount++;
  }
}

function renderSandbox() {
  const { ctx, canvas } = renderer;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  renderWorld(renderer, world, CELL_SIZE);

  for (const creature of creatures) {
    renderCreature(renderer, creature, CELL_SIZE, { worldW: WORLD_W, worldH: WORLD_H });
  }

  // Network panels below the world
  const worldPixelH = WORLD_H * CELL_SIZE;
  for (let i = 0; i < creatures.length; i++) {
    renderNetwork(
      renderer, creatures[i],
      i * (NETWORK_PANEL_W + 10), worldPixelH + 5,
      NETWORK_PANEL_W, NETWORK_PANEL_H,
    );
  }

  // Tick counter
  ctx.fillStyle = '#555';
  ctx.font = '10px monospace';
  ctx.fillText(`tick: ${tickCount}`, canvas.width - 80, 14);
}

// --- Arena ---

function resetArena() {
  const modular = btnModular.classList.contains('active');
  evo = createEvolution(WORLD_W, WORLD_H, { modular });
  syncFitnessWeights();
  startGeneration(evo);
  if (narrator) resetNarrator(narrator);
  refreshTemplateList();
  sizeCanvas();
}

function syncFitnessWeights() {
  if (!evo) return;
  evo.cfg.fitnessWeights.food = parseFloat(wFoodSlider.value);
  evo.cfg.fitnessWeights.hazard = parseFloat(wHazardSlider.value);
  evo.cfg.fitnessWeights.explore = parseFloat(wExploreSlider.value);
  evo.cfg.fitnessWeights.activity = parseFloat(wActivitySlider.value);
}

function updateArena() {
  if (!evo) return;

  for (let s = 0; s < simSpeed; s++) {
    const running = trackCreatureInteractions(evo, SIM_DT);

    if (!running) {
      // Generation complete
      nextGeneration(evo);
      generateNarrative(narrator, evo);
      startGeneration(evo);
    }
  }

  // Update UI stats
  arenaGen.textContent = `generation ${evo.generation}`;

  if (evo.history.length > 0) {
    const last = evo.history[evo.history.length - 1];
    arenaBest.textContent = `champion: ${last.best.toFixed(1)}`;
    arenaAvg.textContent = `average: ${last.avg.toFixed(1)}`;
  }
}

function renderArena() {
  if (!evo) return;
  const { ctx, canvas } = renderer;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // World
  renderWorld(renderer, evo.world, CELL_SIZE);

  // All creatures (small)
  // Compute interim fitnesses for highlighting
  const interimFitnesses = evo.stats.map((stat, i) => {
    const w = evo.cfg.fitnessWeights;
    const totalCells = WORLD_W * WORLD_H;
    return (
      w.food * stat.foodEaten +
      w.explore * (stat.cellsVisited.size / totalCells) +
      w.hazard * stat.hazardHits +
      w.activity * stat.distanceTraveled
    );
  });

  // Find top 2 for elite glow
  const sortedIndices = interimFitnesses.map((f, i) => i).sort((a, b) => interimFitnesses[b] - interimFitnesses[a]);

  for (let i = 0; i < evo.creatures.length; i++) {
    const isElite = sortedIndices.indexOf(i) < 2;
    const isSelected = i === evo.selectedIdx;

    renderCreature(renderer, evo.creatures[i], CELL_SIZE, {
      smallCreatures: true,
      elite: isElite,
      worldW: WORLD_W,
      worldH: WORLD_H,
    });

    if (isSelected) {
      // Selection ring
      const px = evo.creatures[i].x * CELL_SIZE;
      const py = evo.creatures[i].y * CELL_SIZE;
      ctx.beginPath();
      ctx.arc(px, py, CELL_SIZE * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Side panel — right of world
  const panelX = WORLD_W * CELL_SIZE + 10;
  let panelY = 15;

  // Generation stats
  renderGenerationStats(renderer, {
    generation: evo.generation,
    bestFitness: evo.history.length > 0 ? evo.history[evo.history.length - 1].best : 0,
    avgFitness: evo.history.length > 0 ? evo.history[evo.history.length - 1].avg : 0,
    ticksInGen: evo.ticksInGen,
    ticksPerGen: evo.cfg.ticksPerGen,
  }, panelX, panelY);
  panelY += 55;

  // Behavioral breakdown panel
  if (evo.history.length > 0) {
    renderBehaviorBreakdown(renderer, evo.history, panelX, panelY, NETWORK_PANEL_W, BREAKDOWN_PANEL_H);
  }
  panelY += BREAKDOWN_PANEL_H + 5;

  // Network of selected/best creature
  const selected = getSelectedCreature(evo);
  if (selected) {
    if (selected.modular) {
      renderDualNetwork(renderer, selected, panelX, panelY, NETWORK_PANEL_W, NETWORK_PANEL_H);
    } else {
      renderNetwork(renderer, selected, panelX, panelY, NETWORK_PANEL_W, NETWORK_PANEL_H);
    }
    panelY += NETWORK_PANEL_H + 5;
  }

  // Fitness bar chart (current generation)
  renderFitnessChart(renderer, interimFitnesses, panelX, panelY, FITNESS_CHART_W, FITNESS_CHART_H);
  panelY += FITNESS_CHART_H + 5;

  // Fitness history sparkline
  if (evo.history.length > 0) {
    renderFitnessHistory(renderer, evo.history, panelX, panelY, HISTORY_CHART_W, HISTORY_CHART_H);
  }

  // Tick counter
  ctx.fillStyle = '#555';
  ctx.font = '10px monospace';
  ctx.fillText(`tick: ${evo.ticksInGen}`, canvas.width - 80, 14);
}

function selectCreatureAt(mx, my) {
  // Convert pixel coords to world coords
  const wx = mx / CELL_SIZE;
  const wy = my / CELL_SIZE;

  let closest = -1;
  let minDist = Infinity;

  for (let i = 0; i < evo.creatures.length; i++) {
    const c = evo.creatures[i];
    const dx = c.x - wx;
    const dy = c.y - wy;
    const dist = dx * dx + dy * dy;
    if (dist < minDist) {
      minDist = dist;
      closest = i;
    }
  }

  if (closest >= 0 && minDist < 4) {
    evo.selectedIdx = closest;
  }
}

// --- Templates ---

function refreshTemplateList() {
  const templates = listTemplates();
  templateSelect.innerHTML = '<option value="">load template...</option>';
  for (const t of templates) {
    const opt = document.createElement('option');
    opt.value = t.name;
    const tag = t.modular ? ' [mod]' : '';
    opt.textContent = `${t.name} (${t.nodeCount}n, gen ${t.generation})${tag}`;
    templateSelect.appendChild(opt);
  }
}

function saveBestTemplate() {
  if (!evo || evo.creatures.length === 0) return;

  // Score current generation if not yet scored
  if (evo.fitnesses.length === 0) scoreFitness(evo);

  let bestIdx = 0;
  for (let i = 1; i < evo.fitnesses.length; i++) {
    if (evo.fitnesses[i] > evo.fitnesses[bestIdx]) bestIdx = i;
  }

  const genome = evo.genomes[bestIdx];
  const suffix = evo.cfg.modular ? '-modular' : '';
  const name = prompt('Template name:', `gen${evo.generation}-best${suffix}`);
  if (!name) return;

  saveTemplate(name, genome, {
    generation: evo.generation,
    fitness: evo.fitnesses[bestIdx],
  });

  refreshTemplateList();
}

function loadSelectedTemplate() {
  const name = templateSelect.value;
  if (!name) return;

  const result = loadTemplate(name);
  if (!result) return;

  if (mode === 'arena') {
    // Inject into population (replace worst genome)
    if (evo && evo.genomes.length > 0) {
      const isModularTemplate = result.meta.modular;
      if (isModularTemplate && evo.cfg.modular) {
        evo.genomes[evo.genomes.length - 1] = cloneGenomePair(result.genome);
      } else if (!isModularTemplate && !evo.cfg.modular) {
        evo.genomes[evo.genomes.length - 1] = cloneGenome(result.genome);
      }
      // Restart generation with new genome in the mix
      startGeneration(evo);
    }
  } else {
    // Load into sandbox as creature 0
    const genome = cloneGenome(result.genome);
    creatures[0] = createCreatureFromGenome(WORLD_W * 0.3, WORLD_H * 0.5, genome, { hue: 200 });
  }
}

function deleteSelectedTemplate() {
  const name = templateSelect.value;
  if (!name) return;
  deleteTemplate(name);
  refreshTemplateList();
}

// --- Main Loop ---

function update() {
  if (mode === 'sandbox') updateSandbox();
  else updateArena();
}

function render() {
  if (mode === 'sandbox') renderSandbox();
  else renderArena();
}

function loop() {
  if (!paused) update();
  render();
  requestAnimationFrame(loop);
}

init();
