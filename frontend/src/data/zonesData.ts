/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GeographicZone {
  id: string;
  name: string;
  type: 'localidad' | 'municipio';
  coordinates: [number, number][]; // Lat, Lon polygon points
  center: [number, number];
  baseIca: number;
  trafficWeight?: number;
  hourlyCurve: Record<number, number>; // Hour 0 to 23 -> ICA
  description: string;
  healthAdvice: string;
}

// Delimited polygons currently cover selected areas of Bogotá and Cundinamarca.
export const DELIMITED_ZONES: GeographicZone[] = [
  {
    id: 'suroccidente',
    name: 'Corredor Suroccidente (Kennedy - Bosa)',
    type: 'localidad',
    center: [4.605, -74.16],
    baseIca: 112,
    trafficWeight: 0.95,
    coordinates: [
      [4.640, -74.135],
      [4.625, -74.120],
      [4.580, -74.160],
      [4.590, -74.200],
      [4.630, -74.185],
      [4.640, -74.135]
    ],
    hourlyCurve: {
      0: 65, 3: 58, 6: 88, 7: 122, 8: 115, 9: 102,
      11: 112, 13: 84, 15: 76, 17: 82, 19: 94, 21: 85, 23: 72
    },
    description: 'Eje industrial y de transporte pesado. Acumulación de material particulado por inversión térmica matutina.',
    healthAdvice: 'Uso recomendado de mascarilla N95 para ciclistas y peatones en horas de la mañana.'
  },
  {
    id: 'soacha',
    name: 'Corredor Sur (Soacha - Cazucá)',
    type: 'municipio',
    center: [4.575, -74.22],
    baseIca: 105,
    trafficWeight: 0.9,
    coordinates: [
      [4.595, -74.200],
      [4.575, -74.185],
      [4.545, -74.215],
      [4.555, -74.255],
      [4.585, -74.240],
      [4.595, -74.200]
    ],
    hourlyCurve: {
      0: 60, 3: 55, 6: 82, 7: 114, 8: 108, 9: 98,
      11: 105, 13: 80, 15: 72, 17: 78, 19: 90, 21: 80, 23: 68
    },
    description: 'Entrada sur de Cundinamarca con alta carga vehicular de la Autopista Sur y canteras.',
    healthAdvice: 'Adultos mayores deben evitar caminatas extensas en vías principales hasta las 10:30 AM.'
  },
  {
    id: 'centro-industrial',
    name: 'Eje Central (Puente Aranda - Mártires)',
    type: 'localidad',
    center: [4.625, -74.105],
    baseIca: 89,
    trafficWeight: 0.9,
    coordinates: [
      [4.645, -74.090],
      [4.615, -74.085],
      [4.605, -74.120],
      [4.635, -74.125],
      [4.645, -74.090]
    ],
    hourlyCurve: {
      0: 52, 3: 48, 6: 72, 7: 95, 8: 92, 9: 86,
      11: 89, 13: 68, 15: 62, 17: 74, 19: 82, 21: 72, 23: 58
    },
    description: 'Zona de logística y manufactura central con tráfico comercial fluido.',
    healthAdvice: 'Calidad moderada. Ventilación recomendada a partir de las 13:00 COT.'
  },
  {
    id: 'occidente-aeropuerto',
    name: 'Occidente (Fontibón - Engativá)',
    type: 'localidad',
    center: [4.680, -74.135],
    baseIca: 82,
    trafficWeight: 0.95,
    coordinates: [
      [4.710, -74.105],
      [4.665, -74.100],
      [4.655, -74.165],
      [4.700, -74.175],
      [4.710, -74.105]
    ],
    hourlyCurve: {
      0: 48, 3: 45, 6: 65, 7: 88, 8: 85, 9: 80,
      11: 82, 13: 64, 15: 58, 17: 68, 19: 76, 21: 66, 23: 54
    },
    description: 'Corredor vial de la Calle 13 y complejo de carga de El Dorado.',
    healthAdvice: 'Aceptable para actividades diarias. Evitar ejercicio cerca de arterias de carga pesada.'
  },
  {
    id: 'suba-norte',
    name: 'Suba & Cerros de Suba',
    type: 'localidad',
    center: [4.745, -74.085],
    baseIca: 42,
    trafficWeight: 0.45,
    coordinates: [
      [4.770, -74.060],
      [4.725, -74.065],
      [4.715, -74.115],
      [4.760, -74.125],
      [4.770, -74.060]
    ],
    hourlyCurve: {
      0: 32, 3: 28, 6: 38, 7: 48, 8: 45, 9: 42,
      11: 42, 13: 35, 15: 32, 17: 38, 19: 44, 21: 38, 23: 34
    },
    description: 'Área residencial con ventilación natural de humedales y gradientes de los cerros.',
    healthAdvice: 'Aire favorable y limpio. Excelente para deportes y paseos familiares.'
  },
  {
    id: 'usaquen-oriental',
    name: 'Usaquén & Cerros Orientales',
    type: 'localidad',
    center: [4.710, -74.030],
    baseIca: 46,
    trafficWeight: 0.4,
    coordinates: [
      [4.760, -74.020],
      [4.680, -74.025],
      [4.685, -74.055],
      [4.755, -74.050],
      [4.760, -74.020]
    ],
    hourlyCurve: {
      0: 34, 3: 30, 6: 42, 7: 52, 8: 48, 9: 45,
      11: 46, 13: 38, 15: 35, 17: 42, 19: 48, 21: 40, 23: 36
    },
    description: 'Flancos de los Cerros Orientales con vientos catabáticos limpios.',
    healthAdvice: 'Condiciones óptimas para actividad al aire libre.'
  },
  {
    id: 'sabana-chia-cajica',
    name: 'Cundinamarca Centro (Chía - Cajicá)',
    type: 'municipio',
    center: [4.880, -74.045],
    baseIca: 34,
    trafficWeight: 0.5,
    coordinates: [
      [4.945, -74.015],
      [4.835, -74.030],
      [4.830, -74.090],
      [4.935, -74.080],
      [4.945, -74.015]
    ],
    hourlyCurve: {
      0: 25, 3: 22, 6: 30, 7: 38, 8: 36, 9: 34,
      11: 34, 13: 28, 15: 26, 17: 30, 19: 35, 21: 30, 23: 26
    },
    description: 'Planicie del río Bogotá con brisas continuas y baja densidad de emisiones fijas.',
    healthAdvice: 'Aire puro y seguro en cualquier horario.'
  },
  {
    id: 'zipaquira',
    name: 'Norte Cuenca (Zipaquirá)',
    type: 'municipio',
    center: [5.025, -74.005],
    baseIca: 29,
    trafficWeight: 0.35,
    coordinates: [
      [5.060, -73.980],
      [4.980, -73.990],
      [4.985, -74.040],
      [5.055, -74.030],
      [5.060, -73.980]
    ],
    hourlyCurve: {
      0: 22, 3: 20, 6: 25, 7: 32, 8: 30, 9: 29,
      11: 29, 13: 24, 15: 22, 17: 26, 19: 28, 21: 24, 23: 22
    },
    description: 'Cota norte de la cuenca de Cundinamarca. Mínima concentración de aerosoles antrópicos.',
    healthAdvice: 'Excelente calidad del aire.'
  },
  {
    id: 'sabana-occidente',
    name: 'Cundinamarca Occidente (Mosquera - Funza)',
    type: 'municipio',
    center: [4.715, -74.225],
    baseIca: 74,
    trafficWeight: 0.75,
    coordinates: [
      [4.745, -74.195],
      [4.685, -74.205],
      [4.680, -74.260],
      [4.740, -74.250],
      [4.745, -74.195]
    ],
    hourlyCurve: {
      0: 45, 3: 42, 6: 62, 7: 80, 8: 76, 9: 72,
      11: 74, 13: 58, 15: 52, 17: 62, 19: 70, 21: 60, 23: 50
    },
    description: 'Corredor agroindustrial con dispersión moderada.',
    healthAdvice: 'Condiciones aceptables.'
  }
];

