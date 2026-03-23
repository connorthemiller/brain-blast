// Brain Blast — generation narrative textbox
// Rule-based narration by default, optional LLM narration via local Ollama

// --- Template phrases ---

const FIRST_GEN = [
  'first generation enters the arena. everything to learn, nothing to lose.',
  'generation 1 — fresh genomes, blank slates, total chaos.',
  'the arena opens. twenty creatures stumble into the unknown.',
];

const BREAKTHROUGH = [
  'a breakthrough — fitness surged {pct}%. something clicked.',
  'major leap: {pct}% fitness jump. evolution found a trick.',
  'fitness exploded by {pct}%. a new strategy emerges.',
  '{pct}% fitness surge. the population is onto something.',
];

const FOOD_SURGE = [
  'food intake spiked — champion ate {val} snacks, up {delta} from last gen.',
  'foraging improved sharply: {val} food collected (+{delta}).',
  'creatures are eating better. champion found {val} snacks this round.',
];

const HAZARD_DROP = [
  'hazard avoidance improving — champion only hit {val} dangers (down {delta}).',
  'getting smarter about danger. hazard hits dropped by {delta}.',
  'survival instincts sharpening: {val} hazard contacts, {delta} fewer than before.',
];

const EXPLORE_JUMP = [
  'exploration surged — champion covered {val} cells, up {delta}.',
  'restless generation. territory expanded to {val} cells (+{delta}).',
  'wanderlust: {val} cells explored, {delta} more than last time.',
];

const MOVEMENT_SHIFT = [
  'movement patterns shifted — champion traveled {val} distance (delta: {delta}).',
  'locomotion changed: {val} total distance, {dir} {absDelta} from before.',
  'the champion {verb} — {val} distance covered this generation.',
];

