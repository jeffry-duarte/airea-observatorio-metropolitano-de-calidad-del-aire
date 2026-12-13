/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Station } from './airQualityData';
import { apiFetch } from '../api';

export interface AirQualityMeasurement {
  time: string;
  intervalSeconds: number;
  pm2_5: number | null;
  pm10: number | null;
  carbon_monoxide: number | null;
  nitrogen_dioxide: number | null;
  sulphur_dioxide: number | null;
  ozone: number | null;
  us_aqi: number | null;
}

export interface HourlyAirQualityForecast {
  time: string;
  pm2_5: number | null;
  us_aqi: number | null;
}

export type LiveAirReadings = Record<string, AirQualityMeasurement>;
export type AirDataStatus = 'loading' | 'ready' | 'refreshing' | 'error';

interface OpenMeteoCurrent extends Partial<Omit<AirQualityMeasurement, 'intervalSeconds'>> {
  interval?: number;
}

interface OpenMeteoLocation {
  current?: OpenMeteoCurrent;
  current_units?: Record<string, string>;
}

export const AIR_POLL_INTERVAL_MS = Number(import.meta.env.VITE_AIR_POLL_INTERVAL_MS ?? 5 * 60 * 1000);
const CURRENT_FIELDS = [
  'pm2_5',
  'pm10',
  'carbon_monoxide',
  'nitrogen_dioxide',
  'sulphur_dioxide',
  'ozone',
  'us_aqi'
].join(',');
const OPEN_METEO_AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const numericValue = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

async function fetchAirQualityResponse(
  apiPath: string,
  openMeteoParams: URLSearchParams,
  options: { signal?: AbortSignal }
): Promise<Response> {
  let directError: Error;

  // Prefer browser egress to avoid Open-Meteo limits on Render's shared IP.
  try {
    const directResponse = await fetch(`${OPEN_METEO_AIR_QUALITY_URL}?${openMeteoParams}`, {
      headers: { Accept: 'application/json' },
      signal: options.signal
    });
    if (directResponse.ok) return directResponse;
    directError = new Error(`Open-Meteo respondió ${directResponse.status}.`);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    directError = error instanceof Error ? error : new Error('No se pudo consultar Open-Meteo.');
  }

  try {
    const apiResponse = await apiFetch(apiPath, {
      headers: { Accept: 'application/json' },
      signal: options.signal
    });
    if (apiResponse.ok) return apiResponse;
    throw new Error(`El proxy de calidad del aire respondió ${apiResponse.status}.`);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    const proxyError = error instanceof Error ? error.message : 'Error desconocido.';
    throw new Error(
      `No se pudo consultar la calidad del aire. Open-Meteo: ${directError.message} Proxy: ${proxyError}`
    );
  }
}

