#!/usr/bin/env node

const axios = require('axios');
require('dotenv').config();

const MANAGER_URL = process.env.MANAGER_URL;
const PORT_MANAGER = process.env.PORT_MANAGER || '3001';

// Compute BASE_URL: explicit BASE_URL env overrides, otherwise construct from MANAGER_URL and PORT_MANAGER
const BASE_URL = (() => {
  if (process.env.BASE_URL) return process.env.BASE_URL;
  try {
    if (MANAGER_URL) {
      const u = new URL(MANAGER_URL);
      return `${u.protocol}//${u.hostname}:${PORT_MANAGER}/api/v1`;
    }
  } catch (e) {
    // ignore and fall back
  }
  return `http://localhost:${PORT_MANAGER}/api/v1`;
})();

const ADMIN_EMAIL = process.env.DEFAULT_ADMIN_EMAIL || process.env.ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.DEFAULT_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || 'changeme';

const client = axios.create({ baseURL: BASE_URL, headers: { 'Content-Type': 'application/json' } });

async function makeRequest(path, method = 'get', data = null, token = null) {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await client.request({ url: path, method, data, headers });
    return res.data;
  } catch (err) {
    if (err.response) {
      console.error(`Error ${err.response.status} on ${path}:`, JSON.stringify(err.response.data));
    } else {
      console.error(`Request failed (${path}):`, err.message);
    }
    return null;
  }
}

async function seed() {
  console.log('--- LEIA Seed Script (Node) ---');

  // 1. Login
  console.log(`Logging in as ${ADMIN_EMAIL}...`);
  const loginRes = await makeRequest('/users/login', 'post', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  if (!loginRes || !loginRes.token) {
    console.error('Login failed. Check if server is running and credentials are correct.');
    return;
  }
  const token = loginRes.token;
  console.log('Login successful.');

  // 2. Create Persona
  console.log('Creating sample Persona...');
  const personaData = {
    apiVersion: 'v1',
    metadata: { name: 'product-owner-sample' },
    spec: {
      fullName: 'Patrícia Owner',
      firstName: 'Patrícia',
      description: 'Uma Product Owner experiente e pragmática.',
      personality: 'Focada em valor de negócio, comunicativa e exigente com prazos.',
      subjectPronoum: 'ela',
      objectPronoum: 'ela',
      possesivePronoum: 'dela',
      possesiveAdjective: 'sua',
    },
  };
  const persona = await makeRequest('/personas', 'post', personaData, token);
  if (persona) console.log(`Persona created: ${persona.metadata?.name || '<unknown>'}`);

  // 3. Create Behaviour
  console.log('Creating sample Behaviour...');
  const behaviourData = {
    apiVersion: 'v1',
    metadata: { name: 'cooperative-proactive' },
    spec: {
      description: 'Comportamento cooperativo e proativo, sempre buscando soluções.',
      role: 'Consultora técnica que auxilia o usuário a refinar ideias.',
    },
  };
  const behaviour = await makeRequest('/behaviours', 'post', behaviourData, token);
  if (behaviour) console.log(`Behaviour created: ${behaviour.metadata?.name || '<unknown>'}`);

  // 4. Create Problem
  console.log('Creating sample Problem...');
  const problemData = {
    apiVersion: 'v1',
    metadata: { name: 'e-commerce-checkout-optimization' },
    spec: {
      description: 'O checkout do nosso e-commerce está com uma taxa de abandono de 70%. Precisamos reduzir isso.',
      personaBackground: 'Você é a PO responsável pelo checkout e quer entender por que os usuários estão saindo.',
      details: 'Os usuários reclamam que o formulário é muito longo e o frete só aparece no final.',
      solution: 'Implementar checkout em uma página, login social e cálculo de frete antecipado.',
      solutionFormat: 'text',
    },
  };
  const problem = await makeRequest('/problems', 'post', problemData, token);
  if (problem) console.log(`Problem created: ${problem.metadata?.name || '<unknown>'}`);

  // 5. Create LEIA
  if (persona && behaviour && problem) {
    console.log('Creating LEIA configuration...');
    const leiaData = {
      apiVersion: 'v1',
      metadata: { name: 'leia-po-checkout' },
      spec: {
        persona: { name: persona.metadata.name, version: '1.0.0' },
        problem: { name: problem.metadata.name, version: '1.0.0' },
        behaviour: { name: behaviour.metadata.name, version: '1.0.0' },
      },
    };
    const leia = await makeRequest('/leias', 'post', leiaData, token);
    if (leia) console.log(`LEIA created: ${leia.metadata?.name || '<unknown>'}`);
  }

  console.log('\nSeed process finished.');
}

seed().catch((err) => {
  console.error('Seed script failed:', err);
  process.exit(1);
});