const PLATEAU = [
  'steady state. not much changed from last generation.',
  'plateau — the population holds its ground. small refinements.',
  'incremental. the numbers barely moved.',
  'evolution is simmering. no big shifts this round.',
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function fill(template, vars) {
  let s = template;
  for (const [k, v] of Object.entries(vars)) {
    s = s.replaceAll(`{${k}}`, v);
  }
  return s;
}

// --- Rule-based narration ---

function buildRuleNarrative(history) {
  const gen = history.length;

  if (gen <= 1) {
    return `gen 1: ${pick(FIRST_GEN)}`;
  }

  const curr = history[gen - 1];
  const prev = history[gen - 2];

  const dFood = curr.champion.food - prev.champion.food;
  const dHazards = curr.champion.hazards - prev.champion.hazards;
  const dExplored = curr.champion.explored - prev.champion.explored;
  const dDistance = curr.champion.distance - prev.champion.distance;
  const fitnessPct = prev.best !== 0
    ? ((curr.best - prev.best) / Math.abs(prev.best)) * 100
    : (curr.best > 0 ? 100 : 0);

  // Score each category by significance
  const categories = [];

  if (fitnessPct > 30) {
    categories.push({
      key: 'breakthrough',
      score: fitnessPct,
      text: fill(pick(BREAKTHROUGH), { pct: fitnessPct.toFixed(0) }),
    });
  }

  if (Math.abs(dFood) >= 1) {
    categories.push({
      key: 'food',
      score: Math.abs(dFood) * 10,
      text: fill(pick(FOOD_SURGE), { val: curr.champion.food, delta: Math.abs(dFood) }),
    });
  }

  if (dHazards < -1) {
    categories.push({
      key: 'hazard',
      score: Math.abs(dHazards) * 10,
      text: fill(pick(HAZARD_DROP), { val: curr.champion.hazards, delta: Math.abs(dHazards) }),
    });
  }

  if (Math.abs(dExplored) >= 5) {
    categories.push({
      key: 'explore',
      score: Math.abs(dExplored),
      text: fill(pick(EXPLORE_JUMP), { val: curr.champion.explored, delta: Math.abs(dExplored) }),
    });
  }

  if (Math.abs(dDistance) >= 10) {
    const dir = dDistance > 0 ? 'up' : 'down';
    const verb = dDistance > 0 ? 'roamed further' : 'stayed closer to home';
    categories.push({
      key: 'movement',
      score: Math.abs(dDistance),
      text: fill(pick(MOVEMENT_SHIFT), {
        val: curr.champion.distance.toFixed(0),
        delta: dDistance.toFixed(0),
        dir,
        absDelta: Math.abs(dDistance).toFixed(0),
        verb,
      }),
    });
  }

  // Sort by significance
  categories.sort((a, b) => b.score - a.score);

  let narrative;
  if (categories.length === 0) {
    narrative = pick(PLATEAU);
  } else if (categories.length >= 2 && categories[1].score > categories[0].score * 0.5) {
    narrative = `${categories[0].text} — ${categories[1].text}`;
  } else {
    narrative = categories[0].text;
  }

  return `gen ${gen}: ${narrative}`;
}

// --- LLM narration ---

async function probeOllama(narrator) {
  try {
    const res = await fetch('http://localhost:11434/api/tags', {
      signal: AbortSignal.timeout(2000),
    });
    if (res.ok) {
      narrator.llmAvailable = true;
      return true;
    }
  } catch {
    // timeout or network error
  }
  narrator.llmAvailable = false;
  return false;
}

async function requestLLMNarrative(narrator, history) {
  const gen = history.length;
  if (narrator.pendingGen !== -1) return; // already in-flight
  narrator.pendingGen = gen;

  const curr = history[gen - 1];
  const prev = gen >= 2 ? history[gen - 2] : null;

  let statsBlock = `Generation ${gen} champion: ${curr.champion.food} food, ${curr.champion.hazards} hazard hits, ${curr.champion.explored} cells explored, ${curr.champion.distance.toFixed(0)} distance. Fitness: ${curr.best.toFixed(1)} (avg: ${curr.avg.toFixed(1)}).`;

  if (prev) {
    statsBlock += ` Previous gen champion: ${prev.champion.food} food, ${prev.champion.hazards} hazard hits, ${prev.champion.explored} cells explored, ${prev.champion.distance.toFixed(0)} distance. Fitness: ${prev.best.toFixed(1)}.`;
  }

  const prompt = `You are a nature documentary narrator observing digital creatures evolving in a grid world. Write 1-2 sentences about this generation. Be specific about the numbers. No emoji. Dry wit welcome.\n\n${statsBlock}`;

  try {
    const res = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: narrator.model,
        prompt,
        stream: false,
        options: { temperature: 0.8, num_predict: 80 },
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) throw new Error(`ollama ${res.status}`);

    const data = await res.json();
    const text = (data.response || '').trim();

    // Stale guard: only display if we're still on the same generation
    if (narrator.currentGen === gen && text && narrator.element) {
      narrator.element.textContent = `gen ${gen}: ${text}`;
      narrator.element.classList.add('llm-narration');
    }
  } catch {
    // timeout or error — rule-based text already displayed, just log
    console.log('narrator: llm request failed, keeping rule-based text');
  } finally {
    narrator.pendingGen = -1;
  }
}

// --- Public API ---

export function createNarrator() {
  return {
    llmEnabled: false,
    llmAvailable: false,
    model: 'gemma3:4b',
    currentGen: 0,
    pendingGen: -1,
    element: null,
  };
}

export function attachToDOM(narrator, element) {
  narrator.element = element;
}

export function generateNarrative(narrator, evo) {
  if (!evo || !evo.history || evo.history.length === 0) return;

  const gen = evo.history.length;
  if (gen === narrator.currentGen) return; // already narrated this gen
  narrator.currentGen = gen;

  // Always produce rule-based text immediately
  const ruleText = buildRuleNarrative(evo.history);
  if (narrator.element) {
    narrator.element.textContent = ruleText;
    narrator.element.classList.remove('llm-narration');
  }

  // Fire LLM request if enabled
  if (narrator.llmEnabled && narrator.llmAvailable) {
    requestLLMNarrative(narrator, evo.history);
  }
}

export async function toggleLLM(narrator) {
  narrator.llmEnabled = !narrator.llmEnabled;

  if (narrator.llmEnabled && !narrator.llmAvailable) {
    const ok = await probeOllama(narrator);
    if (!ok) {
      console.log('narrator: ollama not available, disabling llm mode');
      narrator.llmEnabled = false;
      return false;
    }
  }

  return narrator.llmEnabled;
}

export function resetNarrator(narrator) {
  narrator.currentGen = 0;
  narrator.pendingGen = -1;
  if (narrator.element) {
    narrator.element.textContent = 'waiting for first generation...';
    narrator.element.classList.remove('llm-narration');
  }
}
