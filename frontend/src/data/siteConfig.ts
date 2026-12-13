/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Station } from './airQualityData';
import { apiFetch } from '../api';

export interface StationOverride {
  stationId: string;
  name: string;
  zone: string;
  active: boolean;
  updatedAt?: string | null;
}

export interface SiteNotice {
  id: string;
  title: string;
  body: string;
  severity: 'info' | 'warning' | 'critical';
  published: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AirQualityThresholds {
  moderate: number;
  sensitive: number;
  high: number;
}

export interface SiteConfig {
  stationOverrides: StationOverride[];
  thresholds: AirQualityThresholds;
  notices: SiteNotice[];
}

export interface AdminDashboardData extends SiteConfig {
  users: Array<{
    id: string;
    name: string;
    email: string;
    locality: string;
    favoriteStationId: string;
    healthProfile: 'general' | 'cyclist' | 'respiratory' | 'elderly';
    notificationsEnabled: boolean;
    role: 'citizen' | 'admin' | 'superadmin';
    avatarColor: string;
    createdAt: string | null;
  }>;
  invites: Array<{ email: string; expiresAt: number }>;
}

export const DEFAULT_SITE_THRESHOLDS: AirQualityThresholds = {
  moderate: 50,
  sensitive: 100,
  high: 150
};

export const EMPTY_SITE_CONFIG: SiteConfig = {
  stationOverrides: [],
  thresholds: DEFAULT_SITE_THRESHOLDS,
  notices: []
};

export function applyStationOverrides(
  stations: readonly Station[],
  overrides: readonly StationOverride[]
): Station[] {
  const overridesById = new Map(overrides.map((override) => [override.stationId, override]));
  return stations.flatMap((station) => {
    const override = overridesById.get(station.id);
    if (override?.active === false) return [];
    return [{
      ...station,
      ...(override ? { name: override.name, zone: override.zone } : {})
    }];
  });
}

export async function fetchSiteConfig(): Promise<SiteConfig> {
  const response = await apiFetch('/api/site/config', {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) {
    throw new Error(`No se pudo cargar la configuración del sitio (${response.status}).`);
  }
  const payload = await response.json() as Partial<SiteConfig>;
  return {
    stationOverrides: Array.isArray(payload.stationOverrides) ? payload.stationOverrides : [],
    thresholds: payload.thresholds ?? DEFAULT_SITE_THRESHOLDS,
    notices: Array.isArray(payload.notices) ? payload.notices : []
  };
}

export async function requestAdminJson<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await apiFetch(path, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers
    }
  });
  const body = await response.json().catch(() => ({})) as {
    detail?: string;
    error?: string;
  } & T;
  if (!response.ok) {
    throw new Error(
      body.error
      || body.detail
      || `La operación administrativa falló (${response.status}).`
    );
  }
  return body;
}
