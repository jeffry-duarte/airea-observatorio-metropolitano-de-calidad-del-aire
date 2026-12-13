/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AirQualityMeasurement } from './liveAirQuality';
import { DELIMITED_ZONES, getZoneIcaAtHour, isPointInsideZone } from './zonesData';
import type { GeographicZone } from './zonesData';

export interface LocationAirQualityEstimate {
  reading: AirQualityMeasurement;
  trafficLevel: 'bajo' | 'moderado' | 'alto';
  trafficProfile: string;
}

const TRAFFIC_CURVE: Record<number, number> = {
  0: 0.14,
  3: 0.1,
  6: 0.62,
  7: 0.94,
  8: 0.88,
  9: 0.58,
  11: 0.35,
  12: 0.3,
  13: 0.27,
  15: 0.32,
  17: 0.64,
  18: 0.9,
  19: 0.72,
  21: 0.4,
  23: 0.2
};

function getTrafficIntensity(hour: number): number {
  const normalizedHour = ((hour % 24) + 24) % 24;
  const hours = Object.keys(TRAFFIC_CURVE).map(Number).sort((a, b) => a - b);
  const previousHour = [...hours].reverse().find((value) => value <= normalizedHour) ?? hours[hours.length - 1] - 24;
  const nextHour = hours.find((value) => value > normalizedHour) ?? hours[0] + 24;
  const previousValue = TRAFFIC_CURVE[previousHour < 0 ? previousHour + 24 : previousHour];
  const nextValue = TRAFFIC_CURVE[nextHour >= 24 ? nextHour - 24 : nextHour];
  const progress = (normalizedHour - previousHour) / (nextHour - previousHour);
  return previousValue + (nextValue - previousValue) * progress;
}

function getDistanceMeters(
  latitude: number,
  longitude: number,
  zone: GeographicZone
): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = radians(zone.center[0] - latitude);
  const longitudeDelta = radians(zone.center[1] - longitude);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(latitude))
    * Math.cos(radians(zone.center[0]))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function getLocationTrafficProfile(latitude: number, longitude: number): {
  zone: GeographicZone | null;
  weight: number;
  spatialWeight: number;
  label: string;
} {
  const containingZone = DELIMITED_ZONES.find((zone) =>
    isPointInsideZone(latitude, longitude, zone)
  );
  if (containingZone) {
    return {
      zone: containingZone,
      weight: containingZone.trafficWeight ?? 0.5,
      spatialWeight: 0.7,
      label: containingZone.name
    };
  }

  const nearestZone = DELIMITED_ZONES
    .map((zone) => ({ zone, distance: getDistanceMeters(latitude, longitude, zone) }))
    .sort((left, right) => left.distance - right.distance)[0];
  if (!nearestZone || nearestZone.distance > 30_000) {
    return { zone: null, weight: 0.35, spatialWeight: 0, label: 'patrón regional general' };
  }

  const proximity = Math.max(0, 1 - nearestZone.distance / 30_000);
  return {
    zone: nearestZone.zone,
    weight: 0.25 + ((nearestZone.zone.trafficWeight ?? 0.5) - 0.25) * proximity,
    spatialWeight: 0.7 * proximity,
    label: `proximidad a ${nearestZone.zone.name}`
  };
}

function scalePollutant(value: number | null, factor: number): number | null {
  return value === null ? null : Math.max(0, Math.round(value * factor * 10) / 10);
}

function getSolarIntensity(hour: number): number {
  return Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
}

export function estimateLocationAirQuality(
  baseline: AirQualityMeasurement,
  latitude: number,
  longitude: number,
  selectedHour: number
): LocationAirQualityEstimate {
  const profile = getLocationTrafficProfile(latitude, longitude);
  const baselineHour = Number(baseline.time.slice(11, 13));
  const referenceHour = Number.isFinite(baselineHour) ? baselineHour : selectedHour;
  const trafficChange = getTrafficIntensity(selectedHour) - getTrafficIntensity(referenceHour);
  const zoneCurveChange = profile.zone
    ? getZoneIcaAtHour(profile.zone, selectedHour) - getZoneIcaAtHour(profile.zone, referenceHour)
    : trafficChange * 32;
  const spatialAqiChange = profile.zone && baseline.us_aqi !== null
    ? (profile.zone.baseIca - baseline.us_aqi) * profile.spatialWeight
    : 0;
  const spatialPollutantAdjustment = baseline.us_aqi !== null
    ? Math.max(-0.35, Math.min(0.5, spatialAqiChange / Math.max(100, baseline.us_aqi)))
    : 0;
  const hourlyAqiChange = zoneCurveChange * profile.weight * 0.85;
  const estimatedAqi = baseline.us_aqi === null
    ? null
    : Math.min(500, Math.max(0, baseline.us_aqi + spatialAqiChange + hourlyAqiChange));
  const trafficAdjustment = trafficChange * profile.weight;
  const daylightChange = getSolarIntensity(selectedHour) - getSolarIntensity(referenceHour);
  const locationTraffic = getTrafficIntensity(selectedHour) * profile.weight;

  return {
    reading: {
      ...baseline,
      pm2_5: scalePollutant(baseline.pm2_5, 1 + spatialPollutantAdjustment * 0.45 + trafficAdjustment * 0.22),
      pm10: scalePollutant(baseline.pm10, 1 + spatialPollutantAdjustment * 0.35 + trafficAdjustment * 0.18),
      nitrogen_dioxide: scalePollutant(baseline.nitrogen_dioxide, 1 + spatialPollutantAdjustment * 0.3 + trafficAdjustment * 0.35),
      carbon_monoxide: scalePollutant(baseline.carbon_monoxide, 1 + spatialPollutantAdjustment * 0.25 + trafficAdjustment * 0.3),
      sulphur_dioxide: scalePollutant(baseline.sulphur_dioxide, 1 + spatialPollutantAdjustment * 0.15 + trafficAdjustment * 0.08),
      ozone: scalePollutant(baseline.ozone, 1 - spatialPollutantAdjustment * 0.1 + daylightChange * 0.25 - trafficAdjustment * 0.08),
      us_aqi: estimatedAqi
    },
    trafficLevel: locationTraffic < 0.25 ? 'bajo' : locationTraffic < 0.55 ? 'moderado' : 'alto',
    trafficProfile: profile.label
  };
}