export function isPointInsideZone(
  latitude: number,
  longitude: number,
  zone: GeographicZone
): boolean {
  let inside = false;
  for (let index = 0, previous = zone.coordinates.length - 1; index < zone.coordinates.length; previous = index, index += 1) {
    const [currentLatitude, currentLongitude] = zone.coordinates[index];
    const [previousLatitude, previousLongitude] = zone.coordinates[previous];
    const crossesLatitude = (currentLatitude > latitude) !== (previousLatitude > latitude);
    const crossingLongitude = ((previousLongitude - currentLongitude) * (latitude - currentLatitude))
      / (previousLatitude - currentLatitude) + currentLongitude;
    if (crossesLatitude && longitude < crossingLongitude) inside = !inside;
  }
  return inside;
}

export function getZoneIcaAtHour(zone: GeographicZone, hour: number): number {
  const normalizedHour = ((hour % 24) + 24) % 24;
  const curve = zone.hourlyCurve;
  if (curve[normalizedHour] !== undefined) return curve[normalizedHour];

  const hours = Object.keys(curve).map(Number).sort((a, b) => a - b);
  const previousHour = [...hours].reverse().find((value) => value < normalizedHour) ?? hours[hours.length - 1] - 24;
  const nextHour = hours.find((value) => value > normalizedHour) ?? hours[0] + 24;
  const previousIca = curve[previousHour < 0 ? previousHour + 24 : previousHour];
  const nextIca = curve[nextHour >= 24 ? nextHour - 24 : nextHour];
  const progress = (normalizedHour - previousHour) / (nextHour - previousHour);
  return previousIca + (nextIca - previousIca) * progress;
}

export function getZoneSeverityColor(ica: number): {
  fillColor: string;
  strokeColor: string;
  label: string;
  badgeClass: string;
  levelNum: number;
} {
  if (ica <= 50) {
    return {
      fillColor: '#10B981', // Verde esmeralda
      strokeColor: '#059669',
      label: 'Buena',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800',
      levelNum: 1
    };
  }
  if (ica <= 100) {
    return {
      fillColor: '#F59E0B', // Ámbar / Amarillo
      strokeColor: '#D97706',
      label: 'Aceptable • Moderada',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800',
      levelNum: 2
    };
  }
  if (ica <= 150) {
    return {
      fillColor: '#F97316', // Naranja
      strokeColor: '#EA580C',
      label: 'Dañina p/ Grupos Sensibles',
      badgeClass: 'bg-orange-100 text-orange-950 border-orange-400 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800',
      levelNum: 3
    };
  }
  if (ica <= 200) {
    return {
      fillColor: '#EF4444', // Rojo
      strokeColor: '#DC2626',
      label: 'Dañina para Todos',
      badgeClass: 'bg-red-100 text-red-950 border-red-400 dark:bg-red-950 dark:text-red-300 dark:border-red-800',
      levelNum: 4
    };
  }
  return {
    fillColor: '#8B5CF6', // Púrpura
    strokeColor: '#7C3AED',
    label: 'Muy Dañina / Peligrosa',
    badgeClass: 'bg-purple-100 text-purple-950 border-purple-400 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800',
    levelNum: 5
  };
}
