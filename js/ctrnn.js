// CTRNN — Continuous-Time Recurrent Neural Network
// Core math: τ_i * (dy_i/dt) = -y_i + Σ_j(w_ij * σ(y_j + θ_j)) + I_i

export function sigmoid(x) {
  return 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, x))));
}

export function createNeuron(opts = {}) {
  return {
    y: opts.y ?? (Math.random() * 2 - 1) * 0.1,
    tau: opts.tau ?? 1.0,
    bias: opts.bias ?? 0,
    label: opts.label ?? '',
    type: opts.type ?? 'internal', // 'sensory', 'motor', 'drive', 'modulator', 'internal'
  };
}

export function createCTRNN(size, opts = {}) {
  const neurons = [];
  for (let i = 0; i < size; i++) {
    neurons.push(createNeuron());
  }

  // Weight matrix (i receives from j)
  const weights = [];
  for (let i = 0; i < size; i++) {
    weights[i] = new Float64Array(size);
  }

  return {
    neurons,
    weights,
    size,
    inputs: new Float64Array(size), // external inputs cleared each step
  };
}

export function stepCTRNN(net, dt) {
  const { neurons, weights, inputs, size } = net;
  const activations = new Float64Array(size);

  // Compute activations (output of each neuron)
  for (let j = 0; j < size; j++) {
    activations[j] = sigmoid(neurons[j].y + neurons[j].bias);
  }

  // Euler integration
  for (let i = 0; i < size; i++) {
    let sum = 0;
    for (let j = 0; j < size; j++) {
      sum += weights[i][j] * activations[j];
    }
    const dydt = (-neurons[i].y + sum + inputs[i]) / neurons[i].tau;
    neurons[i].y += dydt * dt;
  }

  // Clear external inputs after step
  inputs.fill(0);

  return activations;
}

export function getActivations(net) {
  return net.neurons.map(n => sigmoid(n.y + n.bias));
}

export function setInput(net, index, value) {
  net.inputs[index] = value;
}

// Serialize for save/load
export function serializeCTRNN(net) {
  return {
    size: net.size,
    neurons: net.neurons.map(n => ({ ...n })),
    weights: net.weights.map(row => Array.from(row)),
  };
}

export function deserializeCTRNN(data) {
  const net = createCTRNN(data.size);
  for (let i = 0; i < data.size; i++) {
    Object.assign(net.neurons[i], data.neurons[i]);
    net.weights[i] = new Float64Array(data.weights[i]);
  }
  return net;
}
