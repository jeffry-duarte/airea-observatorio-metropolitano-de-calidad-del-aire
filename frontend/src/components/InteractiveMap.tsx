/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Station } from '../data/airQualityData';
import { DELIMITED_ZONES, GeographicZone, getZoneIcaAtHour, getZoneSeverityColor, isPointInsideZone } from '../data/zonesData';
import {
  fetchHourlyAirQualityForecast,
  getUsAqiColor,
  getUsAqiCategory
} from '../data/liveAirQuality';
import type { AirQualityMeasurement, LiveAirReadings } from '../data/liveAirQuality';
import type { HourlyAirQualityForecast } from '../data/liveAirQuality';
import { estimateLocationAirQuality } from '../data/locationAirQualityEstimate';
import type { LocationAirQualityEstimate } from '../data/locationAirQualityEstimate';
import { getCitizenAirLevel, getCitizenAirLevelColor } from '../data/citizenAirQuality';
import type { UserLocation } from '../data/userLocation';
import { getModelHour } from '../data/mapPlace';
import type { AssistantMapSelection, MapPlace } from '../data/mapPlace';
import { searchPlaces } from '../data/placeSearch';
import { useLanguage } from '../i18n';
import {
  Play,
  Pause,
  RotateCcw,
  Clock,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Layers,
  Info,
  Activity,
  HeartPulse,
  Wind,
  CheckCircle,
  AlertTriangle,
  Compass,
  LocateFixed,
  LoaderCircle,
  Search
} from 'lucide-react';

interface InteractiveMapProps {
  onSelectStation: (stationId: string) => void;
  colorBlindGlyphs: boolean;
  liveReadings: LiveAirReadings;
  citizenMode?: boolean;
  stations: readonly Station[];
  userLocation?: UserLocation | null;
  userLocationReading?: AirQualityMeasurement | null;
  canUseUserLocation: boolean;
  isRequestingUserLocation: boolean;
  userLocationError: string | null;
  onRequestUserLocation: () => void;
  assistantMapSelection?: AssistantMapSelection | null;
}

const CITY_VIEWS = [
  { id: 'bogota', name: 'Bogotá', center: [4.65, -74.11] as L.LatLngExpression, zoom: 11 },
  { id: 'cundinamarca', name: 'Cundinamarca', center: [4.8, -74.2] as L.LatLngExpression, zoom: 8 }
] as const;

const BASE_MAPS: Record<'roadmap' | 'terrain' | 'hybrid', { url: string; attribution: string }> = {
  roadmap: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  },
  terrain: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; <a href="https://www.esri.com/">Esri</a> and contributors'
  },
  hybrid: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Imagery &copy; <a href="https://www.esri.com/">Esri</a> and contributors'
  }
};

function createStationPopup(
  station: Station,
  estimate: LocationAirQualityEstimate | null,
  selectedHour: number,
  citizenMode: boolean,
  onSelectStation: (stationId: string) => void,
  t: (text: string) => string
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'airea-map-popup';
  const reading = estimate?.reading;

  const addText = (tag: 'h3' | 'p' | 'span', className: string, text: string) => {
    const element = document.createElement(tag);
    element.className = `airea-map-popup-copy ${className}`;
    element.textContent = text;
    container.append(element);
    return element;
  };

  const level = getCitizenAirLevel(reading?.us_aqi ?? null);
  addText('h3', 'airea-map-popup-title', station.name);
  addText('p', 'mt-1 text-sm', `${t('AQI simulado')} ${String(selectedHour).padStart(2, '0')}:00: ${reading?.us_aqi == null ? '—' : Math.round(reading.us_aqi)}`);

  if (citizenMode) {
    addText('p', 'mt-1 text-sm text-slate-600', station.zone.split('•')[0].trim());
    const levelBadge = addText('p', 'airea-map-popup-score mt-3 inline-flex rounded-full px-3 py-1 text-sm font-bold text-white', t(level.label));
    levelBadge.style.backgroundColor = getCitizenAirLevelColor(reading?.us_aqi ?? null);
    [
      ['PM2.5', reading?.pm2_5],
      ['PM10', reading?.pm10],
      ['NO₂', reading?.nitrogen_dioxide],
      ['CO', reading?.carbon_monoxide],
      ['SO₂', reading?.sulphur_dioxide],
      ['O₃', reading?.ozone]
    ].forEach(([name, value]) => {
      addText(
        'p',
        'mt-1 text-xs',
        `${name}: ${typeof value === 'number' ? value.toFixed(1) : '—'} µg/m³`
      );
    });
    addText('p', 'mt-3 text-sm leading-relaxed', t(level.advice));
    addText('p', 'mt-2 text-xs leading-relaxed', `${t('Ajuste orientativo de tráfico')} (${t(estimate?.trafficProfile ?? 'sin datos')}); ${t('no usa tráfico en vivo.')}`);
    return container;
  }

  addText('span', 'text-[10px] font-bold uppercase text-slate-500', station.id);
  addText('p', 'mt-1 text-xs text-slate-600', station.zone);
  [
    ['PM2.5', reading?.pm2_5],
    ['PM10', reading?.pm10],
    ['NO₂', reading?.nitrogen_dioxide],
    ['CO', reading?.carbon_monoxide],
    ['SO₂', reading?.sulphur_dioxide],
    ['O₃', reading?.ozone]
  ].forEach(([name, value]) => {
    addText(
      'p',
      'text-sm',
      `${name} ${t('estimado')}: ${typeof value === 'number' ? value.toFixed(1) : '—'} µg/m³`
    );
  });
  addText('p', 'mt-2 text-xs leading-relaxed', `${t('Ajuste horario orientativo de tráfico')} (${t(estimate?.trafficProfile ?? 'sin datos')}); ${t('no hay tráfico en vivo.')}`);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'airea-map-popup-action mt-2 w-full rounded bg-slate-900 px-2 py-1.5 text-xs font-bold uppercase text-white';
  button.textContent = t('Ver datos del lugar');
  button.addEventListener('click', () => onSelectStation(station.id));
  container.append(button);
  return container;
}

function getZoneHealthAdvice(ica: number, t: (text: string) => string): string {
  switch (getZoneSeverityColor(ica).levelNum) {
    case 1:
      return t('La estimación horaria es favorable; consulta los avisos oficiales, pues el modelo no garantiza condiciones idénticas en cada calle.');
    case 2:
      return t('La estimación horaria es aceptable. Si perteneces a un grupo sensible y notas molestias, reduce la actividad intensa y revisa los avisos locales.');
    case 3:
      return t('La estimación puede afectar a grupos sensibles. Reduce la actividad intensa al aire libre y sigue los avisos oficiales.');
    case 4:
      return t('La estimación es desfavorable. Limita la actividad intensa al aire libre y sigue las indicaciones oficiales.');
    default:
      return t('La estimación es muy desfavorable. Limita la exposición al aire libre y sigue las alertas de las autoridades.');
  }
}

function createZonePopup(zone: GeographicZone, ica: number, locationSource: string | null, t: (text: string) => string): HTMLElement {
  const severity = getZoneSeverityColor(ica);
  const container = document.createElement('div');
  container.className = 'airea-map-popup';

  const heading = document.createElement('h3');
  heading.className = 'airea-map-popup-title';
  heading.textContent = zone.name;

  const score = document.createElement('p');
  score.className = 'airea-map-popup-score';
  score.textContent = `${locationSource ? 'US AQI' : t('ICA')} ${Math.round(ica)} · ${t(severity.label)}`;
  score.style.setProperty('--zone-severity-color', severity.fillColor);

  const description = document.createElement('p');
  description.className = 'airea-map-popup-copy';
  description.textContent = t(zone.description);

  const advice = document.createElement('p');
  advice.className = 'airea-map-popup-advice';
  advice.textContent = getZoneHealthAdvice(ica, t);

  container.append(heading, score, description, advice);
  if (locationSource) {
    const source = document.createElement('p');
    source.className = 'airea-map-popup-copy mt-2 text-xs leading-relaxed';
    source.textContent = locationSource;
    container.append(source);
  }
  return container;
}

function isBogotaCundinamarcaPoint(latitude: number, longitude: number): boolean {
  return (
    latitude >= 3.73
    && latitude <= 5.90
    && longitude >= -74.95
    && longitude <= -73.05
  );
}

function getForecastReadingAtHour(
  forecast: HourlyAirQualityForecast[],
  selectedHour: number
): HourlyAirQualityForecast | null {
  if (!forecast.length) return null;
  const forecastDate = forecast[0].time.slice(0, 10);
  const exact = forecast.find((reading) =>
    reading.time === `${forecastDate}T${String(selectedHour).padStart(2, '0')}:00`
  );
  if (exact) return exact;
  return forecast.find((reading) =>
    Number(reading.time.slice(11, 13)) === selectedHour
  ) ?? null;
}

