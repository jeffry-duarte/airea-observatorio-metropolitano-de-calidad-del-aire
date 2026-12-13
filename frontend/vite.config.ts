/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

const configuredOrigins = [
  ...(process.env.AIREA_PUBLIC_ORIGINS?.split(',') ?? []),
  ...(process.env.AIREA_PUBLIC_ORIGIN ? [process.env.AIREA_PUBLIC_ORIGIN] : [])
]
  .map((origin) => origin.trim())
  .filter(Boolean);
const forwardedHosts = configuredOrigins.map((origin) => {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw new Error(`Origen inválido en AIREA_PUBLIC_ORIGINS: ${origin}`);
  }
  if (
    !['http:', 'https:'].includes(url.protocol)
    || !url.hostname
    || url.username
    || url.password
    || url.pathname !== '/'
    || url.search
    || url.hash
  ) {
    throw new Error(
      `AIREA_PUBLIC_ORIGINS debe contener orígenes, sin rutas ni credenciales: ${origin}`
    );
  }
  return url.hostname;
});
const apiPort = Number(process.env.AIREA_API_PORT || '8000');
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
  throw new Error('AIREA_API_PORT debe ser un puerto entre 1 y 65535.');
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    base: './',
    resolve: {
      alias: {
        '@': import.meta.dirname,
      },
    },
    server: {
      host: '127.0.0.1',
      allowedHosts: [
        'localhost',
        '127.0.0.1',
        '::1',
        ...new Set(forwardedHosts)
      ],
      proxy: {
        '/api': `http://127.0.0.1:${apiPort}`
      },
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '127.0.0.1',
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      }
    }
  };
});
