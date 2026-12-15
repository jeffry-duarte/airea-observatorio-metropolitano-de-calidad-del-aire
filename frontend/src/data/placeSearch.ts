/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MapPlace } from './mapPlace';

let lastPlaceSearchAt = 0;

const MAP_INTENT = /\b(?:ub[ií]ca(?:r|me)?|b[uú]sca(?:r|me)?|encuentra|encontrar|localiza(?:r|me)?|ll[eé]vame|d[oó]nde\s+(?:queda|est[aá]|se encuentra)|mu[eé]strame\s+en\s+el\s+mapa|ver\s+en\s+el\s+mapa|c[oó]mo\s+(?:llego|llegar)\s+a|find|locate|show\s+me|search\s+for|look\s+up|where\s+is|how\s+do\s+i\s+get\s+to)(?=$|[\s,?.!])/i;
const SHOW_ON_MAP_INTENT = /\b(?:mu[eé]strame|muestra|mostrarme|ver|ub[ií]ca|b[uú]sca|show\s+me|find|locate|search\s+for|look\s+up)\s+(.+?)\s+(?:en\s+(?:el\s+)?mapa|on\s+the\s+map)\b/i;
const PLACE_FILLER = /^(?:(?:oye|por favor|me puedes ayudar a|puedes ayudarme a|ay[uú]dame a|necesito que me|quiero que me|quiero|quisiera|podr[ií]as|please|can you help me find|can you|find|locate|show me|search for|look up|take me to)\s+)+/i;
const AIR_QUALITY_INTENT = /\b(?:c[oó]mo\s+(?:est[aá]|se\s+siente)\s+(?:el\s+)?aire|calidad\s+del\s+aire|\b(?:aqi|ica)\b)/i;
const PLACE_CONNECTOR = /\b(?:en|de|para|cerca de)\s+(.+?)(?=[?¿!.,;:]|$)/i;

export function normalizeMapPlaceQuery(query: string): string {
  return query
    .replace(/\bzipaquiera\b/gi, 'Zipaquirá')
    .trim();
}