function createDynamicZone(
  latitude: number,
  longitude: number,
  name: string,
  radiusMeters = 1500
): GeographicZone {
  const pointCount = 20;
  const latitudeDegreesPerMeter = 1 / 111320;
  const longitudeDegreesPerMeter = 1 / (111320 * Math.cos(latitude * Math.PI / 180));
  const coordinates: [number, number][] = [];

  for (let index = 0; index < pointCount; index += 1) {
    const angle = (Math.PI * 2 * index) / pointCount;
    const latitudeOffset = Math.sin(angle) * radiusMeters * latitudeDegreesPerMeter;
    const longitudeOffset = Math.cos(angle) * radiusMeters * longitudeDegreesPerMeter;
    coordinates.push([latitude + latitudeOffset, longitude + longitudeOffset]);
  }
  coordinates.push(coordinates[0]);

  return {
    id: 'dynamic-location',
    name,
    type: 'municipio',
    coordinates,
    center: [latitude, longitude],
    baseIca: 50,
    trafficWeight: 0.35,
    hourlyCurve: {
      0: 50, 3: 45, 6: 55, 9: 50, 12: 50, 15: 48, 18: 52, 21: 48, 23: 50
    },
    description: 'Área de referencia aproximada alrededor de tu ubicación GPS; el nivel cambia según el modelo y la hora seleccionada.'
  };
}

function createLocationPopup(
  location: UserLocation,
  estimate: LocationAirQualityEstimate | null,
  selectedHour: number,
  t: (text: string) => string
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'airea-map-popup';
  const reading = estimate?.reading;

  const heading = document.createElement('h3');
  heading.className = 'airea-map-popup-title';
  heading.textContent = t('Tu ubicación');

  const coordinates = document.createElement('p');
  coordinates.className = 'airea-map-popup-copy mt-1 text-xs';
  coordinates.textContent = `Coordenadas: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`;

  const level = getCitizenAirLevel(reading?.us_aqi ?? null);
  const score = document.createElement('p');
  score.className = 'airea-map-popup-score mt-3 inline-flex rounded-full px-3 py-1 text-sm font-bold text-white';
  score.textContent = reading?.us_aqi == null
    ? t('Estimación no disponible')
    : `${t('AQI simulado')} ${String(selectedHour).padStart(2, '0')}:00: ${Math.round(reading.us_aqi)} · ${t(level.label)}`;
  score.style.backgroundColor = getCitizenAirLevelColor(reading?.us_aqi ?? null);

  const pollutants = document.createElement('div');
  pollutants.className = 'mt-3 grid grid-cols-2 gap-x-3 gap-y-1';
  [
    ['PM2.5', reading?.pm2_5],
    ['PM10', reading?.pm10],
    ['NO₂', reading?.nitrogen_dioxide],
    ['CO', reading?.carbon_monoxide],
    ['SO₂', reading?.sulphur_dioxide],
    ['O₃', reading?.ozone]
  ].forEach(([name, value]) => {
    const pollutant = document.createElement('p');
    pollutant.className = 'airea-map-popup-copy text-xs';
    pollutant.textContent = `${name}: ${typeof value === 'number' ? value.toFixed(1) : '—'} µg/m³`;
    pollutants.append(pollutant);
  });

  const accuracy = document.createElement('p');
  accuracy.className = 'airea-map-popup-copy mt-2 text-xs';
  accuracy.textContent = `${t('Precisión reportada por el dispositivo: aproximadamente')} ${Math.round(location.accuracyMeters)} m`;

  const source = document.createElement('p');
  source.className = 'airea-map-popup-copy mt-2 text-xs leading-relaxed';
  source.textContent = `${t('Base del modelo Open-Meteo/CAMS ajustada con un perfil horario de tráfico')} ${t(estimate?.trafficProfile ?? 'general')} (${t(estimate?.trafficLevel ?? 'sin datos')}). ${t('Es una simulación orientativa, no usa tráfico en vivo ni representa mediciones por hora. La nube es una guía visual, no una frontera de contaminación medida.')}`;

  container.append(heading, coordinates, score, pollutants, accuracy, source);
  return container;
}

function createSearchedPlaceIcon(
  placeName: string,
  reading: HourlyAirQualityForecast | null,
  t: (text: string) => string
): L.DivIcon {
  const aqi = reading?.us_aqi ?? null;
  const color = aqi === null ? '#64748b' : getUsAqiColor(aqi);
  const markerLabel = document.createElement('span');
  markerLabel.textContent = aqi === null ? '…' : `${Math.round(aqi)}`;
  markerLabel.setAttribute(
    'aria-label',
    aqi === null
      ? `${t('Estimación pendiente para')} ${placeName}`
      : `${placeName}: AQI ${Math.round(aqi)}, ${t(getUsAqiCategory(aqi))}`
  );
  markerLabel.title = aqi === null
    ? `${t('Buscando estimación para')} ${placeName}`
    : `${placeName}: AQI ${Math.round(aqi)} · ${t(getUsAqiCategory(aqi))}`;
  markerLabel.style.cssText = `display:inline-flex;width:38px;height:38px;align-items:center;justify-content:center;border-radius:50%;background:${color};color:#fff;border:3px solid #fff;box-shadow:0 2px 10px rgba(15,23,42,.65),0 0 0 2px ${color};font:700 11px/1 system-ui,sans-serif`;

  return L.divIcon({
    className: 'airea-map-marker',
    html: markerLabel,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });
}