export async function fetchCurrentAirReadings(
  stations: readonly Pick<Station, 'id' | 'lat' | 'lon'>[],
  options: { signal?: AbortSignal } = {}
): Promise<LiveAirReadings> {
  const params = new URLSearchParams({
    latitude: stations.map((station) => station.lat).join(','),
    longitude: stations.map((station) => station.lon).join(','),
    current: CURRENT_FIELDS,
    timezone: 'America/Bogota'
  });

  const response = await fetchAirQualityResponse(
    `/api/air-quality?${params.toString()}`,
    params,
    options
  );

  const payload = await response.json() as OpenMeteoLocation | OpenMeteoLocation[] | Record<string, unknown>;

  const normalized = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && 'results' in payload && Array.isArray((payload as Record<string, unknown>).results)
      ? ((payload as Record<string, unknown>).results as unknown[])
      : [payload];

  if (normalized.length !== stations.length) {
    throw new Error('La fuente no devolvió datos para todas las ubicaciones solicitadas.');
  }

  return Object.fromEntries(stations.map((station, index) => {
    const item = normalized[index] as Record<string, unknown> | undefined;
    const current =
      (item && typeof item === 'object' && 'current' in item && item.current && typeof item.current === 'object'
        ? item.current as Record<string, unknown>
        : item && typeof item === 'object' && 'reading' in item && item.reading && typeof item.reading === 'object'
          ? item.reading as Record<string, unknown>
          : item && typeof item === 'object'
            ? item as Record<string, unknown>
            : null);

    const timeValue =
      (current && typeof current.time === 'string' ? current.time : null) ??
      (item && typeof item.updated_at === 'string' ? item.updated_at : null) ??
      (item && typeof item.updatedAt === 'string' ? item.updatedAt : null) ??
      (item && typeof item.timestamp === 'string' ? item.timestamp : null);

    if (!current || !timeValue) {
      throw new Error(`No hay lectura actual disponible para ${station.id}.`);
    }

    const lax = (key: string) => (
      (current as Record<string, unknown>)?.[key] ??
      (item as Record<string, unknown>)?.[key] ??
      (item as Record<string, unknown>)?.[`pm_${key}`] ??
      null
    );

    return [station.id, {
      time: timeValue,
      intervalSeconds: numericValue((current as Record<string, unknown>)?.interval ?? (item as Record<string, unknown>)?.interval) ?? 300,
      pm2_5: numericValue(lax('pm2_5') ?? lax('pm25') ?? lax('pm_2_5')),
      pm10: numericValue(lax('pm10') ?? lax('pm_10')),
      carbon_monoxide: numericValue(lax('carbon_monoxide') ?? lax('co')),
      nitrogen_dioxide: numericValue(lax('nitrogen_dioxide') ?? lax('no2')),
      sulphur_dioxide: numericValue(lax('sulphur_dioxide') ?? lax('so2')),
      ozone: numericValue(lax('ozone') ?? lax('o3')),
      us_aqi: numericValue(lax('us_aqi') ?? lax('aqi'))
    } satisfies AirQualityMeasurement];
  }));
}

export async function fetchHourlyAirQualityForecast(
  latitude: number,
  longitude: number,
  options: { signal?: AbortSignal } = {}
): Promise<HourlyAirQualityForecast[]> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude)
  });
  const openMeteoParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    hourly: 'pm2_5,us_aqi',
    forecast_days: '5',
    timezone: 'America/Bogota'
  });
  const response = await fetchAirQualityResponse(
    `/api/air-quality/forecast?${params.toString()}`,
    openMeteoParams,
    options
  );

  const payload = await response.json() as {
    hourly?: {
      time?: unknown;
      pm2_5?: unknown;
      us_aqi?: unknown;
    };
  };
  const times = payload.hourly?.time;
  const pm25 = payload.hourly?.pm2_5;
  const aqi = payload.hourly?.us_aqi;
  if (
    !Array.isArray(times)
    || !Array.isArray(pm25)
    || !Array.isArray(aqi)
    || times.length === 0
    || times.length !== pm25.length
    || times.length !== aqi.length
  ) {
    throw new Error('El pronóstico no devolvió una serie horaria válida.');
  }

  return times.flatMap((time, index) => {
    if (typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)) return [];
    return [{
      time,
      pm2_5: numericValue(pm25[index]),
      us_aqi: numericValue(aqi[index])
    }];
  });
}

export function getUsAqiCategory(value: number): string {
  if (value <= 50) return 'Buena';
  if (value <= 100) return 'Moderada';
  if (value <= 150) return 'Dañina para grupos sensibles';
  if (value <= 200) return 'Dañina';
  if (value <= 300) return 'Muy dañina';
  return 'Peligrosa';
}

export function getUsAqiColor(value: number): string {
  if (value <= 50) return '#16a34a';
  if (value <= 100) return '#ca8a04';
  if (value <= 150) return '#ea580c';
  if (value <= 200) return '#dc2626';
  if (value <= 300) return '#7e22ce';
  return '#7f1d1d';
}
