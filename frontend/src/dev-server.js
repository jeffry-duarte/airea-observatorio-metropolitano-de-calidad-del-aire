/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const frontendRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const projectRoot = path.dirname(frontendRoot);
const viteCliPath = path.join(frontendRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const devHost = process.env.AIREA_DEV_HOST || '127.0.0.1';
const devPort = Number(process.env.AIREA_DEV_PORT || '3000');
const apiPort = Number(process.env.AIREA_API_PORT || '8000');
for (const [name, port] of [['AIREA_DEV_PORT', devPort], ['AIREA_API_PORT', apiPort]]) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} debe ser un puerto entre 1 y 65535.`);
  }
}
if (!['127.0.0.1', 'localhost', '0.0.0.0'].includes(devHost)) {
  throw new Error('AIREA_DEV_HOST solo admite 127.0.0.1, localhost o 0.0.0.0.');
}
const lanAddresses = devHost === '0.0.0.0'
  ? Object.values(networkInterfaces())
      .flatMap((addresses) => addresses ?? [])
      .filter((address) =>
        !address.internal
        && (address.family === 'IPv4' || address.family === 4)
        && !address.address.startsWith('169.254.')
      )
      .map((address) => address.address)
  : [];
const configuredOrigins = [
  ...(process.env.AIREA_PUBLIC_ORIGINS?.split(',') ?? []),
  ...(process.env.AIREA_PUBLIC_ORIGIN ? [process.env.AIREA_PUBLIC_ORIGIN] : [])
]
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = [
  `http://127.0.0.1:${devPort}`,
  `http://localhost:${devPort}`,
  `http://127.0.0.1:${apiPort}`,
  `http://localhost:${apiPort}`,
  ...lanAddresses.map((address) => `http://${address}:${devPort}`),
  ...configuredOrigins
].filter((origin, index, origins) => origins.indexOf(origin) === index);
const api = spawn(process.execPath, [
  path.join(projectRoot, 'backend', 'run-python.js'),
  path.join(projectRoot, 'backend', 'run.py')
], {
  cwd: projectRoot,
  env: {
    ...process.env,
    NODE_ENV: 'development',
    AIREA_DEV_SERVER: 'true',
    PORT: String(apiPort),
    AIREA_PUBLIC_ORIGINS: allowedOrigins.join(',')
  },
  stdio: 'inherit'
});

const vite = spawn(process.execPath, [
  viteCliPath,
  '--host',
  devHost,
  '--port',
  String(devPort),
  '--strictPort'
], {
  cwd: frontendRoot,
  env: process.env,
  stdio: 'inherit'
});

if (lanAddresses.length) {
  console.log(`AIREA disponible en la red local (puerto ${devPort}):`);
  for (const address of lanAddresses) {
    console.log(`  http://${address}:${devPort}/`);
  }
} else {
  console.log(`AIREA solo escucha en este equipo: http://${devHost}:${devPort}/`);
  console.log('Para permitir acceso desde la red local, configura AIREA_DEV_HOST=0.0.0.0.');
}

const children = [api, vite];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill();
  }
  process.exitCode = code;
}

api.on('error', (error) => {
  console.error('Could not start the FastAPI/Uvicorn server:', error);
  stop(1);
});
vite.on('error', (error) => {
  console.error('Could not start Vite:', error);
  stop(1);
});
vite.on('exit', (code) => {
  if (!stopping && code !== null && code !== 0) {
    console.error(
      `No se pudo iniciar AIREA en el puerto ${devPort}. ` +
      `Puede estar ocupado; detén la instancia anterior con Ctrl+C o cambia AIREA_DEV_PORT.`
    );
    stop(code);
  }
});
for (const child of children) {
  child.on('exit', (code) => {
    if (!stopping && code !== null && code !== 0) stop(code);
  });
  child.on('exit', () => {
    if (!stopping) stop(0);
  });
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