function createSearchedPlacePopup(
  place: MapPlace,
  reading: HourlyAirQualityForecast | null,
  hour: number,
  t: (text: string) => string
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'airea-map-popup';

  const heading = document.createElement('h3');
  heading.className = 'airea-map-popup-title';
  heading.textContent = place.displayName;

  const score = document.createElement('p');
  score.className = 'airea-map-popup-score mt-2 inline-flex rounded-full px-3 py-1 text-sm font-bold text-white';
  score.textContent = reading?.us_aqi == null
    ? `${t('Sin estimación disponible para las')} ${String(hour).padStart(2, '0')}:00`
    : `${t('US AQI estimado')} (${String(hour).padStart(2, '0')}:00): ${Math.round(reading.us_aqi)} · ${t(getUsAqiCategory(reading.us_aqi))}`;
  score.style.backgroundColor = getCitizenAirLevelColor(reading?.us_aqi ?? null);

  const pm25 = document.createElement('p');
  pm25.className = 'airea-map-popup-copy mt-2 text-sm';
  pm25.textContent = `PM2.5 ${t('estimado')}: ${reading?.pm2_5?.toFixed(1) ?? '—'} µg/m³`;

  const coordinates = document.createElement('p');
  coordinates.className = 'airea-map-popup-copy mt-1 text-xs';
  coordinates.textContent = `Coordenadas del lugar: ${place.latitude.toFixed(5)}, ${place.longitude.toFixed(5)}`;

  const source = document.createElement('p');
  source.className = 'airea-map-popup-copy mt-2 text-xs leading-relaxed';
  source.textContent = t('Pronóstico horario del modelo atmosférico Open-Meteo/CAMS para esta ubicación; no es una medición directa de una estación.');

  container.append(heading, score, pm25, coordinates, source);
  return container;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  onSelectStation,
  colorBlindGlyphs,
  liveReadings,
  citizenMode = false,
  stations,
  userLocation = null,
  userLocationReading = null,
  canUseUserLocation,
  isRequestingUserLocation,
  userLocationError,
  onRequestUserLocation,
  assistantMapSelection = null
}) => {
  const { t, language } = useLanguage();
  // Time state (0 to 23 hours)
  const [selectedHour, setSelectedHour] = useState<number>(11); // 11:00 AM default
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Selected Zone or Station for lateral severity bar
  const [activeZone, setActiveZone] = useState<GeographicZone | null>(DELIMITED_ZONES[0]);
  const [activeStation, setActiveStation] = useState<Station | null>(null);
  const [infoWindowStation, setInfoWindowStation] = useState<Station | null>(null);
  const [infoWindowZone, setInfoWindowZone] = useState<GeographicZone | null>(null);

  // Lateral Severity Bar Visibility
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    window.matchMedia('(min-width: 768px)').matches
  );
  const [hasManualMapSelection, setHasManualMapSelection] = useState(false);
  const [showZoneLabel, setShowZoneLabel] = useState(true);
  const [mapType, setMapType] = useState<'roadmap' | 'terrain' | 'hybrid'>('terrain');
  const [baseMapNotice, setBaseMapNotice] = useState('');
  const [selectedCityId, setSelectedCityId] = useState<(typeof CITY_VIEWS)[number]['id']>('bogota');
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeSearchError, setPlaceSearchError] = useState('');
  const [isSearchingPlace, setIsSearchingPlace] = useState(false);
  const [placeResults, setPlaceResults] = useState<MapPlace[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<MapPlace | null>(null);
  const [lastSearchedPlace, setLastSearchedPlace] = useState<MapPlace | null>(null);
  const [selectedPlaceForecast, setSelectedPlaceForecast] = useState<HourlyAirQualityForecast[]>([]);
  const [isLoadingPlaceReading, setIsLoadingPlaceReading] = useState(false);
  const [placeReadingError, setPlaceReadingError] = useState('');
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const featureLayerRef = useRef<L.FeatureGroup | null>(null);
  const userLocationMarkerRef = useRef<L.Marker | null>(null);
  const userAirCloudRef = useRef<L.Circle | null>(null);
  const userAirCloudCoreRef = useRef<L.Circle | null>(null);
  const lastMapLocationRef = useRef<UserLocation | null>(null);
  const isRedrawingFeaturesRef = useRef(false);
  const searchMarkerRef = useRef<L.Marker | null>(null);
  const searchAirCloudRef = useRef<L.Circle | null>(null);
  const searchAirCloudCoreRef = useRef<L.Circle | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchAirAbortRef = useRef<AbortController | null>(null);
  const searchRequestIdRef = useRef(0);
  const selectedPlaceHourlyReading = getForecastReadingAtHour(selectedPlaceForecast, selectedHour);
  const locationTrafficEstimate = useMemo(() => (
    userLocation && userLocationReading
      ? estimateLocationAirQuality(
          userLocationReading,
          userLocation.latitude,
          userLocation.longitude,
          selectedHour
        )
      : null
  ), [selectedHour, userLocation?.latitude, userLocation?.longitude, userLocationReading]);
  const displayedLocationReading = locationTrafficEstimate?.reading ?? userLocationReading;
  const zoneReadingLocation = selectedPlace ?? userLocation;
  const zoneReadingAqi = selectedPlace
    ? selectedPlaceHourlyReading?.us_aqi ?? null
    : displayedLocationReading?.us_aqi ?? null;
  const zoneWithLocationReading = zoneReadingLocation
    ? DELIMITED_ZONES.find((zone) => isPointInsideZone(
      zoneReadingLocation.latitude,
      zoneReadingLocation.longitude,
      zone
    )) ?? null
    : null;

  useEffect(() => {
    const marker = searchMarkerRef.current;
    const place = selectedPlace;
    const map = mapRef.current;
    if (!marker || !place || !map) return;

    const popupWasOpen = marker.isPopupOpen();
    marker.setIcon(createSearchedPlaceIcon(place.displayName, selectedPlaceHourlyReading, t));
    marker.setPopupContent(
      createSearchedPlacePopup(place, selectedPlaceHourlyReading, selectedHour, t)
    );
    if (popupWasOpen) marker.openPopup();

    searchAirCloudRef.current?.remove();
    searchAirCloudCoreRef.current?.remove();
    searchAirCloudRef.current = null;
    searchAirCloudCoreRef.current = null;
    if (!selectedPlaceHourlyReading) return;

    const position: L.LatLngExpression = [place.latitude, place.longitude];
    const color = selectedPlaceHourlyReading.us_aqi === null
      ? '#64748b'
      : getUsAqiColor(selectedPlaceHourlyReading.us_aqi);
    const cloud = L.circle(position, {
      pane: 'zoneClouds',
      radius: 800,
      stroke: false,
      fillColor: color,
      fillOpacity: 0.28,
      interactive: false,
      className: 'airea-search-air-cloud'
    }).addTo(map);
    const core = L.circle(position, {
      pane: 'zoneClouds',
      radius: 400,
      stroke: false,
      fillColor: color,
      fillOpacity: 0.20,
      interactive: false,
      className: 'airea-search-air-cloud-core'
    }).addTo(map);
    searchAirCloudRef.current = cloud;
    searchAirCloudCoreRef.current = core;
  }, [selectedHour, selectedPlace, selectedPlaceHourlyReading, t]);

  const searchPlace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = placeQuery.trim();
    if (!query) {
      setPlaceSearchError(t('Escribe un lugar o dirección para buscar.'));
      return;
    }
    searchAbortRef.current?.abort();
    searchAirAbortRef.current?.abort();
    searchRequestIdRef.current += 1;
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setPlaceSearchError('');
    setPlaceResults([]);
    setSelectedPlace(null);
    setSelectedPlaceForecast([]);
    setPlaceReadingError('');
    setIsLoadingPlaceReading(false);
    searchMarkerRef.current?.remove();
    searchAirCloudRef.current?.remove();
    searchAirCloudCoreRef.current?.remove();
    searchMarkerRef.current = null;
    searchAirCloudRef.current = null;
    searchAirCloudCoreRef.current = null;
    setIsSearchingPlace(true);

    try {
      const normalizedResults = await searchPlaces(query, { signal: controller.signal, language });
      if (!normalizedResults.length) {
        setPlaceSearchError(t('No encontramos ese lugar dentro de Bogotá y Cundinamarca.'));
        return;
      }
      setPlaceResults(normalizedResults);
    } catch (error) {
      if (controller.signal.aborted) return;
      setPlaceSearchError(
        error instanceof Error
          ? error.message
          : t('No se pudo buscar el lugar. Comprueba tu conexión e inténtalo de nuevo.')
      );
    } finally {
      if (searchAbortRef.current === controller) {
        searchAbortRef.current = null;
        setIsSearchingPlace(false);
      }
    }
  };

  const selectPlace = async (place: MapPlace) => {
    const map = mapRef.current;
    if (!map) {
      setPlaceReadingError(t('El mapa todavía no está listo. Inténtalo de nuevo.'));
      return;
    }

    const requestId = ++searchRequestIdRef.current;
    searchAirAbortRef.current?.abort();
    const controller = new AbortController();
    searchAirAbortRef.current = controller;
    setPlaceResults([]);
    setPlaceSearchError('');
    setSelectedPlace(place);
    setLastSearchedPlace(place);
    setSelectedPlaceForecast([]);
    setPlaceReadingError('');
    setIsLoadingPlaceReading(true);
    searchMarkerRef.current?.remove();
    searchAirCloudRef.current?.remove();
    searchAirCloudCoreRef.current?.remove();
    searchMarkerRef.current = null;
    searchAirCloudRef.current = null;
    searchAirCloudCoreRef.current = null;

    const position: L.LatLngExpression = [place.latitude, place.longitude];
    setPlaceQuery(place.displayName);
    map.invalidateSize();
    map.flyTo(position, 17, { animate: true, duration: 0.8 });
    window.setTimeout(() => {
      if (mapRef.current === map) {
        map.invalidateSize();
        map.flyTo(position, 17, { animate: true, duration: 0.8 });
      }
    }, 350);

    const marker = L.marker(position, {
      title: `Lugar buscado: ${place.displayName}`,
      alt: `Marcador para ${place.displayName}`,
      icon: createSearchedPlaceIcon(place.displayName, null, t),
      zIndexOffset: 900
    }).addTo(map);
    marker.bindPopup(
      createSearchedPlacePopup(place, null, selectedHour, t),
      { maxWidth: 300, minWidth: 230, autoPan: true }
    ).openPopup();
    searchMarkerRef.current = marker;

    try {
      const forecast = await fetchHourlyAirQualityForecast(
        place.latitude,
        place.longitude,
        { signal: controller.signal }
      );
      if (requestId !== searchRequestIdRef.current) return;
      if (!forecast.length) {
        throw new Error('El proveedor no devolvió horas de pronóstico para este lugar.');
      }
      setSelectedPlaceForecast(forecast);
    } catch (error) {
      if (controller.signal.aborted) return;
      setPlaceReadingError(
        error instanceof Error
          ? error.message
          : 'No se pudo consultar la estimación de aire para este lugar.'
      );
    } finally {
      if (requestId === searchRequestIdRef.current) {
        searchAirAbortRef.current = null;
        setIsLoadingPlaceReading(false);
      }
    }
  };

  const handleLocationButtonClick = () => {
    if (!lastSearchedPlace || !mapRef.current) {
      onRequestUserLocation();
      return;
    }

    void selectPlace(lastSearchedPlace);
  };

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return;

    const map = L.map(mapElementRef.current, { zoomControl: true }).setView(CITY_VIEWS[0].center, CITY_VIEWS[0].zoom);
    map.createPane('zoneClouds');
    map.getPane('zoneClouds')!.style.zIndex = '390';
    map.createPane('zoneBoundaries');
    map.getPane('zoneBoundaries')!.style.zIndex = '395';
    map.createPane('zoneLabels');
    map.getPane('zoneLabels')!.style.zIndex = '405';

    const fullscreenControl = new (L.Control.extend({
      onAdd: () => {
        const container = L.DomUtil.create('div', 'leaflet-bar');
        const button = L.DomUtil.create('a', 'airea-fullscreen-control', container) as HTMLAnchorElement;
        button.href = '#';
        button.title = 'Pantalla completa';
        button.setAttribute('aria-label', 'Abrir mapa en pantalla completa');
        button.innerHTML = '<span aria-hidden="true" style="font-size:16px;line-height:28px">⛶</span>';
        L.DomEvent.disableClickPropagation(container);
        button.addEventListener('click', (event) => {
          event.preventDefault();
          const mapContainer = mapElementRef.current;
          if (!mapContainer) return;
          if (document.fullscreenElement) {
            void document.exitFullscreen();
          } else {
            void mapContainer.requestFullscreen();
          }
        });
        return container;
      }
    }))({ position: 'topleft' });
    fullscreenControl.addTo(map);

    const handleFullscreenChange = () => {
      window.setTimeout(() => map.invalidateSize(), 80);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    mapRef.current = map;
    featureLayerRef.current = L.featureGroup().addTo(map);
    map.on('popupclose', () => {
      if (!isRedrawingFeaturesRef.current) {
        setInfoWindowStation(null);
        setInfoWindowZone(null);
      }
    });

    return () => {
      searchAbortRef.current?.abort();
      searchAirAbortRef.current?.abort();
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      featureLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const button = mapElementRef.current?.querySelector<HTMLAnchorElement>('.airea-fullscreen-control');
    if (!button) return;
    button.title = t('Pantalla completa');
    button.setAttribute('aria-label', t('Abrir mapa en pantalla completa'));
  }, [t]);

  useEffect(() => {
    if (assistantMapSelection) void selectPlace(assistantMapSelection.place);
  }, [assistantMapSelection?.requestId]);

  useEffect(() => {
    const hour = getModelHour(assistantMapSelection?.modelTime);
    if (hour === null) return;
    setSelectedHour(hour);
    setIsPlaying(false);
  }, [assistantMapSelection?.modelTime]);

  const selectedCity = CITY_VIEWS.find((city) => city.id === selectedCityId) ?? CITY_VIEWS[0];

  useEffect(() => {
    mapRef.current?.setView(selectedCity.center, selectedCity.zoom);
    setInfoWindowStation(null);
    setInfoWindowZone(null);
    setSidebarOpen(selectedCity.id === 'bogota' && window.matchMedia('(min-width: 768px)').matches);
  }, [selectedCity]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userLocation) {
      if (!userLocation) lastMapLocationRef.current = null;
      return;
    }

    const previous = lastMapLocationRef.current;
    if (!previous) {
      map.setView([userLocation.latitude, userLocation.longitude], 14, { animate: false });
    } else {
      const radians = (degrees: number) => degrees * Math.PI / 180;
      const latitudeDelta = radians(userLocation.latitude - previous.latitude);
      const longitudeDelta = radians(userLocation.longitude - previous.longitude);
      const haversine = Math.sin(latitudeDelta / 2) ** 2
        + Math.cos(radians(previous.latitude))
        * Math.cos(radians(userLocation.latitude))
        * Math.sin(longitudeDelta / 2) ** 2;
      const distanceMeters = 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
      if (distanceMeters >= 75) {
        map.panTo([userLocation.latitude, userLocation.longitude], { animate: false });
      }
    }
    lastMapLocationRef.current = userLocation;
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!userLocation) {
      userLocationMarkerRef.current?.remove();
      userAirCloudRef.current?.remove();
      userAirCloudCoreRef.current?.remove();
      userLocationMarkerRef.current = null;
      userAirCloudRef.current = null;
      userAirCloudCoreRef.current = null;
      return;
    }

    const aqi = displayedLocationReading?.us_aqi ?? null;
    const level = getCitizenAirLevel(aqi);
    const markerSize = 42;
    const markerLabel = document.createElement('span');
    markerLabel.textContent = aqi === null ? t('Tú') : `${Math.round(aqi)}`;
    const markerColor = aqi === null ? '#2563eb' : getCitizenAirLevelColor(aqi);
    markerLabel.style.cssText = `display:inline-flex;width:${markerSize}px;height:${markerSize}px;align-items:center;justify-content:center;border-radius:50%;background:${markerColor};color:#fff;border:3px solid #fff;box-shadow:0 2px 10px rgba(15,23,42,.65),0 0 0 2px ${markerColor};font:700 11px/1 system-ui,sans-serif`;

    const position: L.LatLngExpression = [userLocation.latitude, userLocation.longitude];
    const marker = userLocationMarkerRef.current ?? L.marker(position);
    marker
      .setLatLng(position)
      .setIcon(L.divIcon({
        className: 'airea-map-marker',
        html: markerLabel,
        iconSize: [markerSize, markerSize],
        iconAnchor: [markerSize / 2, markerSize / 2]
      }))
      .bindPopup(createLocationPopup(userLocation, locationTrafficEstimate, selectedHour, t), {
        className: 'airea-leaflet-popup',
        maxWidth: 300,
        minWidth: 220,
        maxHeight: 260,
        closeButton: true,
        autoPan: true,
        autoPanPaddingTopLeft: [24, 72],
        autoPanPaddingBottomRight: [24, 72],
        keepInView: true
      });

    if (!userLocationMarkerRef.current) {
      marker.options.title = aqi === null
        ? t('Tu ubicación; estimación de aire no disponible')
        : `${t('Tu ubicación')}; ${t(level.label)}, ${t('US AQI estimado')} ${Math.round(aqi)}`;
      marker.options.alt = t('Marcador de tu ubicación y calidad del aire estimada');
      marker.options.zIndexOffset = 1000;
      marker.addTo(map);
      userLocationMarkerRef.current = marker;
    } else {
      marker.options.title = aqi === null
        ? t('Tu ubicación; estimación de aire no disponible')
        : `${t('Tu ubicación')}; ${t(level.label)}, ${t('US AQI estimado')} ${Math.round(aqi)}`;
    }

    if (aqi !== null) {
      const color = getCitizenAirLevelColor(aqi);
      const cloud = userAirCloudRef.current ?? L.circle(position, {
        pane: 'zoneClouds',
        radius: 800,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.3,
        interactive: false,
        className: 'airea-user-air-cloud'
      });
      cloud.setLatLng(position).setStyle({ fillColor: color });
      if (!userAirCloudRef.current) {
        cloud.addTo(map);
        userAirCloudRef.current = cloud;
      }

      const cloudCore = userAirCloudCoreRef.current ?? L.circle(position, {
        pane: 'zoneClouds',
        radius: 400,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.22,
        interactive: false,
        className: 'airea-user-air-cloud-core'
      });
      cloudCore.setLatLng(position).setStyle({ fillColor: color });
      if (!userAirCloudCoreRef.current) {
        cloudCore.addTo(map);
        userAirCloudCoreRef.current = cloudCore;
      }
    } else {
      userAirCloudRef.current?.remove();
      userAirCloudCoreRef.current?.remove();
      userAirCloudRef.current = null;
      userAirCloudCoreRef.current = null;
    }
  }, [userLocation, displayedLocationReading, locationTrafficEstimate, selectedHour, t]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    tileLayerRef.current?.remove();
    const baseMap = BASE_MAPS[mapType];
    const tileLayer = L.tileLayer(baseMap.url, {
      maxZoom: mapType === 'roadmap' ? 19 : 18,
      attribution: baseMap.attribution,
      className: `airea-base-map-${mapType}`,
      detectRetina: true,
      keepBuffer: 4,
      updateWhenIdle: true,
      crossOrigin: 'anonymous'
    });
    tileLayer.on('tileerror', () => {
      if (mapType === 'roadmap') {
        setBaseMapNotice('El mapa vial de OpenStreetMap no está disponible en esta conexión. Se cambió a Relieve.');
        setMapType('terrain');
      } else {
        setBaseMapNotice('El proveedor del mapa base no está disponible; los datos y marcadores de AIREA siguen visibles.');
      }
    });
    tileLayer.on('tileload', () => setBaseMapNotice(''));
    tileLayerRef.current = tileLayer.addTo(map);
  }, [mapType]);

  useEffect(() => {
    const map = mapRef.current;
    const featureLayer = featureLayerRef.current;
    if (!map || !featureLayer) return;

    isRedrawingFeaturesRef.current = true;
    featureLayer.clearLayers();
    isRedrawingFeaturesRef.current = false;
    if (
      zoneReadingLocation
      && isBogotaCundinamarcaPoint(zoneReadingLocation.latitude, zoneReadingLocation.longitude)
      && !zoneWithLocationReading
    ) {
      const radiusMeters = selectedPlace || !('accuracyMeters' in zoneReadingLocation)
        ? 1500
        : Math.max(1200, Math.min(4000, zoneReadingLocation.accuracyMeters * 1.5));
      const dynamicZone = createDynamicZone(
        zoneReadingLocation.latitude,
        zoneReadingLocation.longitude,
        selectedPlace?.displayName ?? 'Zona de tu ubicación',
        radiusMeters
      );
      const ica = zoneReadingAqi ?? dynamicZone.baseIca;
      const severity = getZoneSeverityColor(ica);

      L.polygon(dynamicZone.coordinates, {
        pane: 'zoneClouds',
        className: 'citizen-zone-cloud',
        color: severity.fillColor,
        opacity: 0,
        weight: 0,
        fillColor: severity.fillColor,
        fillOpacity: citizenMode ? 0.54 : 0.4,
        interactive: false
      }).addTo(featureLayer);

      L.polygon(dynamicZone.coordinates, {
        pane: 'zoneBoundaries',
        className: 'citizen-zone-boundary',
        color: severity.strokeColor,
        opacity: 0.92,
        weight: 3,
        fillColor: severity.fillColor,
        fillOpacity: 0.19,
        interactive: true
      })
        .on('click', () => handleSelectZone(dynamicZone, true))
        .addTo(featureLayer);

      if (showZoneLabel) {
        const zoneLabel = document.createElement('div');
        zoneLabel.className = 'citizen-zone-label';
        const name = document.createElement('span');
        name.textContent = selectedPlace ? 'Zona buscada' : 'Zona GPS';
        const value = document.createElement('strong');
        value.textContent = `AQI ${zoneReadingAqi == null ? '—' : Math.round(zoneReadingAqi)}`;
        value.style.backgroundColor = severity.fillColor;
        zoneLabel.append(name, value);

        L.marker(dynamicZone.center, {
          pane: 'zoneLabels',
          interactive: false,
          icon: L.divIcon({
            className: 'citizen-zone-label-icon',
            html: zoneLabel,
            iconSize: [182, 30],
            iconAnchor: [91, 15]
          })
        }).addTo(featureLayer);
      }
    }

    if (selectedCity.id !== 'bogota') {
      const cityLabel = document.createElement('span');
      cityLabel.textContent = selectedCity.name;
      cityLabel.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:2px solid white;border-radius:999px;background:#0f172a;color:white;font:700 12px system-ui,sans-serif;box-shadow:0 2px 8px #334155';
      L.marker(selectedCity.center, {
        title: `Mapa geográfico de ${selectedCity.name}`,
        icon: L.divIcon({
          className: 'airea-map-marker',
          html: cityLabel,
          iconSize: [100, 34],
          iconAnchor: [50, 17]
        })
      }).addTo(featureLayer);
      return;
    }

    DELIMITED_ZONES.forEach((zone) => {
      const hasLocationReading = zone.id === zoneWithLocationReading?.id && zoneReadingAqi !== null;
      const ica = hasLocationReading
        ? zoneReadingAqi
        : getZoneIcaAtHour(zone, selectedHour);
      const severity = getZoneSeverityColor(ica);
      const isSelected = activeZone?.id === zone.id;
      const zoneClickHandler = () => handleSelectZone(zone, true);
      L.polygon(zone.coordinates, {
        pane: 'zoneClouds',
        className: 'citizen-zone-cloud',
        color: severity.fillColor,
        opacity: 0,
        weight: 0,
        fillColor: severity.fillColor,
        fillOpacity: citizenMode ? 0.54 : 0.4
      })
        .on('click', zoneClickHandler)
        .addTo(featureLayer);

      L.polygon(zone.coordinates, {
        pane: 'zoneBoundaries',
        className: 'citizen-zone-boundary',
        color: isSelected ? '#F8FAFC' : severity.strokeColor,
        opacity: isSelected ? 1 : 0.92,
        weight: isSelected ? 3 : 2,
        fillColor: severity.fillColor,
        fillOpacity: isSelected ? 0.19 : 0.1,
        interactive: true
      })
        .on('click', zoneClickHandler)
        .addTo(featureLayer);

      if (infoWindowZone?.id === zone.id) {
        L.polygon(zone.coordinates, {
          pane: 'zoneBoundaries',
          interactive: false,
          opacity: 0,
          weight: 0,
          fillOpacity: 0
        })
          .bindPopup(createZonePopup(
            zone,
            ica,
            hasLocationReading
              ? `${t('US AQI estimado en')} ${selectedPlace ? t('el lugar buscado') : t('tu ubicación GPS')}; ${t('pronóstico/estimación de Open-Meteo/CAMS.')}`
              : null,
            t
          ), {
            className: 'airea-leaflet-popup',
            maxWidth: 300,
            minWidth: 210,
            maxHeight: 220,
            closeButton: true,
            autoPan: true,
            autoPanPaddingTopLeft: [24, 72],
            autoPanPaddingBottomRight: [24, 72],
            keepInView: true
          })
          .openPopup();
      }

      if (isSelected && showZoneLabel) {
        const zoneLabel = document.createElement('div');
        zoneLabel.className = 'citizen-zone-label';
        const name = document.createElement('span');
        name.textContent = zone.name
          .split(' (')[0]
          .replace(/^Corredor /, '')
          .replace(/ & Cerros.*/, '');
        const value = document.createElement('strong');
        value.textContent = `${hasLocationReading ? 'AQI' : t('ICA')} ${Math.round(ica)}`;
        value.style.backgroundColor = severity.fillColor;
        zoneLabel.append(name, value);

        L.marker(zone.center, {
          pane: 'zoneLabels',
          interactive: false,
          icon: L.divIcon({
            className: 'citizen-zone-label-icon',
            html: zoneLabel,
            iconSize: [182, 30],
            iconAnchor: [91, 15]
          })
        }).addTo(featureLayer);
      }
    });

    stations.forEach((station) => {
      const baselineReading = liveReadings[station.id];
      const stationEstimate = baselineReading
        ? estimateLocationAirQuality(
            baselineReading,
            station.lat,
            station.lon,
            selectedHour
          )
        : null;
      const stationReading = stationEstimate?.reading ?? baselineReading;
      const aqi = stationReading?.us_aqi ?? null;
      const badgeColor = citizenMode
        ? getCitizenAirLevelColor(aqi)
        : aqi === null ? '#64748b' : getUsAqiColor(aqi);
      const citizenLevel = getCitizenAirLevel(aqi);
      const isSelected = activeStation?.id === station.id;
      const glyph = aqi === null || aqi <= 50 ? '●' : aqi <= 100 ? '■' : aqi <= 150 ? '▲' : '⬢';
      const markerSize = citizenMode ? 28 : 34;
      const iconMarkup = `<span style="display:inline-flex;width:${markerSize}px;height:${markerSize}px;align-items:center;justify-content:center;flex-direction:column;gap:0;border-radius:50%;background:${badgeColor};color:white;border:${isSelected ? '3px solid #fff' : '2px solid rgba(255,255,255,.9)'};font:700 ${citizenMode ? 8 : 9}px/1 ui-monospace,monospace;box-shadow:0 2px 8px rgba(15,23,42,.55),0 0 0 1px rgba(15,23,42,.35)">${aqi === null ? '—' : Math.round(aqi)}${colorBlindGlyphs && !citizenMode ? `<small style="font:700 7px/1 system-ui,sans-serif">${glyph}</small>` : ''}</span>`;
      const marker = L.marker([station.lat, station.lon], {
        title: citizenMode
          ? `${station.name}: ${t('AQI simulado')} ${aqi === null ? t('No disponible') : Math.round(aqi)}, ${t(citizenLevel.label)}`
          : `${station.name} (${t('AQI simulado')} ${aqi === null ? t('No disponible') : Math.round(aqi)} ${t('a las')} ${String(selectedHour).padStart(2, '0')}:00)`,
        icon: L.divIcon({
          className: 'airea-map-marker',
          html: iconMarkup,
          iconSize: [markerSize, markerSize],
          iconAnchor: [markerSize / 2, markerSize / 2]
        })
      })
        .on('click', () => handleSelectStationClick(station))
        .addTo(featureLayer);

      if (infoWindowStation?.id === station.id) {
        marker
          .bindPopup(createStationPopup(station, stationEstimate, selectedHour, citizenMode, onSelectStation, t), {
            className: 'airea-leaflet-popup',
            maxWidth: 280,
            minWidth: 210,
            maxHeight: 220,
            closeButton: true,
            autoPan: true,
            autoPanPaddingTopLeft: [24, 72],
            autoPanPaddingBottomRight: [24, 72],
            keepInView: true
          })
          .openPopup();
      }
    });
  }, [
    activeStation,
    activeZone,
    citizenMode,
    colorBlindGlyphs,
    infoWindowStation,
    infoWindowZone,
    liveReadings,
    onSelectStation,
    selectedHour,
    selectedCity,
    selectedPlace,
    selectedPlaceHourlyReading,
    showZoneLabel,
    stations,
    userLocation,
    userLocationReading,
    t,
    zoneReadingAqi,
    zoneWithLocationReading
  ]);

  // Keep the detail panel aligned with the desktop/mobile layout.
  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const syncSidebarState = () => setSidebarOpen(mediaQuery.matches);
    syncSidebarState();
    mediaQuery.addEventListener?.('change', syncSidebarState);
    return () => mediaQuery.removeEventListener?.('change', syncSidebarState);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setSelectedHour(prev => (prev >= 23 ? 0 : prev + 1));
      }, 1200);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Current computed ICA for active zone at the selected hour
  const currentZoneIca = activeZone
    ? (activeZone.id === 'dynamic-location' || activeZone.id === zoneWithLocationReading?.id)
      && zoneReadingAqi !== null
      ? zoneReadingAqi
      : getZoneIcaAtHour(activeZone, selectedHour)
    : 68;
  const currentZoneSev = getZoneSeverityColor(currentZoneIca);

  // Percentage on 0-300 scale for vertical severity needle
  const severityPercentage = Math.min(100, Math.max(0, (currentZoneIca / 250) * 100));

  const handleSelectZone = (zone: GeographicZone, showPopup = false) => {
    setHasManualMapSelection(true);
    setActiveZone(zone);
    setActiveStation(null);
    setInfoWindowStation(null);
    setInfoWindowZone(showPopup ? zone : null);
    setSidebarOpen(true);
  };

  const handleSelectStationClick = (station: Station) => {
    setHasManualMapSelection(true);
    setActiveStation(station);
    setInfoWindowStation(station);
    setInfoWindowZone(null);
    // Find closest zone
    const matchingZone = DELIMITED_ZONES.find(z =>
      Math.abs(z.center[0] - station.lat) < 0.05 && Math.abs(z.center[1] - station.lon) < 0.05
    ) || DELIMITED_ZONES[0];
    setActiveZone(matchingZone);
    setSidebarOpen(true);
  };

  useEffect(() => {
    if (selectedPlace || hasManualMapSelection) return;
    if (!userLocation) {
      setActiveZone((currentZone) =>
        currentZone?.id === 'dynamic-location' ? DELIMITED_ZONES[0] : currentZone
      );
      return;
    }

    const locationZone = DELIMITED_ZONES.find((zone) =>
      isPointInsideZone(userLocation.latitude, userLocation.longitude, zone)
    ) ?? createDynamicZone(
      userLocation.latitude,
      userLocation.longitude,
      'Tu ubicación',
      Math.max(1200, Math.min(4000, userLocation.accuracyMeters * 1.5))
    );
    setActiveZone(locationZone);
    setActiveStation(null);
    setInfoWindowZone(null);
  }, [
    hasManualMapSelection,
    selectedPlace,
    userLocation?.accuracyMeters,
    userLocation?.latitude,
    userLocation?.longitude
  ]);

  // Quick hour shortcuts
  const hourPresets = [
    { hour: 6, label: '06:00', desc: 'Madrugada' },
    { hour: 8, label: '08:00', desc: 'Pico Matutino' },
    { hour: 12, label: '12:00', desc: 'Mediodía' },
    { hour: 18, label: '18:00', desc: 'Pico Tarde' },
    { hour: 22, label: '22:00', desc: 'Noche' }
  ];

  return (
    <div className="w-full bg-white dark:bg-[#0F172A] rounded-2xl border border-[#CBD5E1] dark:border-[#334155] shadow-lg overflow-hidden flex flex-col transition-all duration-300">
      {/* Top Interactive Minimal Bar: Time Horizon & Map Status */}
      {!citizenMode ? (
      <div className="p-3 sm:p-4 bg-[#F8FAFC] dark:bg-[#1E293B] border-b border-[#E2E8F0] dark:border-[#334155] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2 bg-white dark:bg-[#0F172A] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
            <span className="font-mono text-[10px] sm:text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide break-words">
              {t('Mapa abierto')} • {userLocation ? t('Tu ubicación GPS') : selectedCity.name}
            </span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-mono text-slate-600 dark:text-slate-300">
            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span className="font-semibold text-slate-900 dark:text-white">
              {String(selectedHour).padStart(2, '0')}:00 COT
            </span>
            <span className="hidden sm:inline text-slate-400 dark:text-slate-500">|</span>
            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400">
              {selectedHour >= 6 && selectedHour <= 9
                ? t('Inversión térmica matutina crítica')
                : selectedHour >= 17 && selectedHour <= 20
                ? t('Pico de tránsito metropolitano')
                : t('Dispersión atmosférica regular')}
            </span>
          </div>
        </div>

        {/* Action Controls & Lateral Bar Toggle */}
        <div className="hidden md:flex items-center gap-2 self-end md:self-auto">
          {/* Map Type Toggle */}
          <div className="inline-flex rounded-lg border border-[#CBD5E1] dark:border-[#334155] p-0.5 bg-white dark:bg-[#0F172A] text-xs font-mono">
            <button
              onClick={() => setMapType('roadmap')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                mapType === 'roadmap'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Vial (OSM)
            </button>
            <button
              onClick={() => setMapType('terrain')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                mapType === 'terrain'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Relieve
            </button>
            <button
              onClick={() => setMapType('hybrid')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                mapType === 'hybrid'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Híbrido
            </button>
          </div>

          {/* Toggle Lateral Severity Bar */}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors ${
              sidebarOpen
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                : 'bg-white text-slate-700 border-[#CBD5E1] hover:bg-slate-100 dark:bg-[#0F172A] dark:text-slate-200 dark:border-[#334155]'
            }`}
            title={t('Alternar barra lateral de gravedad')}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>            {t(sidebarOpen ? 'Ocultar Barra' : 'Ver Barra de Gravedad')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowZoneLabel((visible) => !visible)}
            aria-pressed={showZoneLabel}
            className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-mono font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#334155] dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t(showZoneLabel ? 'Ocultar etiqueta' : 'Mostrar etiqueta')}
          </button>
        </div>
      </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100">{t('Calidad del aire por zona')}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{t('Los colores muestran cómo cambia el aire durante el día; las áreas difuminadas siguen los límites de cada zona.')}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 font-mono text-sm font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100" aria-live="polite">
            <Clock className="h-4 w-4" />
            {String(selectedHour).padStart(2, '0')}:00 COT
            {activeZone && <span className="font-normal">• {t('ICA')} {Math.round(currentZoneIca)}</span>}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-3 py-3 dark:border-slate-600 dark:bg-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{t('Explorar ciudad')}</span>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto" role="group" aria-label={t('Seleccionar región del mapa')}>
          {CITY_VIEWS.map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => setSelectedCityId(city.id)}
              aria-pressed={selectedCityId === city.id}
              className={`min-h-10 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCityId === city.id
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-300 dark:bg-sky-300 dark:text-slate-950'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {city.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowZoneLabel((visible) => !visible)}
            aria-pressed={showZoneLabel}
            className="col-span-2 min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 md:hidden"
          >
            {t(showZoneLabel ? 'Ocultar nombre de la zona en el mapa' : 'Mostrar nombre de la zona')}
          </button>
        </div>
      </div>

      {/* Main Map Viewport with Lateral Severity Bar */}
      {selectedCity.id !== 'bogota' && (
        <div className="mx-3 mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950 shadow-sm break-words [overflow-wrap:anywhere] dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-100 sm:mx-4">
          {t('Vista geográfica de')} {selectedCity.name}. {t('El pronóstico horario está disponible para el lugar que busques; los polígonos y datos de estaciones incluidos en el mapa cubren únicamente sectores de Bogotá y Cundinamarca.')}
        </div>
      )}
      {baseMapNotice && (
        <p role="status" className="mx-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 break-words [overflow-wrap:anywhere] dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 sm:mx-4">
          {baseMapNotice}
        </p>
      )}

      <div className="flex flex-col gap-2 border-b border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-start">
        <form onSubmit={(event) => void searchPlace(event)} className="flex min-w-0 flex-1 gap-2">
          <label htmlFor="map-place-search" className="sr-only">{t('Buscar un lugar o dirección en Bogotá o Cundinamarca')}</label>
          <input
            id="map-place-search"
            type="search"
            value={placeQuery}
            onChange={(event) => {
              setPlaceQuery(event.target.value);
              if (placeSearchError) setPlaceSearchError('');
            }}
            placeholder={t('Buscar lugar en Bogotá o Cundinamarca')}
            maxLength={200}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-700 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={isSearchingPlace}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            {isSearchingPlace
              ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              : <Search className="h-4 w-4" aria-hidden="true" />}
            <span>{t('Buscar')}</span>
          </button>
        </form>
        {canUseUserLocation && (
          <button
            type="button"
            onClick={handleLocationButtonClick}
            disabled={isRequestingUserLocation}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-blue-700 bg-blue-50 px-4 text-sm font-semibold text-blue-950 hover:bg-blue-100 disabled:cursor-wait disabled:opacity-60 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-100 dark:hover:bg-blue-900"
          >
            {isRequestingUserLocation
              ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              : <LocateFixed className="h-4 w-4" aria-hidden="true" />}
            <span>{t(lastSearchedPlace ? 'Volver al último lugar buscado' : userLocation ? 'Actualizar mi ubicación' : 'Ubicarme con GPS')}</span>
          </button>
        )}
        <p className="sr-only" aria-live="polite">
          {t(placeSearchError || (canUseUserLocation ? userLocationError ?? '' : ''))}
        </p>
      </div>
      {(placeSearchError || (canUseUserLocation && userLocationError)) && (
        <p
          role="status"
          className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200 sm:px-4"
        >
          {t(placeSearchError || userLocationError || '')}
        </p>
      )}
      <p className="px-3 py-1 text-[11px] text-slate-500 dark:text-slate-400">
        {t('Búsqueda geográfica limitada a Bogotá y Cundinamarca · © OpenStreetMap contributors.')}
      </p>
      {placeResults.length > 0 && (
        <div className="space-y-2 border-b border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t('Elige el resultado que corresponde a tu búsqueda:')}
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {placeResults.map((place) => (
              <li key={`${place.latitude}:${place.longitude}:${place.displayName}`}>
                <button
                  type="button"
                  onClick={() => void selectPlace(place)}
                  className="min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-slate-800 hover:border-blue-600 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <span className="block font-semibold">{place.displayName}</span>
                  <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                    {place.type} · {place.latitude.toFixed(5)}, {place.longitude.toFixed(5)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {selectedPlace && (
        <section
          className="border-b border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
          aria-live="polite"
          aria-label={t('Calidad del aire estimada para el lugar buscado')}
        >
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            Aire estimado cerca de: {selectedPlace.displayName}
          </h3>
          {isLoadingPlaceReading && (
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              {t('Consultando el modelo atmosférico para las coordenadas del lugar…')}
            </p>
          )}
          {placeReadingError && (
            <p role="status" className="mt-2 text-sm font-medium text-amber-800 dark:text-amber-300">
              {placeReadingError}
            </p>
          )}
          {!isLoadingPlaceReading && selectedPlaceHourlyReading && (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700 dark:text-slate-200">
              <span>
                US AQI estimado:{' '}
                <strong
                  className="rounded px-2 py-1 text-white"
                  style={{
                    backgroundColor: getCitizenAirLevelColor(selectedPlaceHourlyReading.us_aqi),
                    color: '#fff'
                  }}
                >
                  {selectedPlaceHourlyReading.us_aqi === null
                    ? 'Sin dato'
                    : `${Math.round(selectedPlaceHourlyReading.us_aqi)} · ${getUsAqiCategory(selectedPlaceHourlyReading.us_aqi)}`}
                </strong>
              </span>
              <span>PM2.5: <strong>{selectedPlaceHourlyReading.pm2_5?.toFixed(1) ?? '—'} µg/m³</strong></span>
              <span>{t('Hora del modelo')}: <strong>{selectedPlaceHourlyReading.time.replace('T', ' ')} COT</strong></span>
            </div>
          )}
          {!isLoadingPlaceReading && !selectedPlaceHourlyReading && !placeReadingError && (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {t('No hay una estimación horaria disponible para las')} {String(selectedHour).padStart(2, '0')}:00.
            </p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('Serie horaria basada en el pronóstico del modelo atmosférico Open-Meteo/CAMS para este punto; no es una medición directa de una estación. Permite buscar ubicaciones de Bogotá y Cundinamarca y delimitar automáticamente una zona de referencia.')}
          </p>
        </section>
      )}

      <div className="relative z-0 w-full h-[360px] sm:h-[520px] md:h-[600px] flex overflow-hidden isolate">
        <div
          ref={mapElementRef}
          className="relative z-0 h-full w-full flex-1"
          role="application"
          aria-label={userLocation ? t('Mapa centrado en tu ubicación GPS') : `${t('Mapa de')} ${selectedCity.name}${selectedCity.id === 'bogota' ? ` ${t('y Cundinamarca')}` : ''}`}
        />

        {/* LATERAL SEVERITY BAR (Barra en el lado lateral solicitada) */}
        {!citizenMode && selectedCity.id === 'bogota' && <aside
          className={`absolute inset-x-0 bottom-0 z-[600] flex max-h-[72%] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[#CBD5E1] bg-white/95 shadow-xl backdrop-blur-md transition-transform duration-300 dark:border-[#334155] dark:bg-[#0F172A]/95 md:inset-auto md:right-0 md:top-0 md:h-full md:w-88 md:max-h-none md:rounded-none md:border-l md:border-t-0 ${
            sidebarOpen ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-x-full md:hidden'
          }`}
          aria-label={t('Barra de severidad y gravedad de la contaminación del aire')}
        >
          {/* Header of Lateral Severity Bar */}
          <div className="p-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-700 dark:text-slate-300" />
              <h3 className="font-mono text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                {t('Nivel de Gravedad del Aire')}
              </h3>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="min-h-10 min-w-10 p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-md md:hidden"
              aria-label={t('Cerrar barra lateral')}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Live Severity Gauge / Vertical Meter Indicator */}
            <div className="bg-[#F8FAFC] dark:bg-[#1E293B] p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155]">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 font-semibold">
                  {t('Semáforo Atmosférico')}
                </span>
                <span
                  className="font-mono text-xs font-bold px-2 py-0.5 rounded text-white"
                  style={{ backgroundColor: currentZoneSev.fillColor }}
                >
                  {currentZoneSev.label}
                </span>
              </div>

              {/* Vertical / Multi-step Severity Bar */}
              <div className="space-y-1.5 my-3">
                <div className="relative h-6 w-full rounded-lg overflow-hidden flex shadow-inner">
                  {/* Good 0-50 */}
                  <div className="flex-1 bg-emerald-500 h-full title='0-50 Buena'" />
                  {/* Moderate 51-100 */}
                  <div className="flex-1 bg-yellow-400 h-full title='51-100 Aceptable'" />
                  {/* Unhealthy for sensitive 101-150 */}
                  <div className="flex-1 bg-amber-500 h-full title='101-150 Moderada/Sensible'" />
                  {/* Unhealthy 151-200 */}
                  <div className="flex-1 bg-red-500 h-full title='151-200 Dañina'" />
                  {/* Very Unhealthy 201+ */}
                  <div className="flex-1 bg-purple-600 h-full title='201+ Muy Dañina'" />

                  {/* Indicator Needle */}
                  <div
                    className="absolute top-0 bottom-0 w-2.5 rounded-sm border border-white shadow-md transition-all duration-300"
                    style={{
                      left: `${severityPercentage}%`,
                      backgroundColor: currentZoneSev.fillColor
                    }}
                    role="img"
                    aria-label={`${t('Indicador')} ${currentZoneIca} AQI, ${t('categoría')} ${t(currentZoneSev.label)}`}
                  />
                </div>

                <div className="flex justify-between text-[10px] font-mono text-slate-400 dark:text-slate-500 px-0.5">
                  <span>0 {t('Buena')}</span>
                  <span>100</span>
                  <span>150</span>
                  <span>200 {t('Dañina')}</span>
                  <span>250+</span>
                </div>
              </div>

              {/* Big Score Readout */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                    {t('Índice Calculado')} ({String(selectedHour).padStart(2, '0')}:00 COT):
                  </span>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {currentZoneIca}{' '}
                    <span className="text-xs font-normal text-slate-500">{t('ICA')}</span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                    {t('Riesgo Sanitario:')}
                  </span>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {currentZoneIca <= 50
                      ? t('Sin riesgo')
                      : currentZoneIca <= 100
                      ? t('Bajo / Normal')
                      : currentZoneIca <= 150
                      ? t('Moderado (Sensibles)')
                      : t('Alerta Alta')}
                  </div>
                </div>
              </div>
            </div>

            {userLocation && !selectedPlace && (
              <section
                className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900"
                aria-label={t('Estimación de contaminantes para tu ubicación')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('Tu ubicación')} · {String(selectedHour).padStart(2, '0')}:00</h4>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {t('Tráfico estimado:')} {t(locationTrafficEstimate?.trafficLevel ?? 'sin datos')}
                    </p>
                  </div>
                  {displayedLocationReading?.us_aqi != null && (
                    <span
                      className="shrink-0 rounded px-2 py-1 text-xs font-bold text-white"
                      style={{ backgroundColor: getCitizenAirLevelColor(displayedLocationReading.us_aqi) }}
                    >
                      AQI {Math.round(displayedLocationReading.us_aqi)}
                    </span>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  {[
                    { name: 'PM2.5', value: displayedLocationReading?.pm2_5 },
                    { name: 'PM10', value: displayedLocationReading?.pm10 },
                    { name: 'NO₂', value: displayedLocationReading?.nitrogen_dioxide },
                    { name: 'CO', value: displayedLocationReading?.carbon_monoxide },
                    { name: 'SO₂', value: displayedLocationReading?.sulphur_dioxide },
                    { name: 'O₃', value: displayedLocationReading?.ozone }
                  ].map(({ name, value }) => (
                    <div key={name} className="flex justify-between gap-2 text-slate-700 dark:text-slate-200">
                      <span>{name}</span>
                      <strong>{typeof value === 'number' ? `${value.toFixed(1)} µg/m³` : '—'}</strong>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('Base Open-Meteo/CAMS con ajuste horario ilustrativo según')} {t(locationTrafficEstimate?.trafficProfile ?? 'un perfil regional')}.
                  {' '}{t('No se consulta el tráfico en vivo ni son mediciones directas.')}
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('El tráfico influye sobre todo en PM2.5, PM10, NO₂ y CO; el O₃ sigue un patrón diurno y el SO₂ recibe un ajuste menor.')}
                </p>
              </section>
            )}

            {/* Selected Zone Details */}
            {activeZone && (
              <div className="bg-white dark:bg-[#0F172A] p-3.5 rounded-xl border border-[#CBD5E1] dark:border-[#334155] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                      <MapPin className="w-3 h-3 text-slate-700 dark:text-slate-300" />
                      <span>{t(activeZone.id === 'dynamic-location' ? 'Zona GPS aproximada' : 'Zona delimitada')}</span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">
                      {activeZone.id === 'dynamic-location' ? t(activeZone.name) : activeZone.name}
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded font-semibold">
                    {activeZone.id === 'dynamic-location' ? 'GPS' : t(activeZone.type)}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(activeZone.description)}
                </p>

                {/* Specific Health Advisory for this zone and hour */}
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <HeartPulse className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">{getZoneHealthAdvice(currentZoneIca, t)}</span>
                </div>
              </div>
            )}

            {/* Micro Selector: Delimited Zones List */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 font-semibold block">
                {t('Zonas Monitoreadas en la Cuenca:')}
              </span>
              <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto pr-1">
                {DELIMITED_ZONES.map(zone => {
                  const zoneIca = zone.id === zoneWithLocationReading?.id && zoneReadingAqi !== null
                    ? zoneReadingAqi
                    : getZoneIcaAtHour(zone, selectedHour);
                  const isSel = activeZone?.id === zone.id;
                  const sev = getZoneSeverityColor(zoneIca);

                  return (
                    <button
                      key={zone.id}
                      onClick={() => handleSelectZone(zone, true)}
                      className={`w-full text-left p-2 rounded-lg border text-xs font-mono flex items-center justify-between transition-colors ${
                        isSel
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white font-bold'
                          : 'bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate pr-2">{zone.name}</span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] text-white font-bold shrink-0"
                        style={{ backgroundColor: sev.fillColor }}
                      >
                        {zoneIca}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>}
      </div>

      {!citizenMode && !sidebarOpen && selectedCity.id === 'bogota' && (
        <div className="mx-3 mt-3 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900 md:hidden">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="min-w-0 flex-1 break-words text-xs font-semibold text-slate-800 dark:text-slate-100">
              {activeZone ? activeZone.name : 'Zona Cuenca'}
            </span>
            <span
              className="shrink-0 rounded px-2 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: currentZoneSev.fillColor }}
            >
              {t('ICA')} {currentZoneIca}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-mono font-bold uppercase tracking-wide text-white dark:bg-slate-100 dark:text-slate-900"
            aria-label={t('Abrir detalle del mapa')}
          >
            <ShieldAlert className="h-4 w-4" />
            {t('Ver detalle del mapa')}
          </button>
        </div>
      )}

      {/* Bottom Timeline Control: Zonas delimitadas por hora */}
      {(selectedCity.id === 'bogota' || selectedPlace) && <div className={`p-3.5 sm:p-4 border-t flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        citizenMode
          ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
          : 'border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B]'
      }`}>
        {/* Play/Pause & Reset */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-bold shadow-xs transition-colors ${
              citizenMode
                ? 'bg-blue-800 text-white hover:bg-blue-900 dark:bg-blue-300 dark:text-slate-950 dark:hover:bg-blue-200'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
            }`}
            aria-label={isPlaying
              ? t('Pausar recorrido horario')
              : selectedPlace ? t('Reproducir pronóstico horario') : t('Reproducir curva orientativa de 24 horas')}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isPlaying ? t('Pausar') : <><span className="sm:hidden">24 h</span><span className="hidden sm:inline">{t('Reproducir 24 h')}</span></>}</span>
          </button>

          <button
            onClick={() => {
              setIsPlaying(false);
              setSelectedHour(11);
            }}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            title={t('Volver a las 11:00')}
            aria-label={t('Volver a las 11:00')}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5 text-xs font-mono text-slate-700 dark:text-slate-200 sm:ml-2">
            <span className="font-bold text-slate-900 dark:text-white">
              {String(selectedHour).padStart(2, '0')}:00
            </span>
            <span className="text-slate-400">COT</span>
          </div>
        </div>

        {/* 24-Hour Interactive Slider */}
        <div className="flex-1 max-w-xl flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1 text-[9px] sm:flex sm:items-center sm:justify-between sm:gap-2 sm:text-[11px] font-mono text-slate-600 dark:text-slate-300">
            <span>00:00 <span className="hidden sm:inline">({t('Noche')})</span></span>
            <span className="col-span-2 row-start-2 text-center text-[10px] sm:order-none sm:text-xs font-bold text-slate-900 dark:text-white">
              {selectedPlace
                ? t('Pronóstico CAMS del lugar y ajuste horario orientativo en estaciones')
                : userLocation
                ? t('Ubicación y estaciones: estimación horaria de tráfico; no hay tráfico en vivo')
                : t('Estaciones y zonas: simulación horaria orientativa; no son mediciones')}
            </span>
            <span className="text-right">23:00 <span className="hidden sm:inline">({t('Medianoche')})</span></span>
          </div>

          <input
            type="range"
            min="0"
            max="23"
            step="1"
            value={selectedHour}
            onChange={e => {
              setSelectedHour(Number(e.target.value));
              if (isPlaying) setIsPlaying(false);
            }}
            aria-label={selectedPlace
              ? t('Seleccionar hora del pronóstico del lugar buscado')
              : userLocation
              ? t('Seleccionar hora de la simulación orientativa de contaminación en tu ubicación')
              : t('Seleccionar hora de la curva orientativa de contaminación')}
            aria-valuetext={selectedPlace
              ? `${String(selectedHour).padStart(2, '0')}:00 COT, ${t('pronóstico CAMS y ajuste horario ilustrativo en estaciones')}`
              : userLocation
              ? `${String(selectedHour).padStart(2, '0')}:00 COT, ${t('estimación de ubicación y estaciones con perfil horario de tráfico')}`
              : `${String(selectedHour).padStart(2, '0')}:00 COT, ${t('simulación horaria orientativa de estaciones y zonas')}`}
            className={`h-2 w-full cursor-pointer rounded-lg bg-slate-200 dark:bg-slate-700 ${
              citizenMode ? 'accent-blue-800 dark:accent-blue-300' : 'accent-slate-900 dark:accent-sky-400'
            }`}
          />

          {/* Quick presets pills */}
          {!citizenMode && <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
            {hourPresets.map(preset => (
              <button
                key={preset.hour}
                onClick={() => {
                  setSelectedHour(preset.hour);
                  if (isPlaying) setIsPlaying(false);
                }}
                className={`text-[10px] font-mono px-2 py-0.5 rounded transition-colors ${
                  selectedHour === preset.hour
                    ? 'bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-950 font-bold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>}
        </div>
      </div>}
    </div>
  );
};