export function getMapPlaceQuery(message: string): string | null {
  const intentMatch = MAP_INTENT.exec(message);
  const mapMatch = SHOW_ON_MAP_INTENT.exec(message);
  if ((!intentMatch || intentMatch.index === undefined) && !mapMatch) {
    const bareQuery = message
      .replace(/^[\s,.:;¿¡"'`-]+/, '')
      .replace(/[\s?¿!¡.,;:]+$/g, '')
      .trim();
    const looksLikePlace = (
      bareQuery.length >= 2
      && bareQuery.length <= 100
      && !/[?¿]/.test(message)
      && !/\b(?:hola|gracias|cómo|como|qué|que|por qué|porque|explica|ayuda|aire|estación|estaciones|pronóstico|salud|accesibilidad|recomendaciones|hello|thanks|how|what|why|explain|help|air|station|forecast|health|accessibility|recommendations)\b/i.test(bareQuery)
    );
    return looksLikePlace ? normalizeMapPlaceQuery(bareQuery) : null;
  }

  let query = mapMatch && (!intentMatch || mapMatch.index < intentMatch.index)
    ? mapMatch[1]
    : message.slice(intentMatch!.index + intentMatch![0].length);
  query = query
    .replace(/^[\s,.:;¿¡"'`-]+/, '')
    .replace(/[\s?¿!¡.,;:]+$/g, '')
    .replace(/\s+(?:(?:en|dentro del)\s+(?:el\s+)?mapa|on\s+the\s+map)$/i, '')
    .replace(PLACE_FILLER, '')
    .trim();

  if (/^(?:sitio|lugar|ubicaci[oó]n|direcci[oó]n|mapa|algo|a place|a location|somewhere|a map location)\b/i.test(query)) {
    return null;
  }
  if (query.length < 2) return null;
  return normalizeMapPlaceQuery(query);
}

export function isMapPlaceRequest(message: string): boolean {
  return MAP_INTENT.test(message) || SHOW_ON_MAP_INTENT.test(message);
}

export function getAirQualityPlaceQuery(message: string): string | null {
  if (!AIR_QUALITY_INTENT.test(message)) return null;
  const placeMatch = PLACE_CONNECTOR.exec(message);
  if (!placeMatch) return null;

  const query = placeMatch[1]
    .replace(/^(?:(?:la|el)\s+)?(?:ciudad|municipio|localidad|zona|sector)\s+(?:de\s+)?/i, '')
    .replace(/\s+(?:ahora|hoy|actualmente|en este momento|esta tarde|esta noche)$/i, '')
    .trim();
  if (query.length < 2 || /^(?:all[ií]|aqu[ií]|mi ubicación|mi zona)$/i.test(query)) {
    return null;
  }
  return normalizeMapPlaceQuery(query);
}

function getPlaceIdentity(place: MapPlace): string {
  const displayName = place.type === 'administrative'
    ? place.displayName.replace(/,\s*\d{2,6}(?=,|$)/g, '')
    : place.displayName;
  const normalizedName = displayName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${place.type}:${normalizedName}`;
}

export async function searchPlaces(
  query: string,
  options: { signal?: AbortSignal; language?: 'es' | 'en' } = {}
): Promise<MapPlace[]> {
  const isEnglish = options.language === 'en';
  if (Date.now() - lastPlaceSearchAt < 1000) {
    throw new Error(isEnglish
      ? 'Please wait a moment before searching for another place.'
      : 'Espera un momento antes de volver a buscar un lugar.');
  }
  lastPlaceSearchAt = Date.now();

  const params = new URLSearchParams({
    q: normalizeMapPlaceQuery(query),
    format: 'jsonv2',
    limit: '5',
    countrycodes: 'co',
    'accept-language': options.language ?? 'es',
    bounded: '1',
    viewbox: '-74.95,5.90,-73.05,3.73'
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal: options.signal
  });
  if (!response.ok) {
    throw new Error(isEnglish
      ? 'The place search service is unavailable. Please try again later.'
      : 'El servicio de búsqueda de lugares no está disponible. Inténtalo más tarde.');
  }

  const results = await response.json() as Array<{
    lat: string;
    lon: string;
    display_name: string;
    type?: string;
  }>;
  if (!Array.isArray(results)) {
    throw new Error(isEnglish
      ? 'The place search service returned an invalid response.'
      : 'El servicio de búsqueda devolvió una respuesta no válida.');
  }
  const places = results.flatMap((result) => {
    const latitude = Number(result.lat);
    const longitude = Number(result.lon);
    if (
      !Number.isFinite(latitude)
      || !Number.isFinite(longitude)
      || typeof result.display_name !== 'string'
      || latitude < -90
      || latitude > 90
      || longitude < -180
      || longitude > 180
      || latitude < 3.73
      || latitude > 5.90
      || longitude < -74.95
      || longitude > -73.05
    ) return [];
    return [{
      latitude,
      longitude,
      displayName: result.display_name,
      type: result.type ?? 'lugar'
    }];
  });
  const uniquePlaces = new Map<string, MapPlace>();
  for (const place of places) {
    const identity = getPlaceIdentity(place);
    if (!uniquePlaces.has(identity)) uniquePlaces.set(identity, place);
  }
  return [...uniquePlaces.values()].sort((left, right) => {
    const normalizedQuery = normalizeMapPlaceQuery(query).toLocaleLowerCase();
    const leftName = left.displayName.toLocaleLowerCase();
    const rightName = right.displayName.toLocaleLowerCase();
    const leftExact = leftName.includes(normalizedQuery) ? 0 : 1;
    const rightExact = rightName.includes(normalizedQuery) ? 0 : 1;
    if (leftExact !== rightExact) return leftExact - rightExact;
    const leftRegional = /cundinamarca|bogot[aá]/i.test(left.displayName) ? 0 : 1;
    const rightRegional = /cundinamarca|bogot[aá]/i.test(right.displayName) ? 0 : 1;
    return leftRegional - rightRegional;
  });
}
