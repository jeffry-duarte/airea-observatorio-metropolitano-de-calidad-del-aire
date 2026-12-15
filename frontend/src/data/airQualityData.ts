/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Station {
  id: string;
  name: string;
  zone: string;
  category: 'dc' | 'sabana';
  isSensitive: boolean;
  ica: number;
  icaLabel: 'Buena' | 'Aceptable' | 'Moderada' | 'Dañina p/ Grupos Sensibles' | 'Dañina' | 'Muy Dañina';
  pm25: number;
  pm10: number;
  co: number;
  o3: number;
  so2: number;
  no2: number;
  elevation: number;
  syncTime: string;
  lat: number;
  lon: number;
  description: string;
  citizenAdvice: string;
  trend: string;
  sparkline: number[];
}

export interface Corridor {
  name: string;
  coverage: string;
  ica: number;
  pm25: number;
  trend: string;
  trendDirection: 'up' | 'flat' | 'down';
  stationId: string;
  description: string;
}

export interface EmissionSource {
  id: string;
  name: string;
  percentage: number;
  color: string;
  subtitle: string;
  description: string;
  reductionTip: string;
}

export interface HealthGuideline {
  id: string;
  group: string;
  tag: string;
  iconName: string;
  summary: string;
  rules: string[];
  citizenNote: string;
}

export const STATIONS_DATA: Station[] = [
  {
    id: 'RMCAB-BOG-16',
    name: 'Carvajal - Sevillana',
    zone: 'Kennedy • Eje Industrial Sur / Autopista Sur',
    category: 'dc',
    isSensitive: true,
    ica: 112,
    icaLabel: 'Dañina p/ Grupos Sensibles',
    pm25: 41.2,
    pm10: 68.4,
    co: 2.8,
    o3: 18.1,
    so2: 9.4,
    no2: 32.5,
    elevation: 2560,
    syncTime: 'Hace 1 min',
    lat: 4.5958,
    lon: -74.1489,
    description: 'Nodo en corredor de alta densidad de carga pesada e industrias manufactureras. Inversión térmica matutina pronunciada.',
    citizenAdvice: 'Se recomienda usar tapabocas N95/KN95 si vas en bicicleta o caminando. Evita trotar cerca a la Autopista Sur esta mañana.',
    trend: '+4.2%',
    sparkline: [32, 34, 38, 45, 58, 52, 44, 41]
  },
  {
    id: 'CAR-SOA-02',
    name: 'Soacha Centro',
    zone: 'Corredor Sur • Autopista Sur, Soacha',
    category: 'sabana',
    isSensitive: true,
    ica: 105,
    icaLabel: 'Dañina p/ Grupos Sensibles',
    pm25: 38.7,
    pm10: 62.1,
    co: 2.4,
    o3: 14.6,
    so2: 7.8,
    no2: 29.8,
    elevation: 2565,
    syncTime: 'Hace 3 min',
    lat: 4.5802,
    lon: -74.2169,
    description: 'Entrada suroccidental de Cundinamarca. Flujo continuo intermunicipal y sedimentación por vientos alisios retenidos.',
    citizenAdvice: 'Personas de la tercera edad y niños deben limitar juegos intensos al aire libre hasta las 11:00 AM.',
    trend: '+3.1%',
    sparkline: [30, 31, 35, 42, 51, 48, 42, 39]
  },
  {
    id: 'RMCAB-BOG-09',
    name: 'Kennedy Central',
    zone: 'Techotiba • Localidad Kennedy, Bogotá D.C.',
    category: 'dc',
    isSensitive: false,
    ica: 98,
    icaLabel: 'Moderada',
    pm25: 34.9,
    pm10: 55.8,
    co: 1.9,
    o3: 22.5,
    so2: 5.1,
    no2: 27.2,
    elevation: 2550,
    syncTime: 'Hace 2 min',
    lat: 4.6253,
    lon: -74.1539,
    description: 'Estación de fondo urbano densamente poblado en Kennedy. Resuspensión vial por transporte colectivo y comercio.',
    citizenAdvice: 'Calidad del aire aceptable para la mayoría. Si tienes asma o rinitis, lleva tu inhalador por precaución.',
    trend: '±0.3%',
    sparkline: [28, 29, 32, 39, 44, 40, 36, 35]
  },
  {
    id: 'RMCAB-BOG-04',
    name: 'Puente Aranda',
    zone: 'Eje Industrial • Puente Aranda, Bogotá D.C.',
    category: 'dc',
    isSensitive: false,
    ica: 89,
    icaLabel: 'Moderada',
    pm25: 30.5,
    pm10: 49.2,
    co: 1.6,
    o3: 24.0,
    so2: 4.7,
    no2: 25.1,
    elevation: 2575,
    syncTime: 'Hace 5 min',
    lat: 4.6318,
    lon: -74.1175,
    description: 'Zona de actividad mixta manufacturera y logística central de la capital con tráfico de vehículos medianos.',
    citizenAdvice: 'Condiciones moderadas. Ventilación en interiores preferiblemente en la tarde a partir de la 1:00 PM.',
    trend: '±0.3%',
    sparkline: [25, 26, 29, 36, 38, 35, 32, 31]
  },
  {
    id: 'RMCAB-BOG-11',
    name: 'Fontibón',
    zone: 'Corredor Calle 13 • Aeropuerto El Dorado',
    category: 'dc',
    isSensitive: false,
    ica: 85,
    icaLabel: 'Moderada',
    pm25: 28.6,
    pm10: 46.3,
    co: 1.5,
    o3: 26.2,
    so2: 4.2,
    no2: 24.0,
    elevation: 2548,
    syncTime: 'Hace 2 min',
    lat: 4.6728,
    lon: -74.1436,
    description: 'Corredor troncal de acceso occidente por Calle 13 e inmediaciones del complejo aeronáutico de El Dorado.',
    citizenAdvice: 'Vías como la Calle 13 concentran polvo. Opta por rutas alternas arboladas para caminar.',
    trend: '+1.5%',
    sparkline: [22, 24, 27, 33, 35, 32, 29, 29]
  },
  {
    id: 'RMCAB-BOG-08',
    name: 'Suba Compartir',
    zone: 'Suba Norte • Cerros de Suba, Bogotá D.C.',
    category: 'dc',
    isSensitive: false,
    ica: 42,
    icaLabel: 'Buena',
    pm25: 10.8,
    pm10: 22.1,
    co: 0.8,
    o3: 31.2,
    so2: 2.1,
    no2: 14.3,
    elevation: 2610,
    syncTime: 'Hace 1 min',
    lat: 4.7431,
    lon: -74.0883,
    description: 'Zona residencial del noroccidente con buena ventilación por gradiente térmico de los Cerros de Suba y humedal La Conejera.',
    citizenAdvice: 'Excelente momento para caminar, hacer ejercicio o pasear en bicicleta con niños al aire libre.',
    trend: '-2.1%',
    sparkline: [15, 14, 12, 13, 14, 12, 11, 11]
  },
  {
    id: 'RMCAB-BOG-01',
    name: 'Guaymaral',
    zone: 'Borde Norte • Torca - Guaymaral, Usaquén',
    category: 'dc',
    isSensitive: false,
    ica: 38,
    icaLabel: 'Buena',
    pm25: 9.2,
    pm10: 19.4,
    co: 0.6,
    o3: 35.0,
    so2: 1.8,
    no2: 12.0,
    elevation: 2555,
    syncTime: 'Hace 4 min',
    lat: 4.7836,
    lon: -74.0436,
    description: 'Reserva forestal y corredor de entrada al norte de Cundinamarca con bajas emisiones fijas.',
    citizenAdvice: 'El aire es fresco y limpio. Ideal para actividades físicas y recreativas.',
    trend: '-1.5%',
    sparkline: [12, 11, 10, 10, 11, 10, 9, 9]
  },
  {
    id: 'CAR-CHI-05',
    name: 'Chía - Río Bogotá',
    zone: 'Cundinamarca Centro • Humedal La Valvanera, Chía',
    category: 'sabana',
    isSensitive: false,
    ica: 34,
    icaLabel: 'Buena',
    pm25: 8.1,
    pm10: 16.5,
    co: 0.5,
    o3: 38.4,
    so2: 1.2,
    no2: 9.8,
    elevation: 2562,
    syncTime: 'Hace 2 min',
    lat: 4.8614,
    lon: -74.0583,
    description: 'Estación de la cuenca media del Río Bogotá. Influencia de brisas de la planicie de Cundinamarca.',
    citizenAdvice: 'Condiciones óptimas de aire puro. Excelente para ventilar viviendas y hacer deporte.',
    trend: '-2.1%',
    sparkline: [10, 9, 8, 9, 10, 9, 8, 8]
  },
  {
    id: 'CAR-ZIP-01',
    name: 'Zipaquirá Salinas',
    zone: 'Norte Cuenca • Parque Salinas, Zipaquirá',
    category: 'sabana',
    isSensitive: false,
    ica: 29,
    icaLabel: 'Buena',
    pm25: 6.4,
    pm10: 14.0,
    co: 0.4,
    o3: 42.1,
    so2: 1.0,
    no2: 8.4,
    elevation: 2650,
    syncTime: 'Hace 6 min',
    lat: 5.0231,
    lon: -74.0039,
    description: 'Estación de referencia de aire limpio en la estribación norte de la cuenca de Cundinamarca.',
    citizenAdvice: 'Calidad del aire impecable. Respira con total tranquilidad.',
    trend: '-0.8%',
    sparkline: [8, 8, 7, 7, 8, 7, 6, 6]
  },
  {
    id: 'CAR-CAJ-03',
    name: 'Cajicá Centro',
    zone: 'Cundinamarca Centro • Municipio Cajicá',
    category: 'sabana',
    isSensitive: false,
    ica: 36,
    icaLabel: 'Buena',
    pm25: 8.9,
    pm10: 17.8,
    co: 0.5,
    o3: 36.2,
    so2: 1.4,
    no2: 11.2,
    elevation: 2558,
    syncTime: 'Hace 3 min',
    lat: 4.9194,
    lon: -74.0272,
    description: 'Entorno semiurbano y agrícola con excelente dispersión por brisas del altiplano.',
    citizenAdvice: 'Condición saludable y limpia para paseos y práctica deportiva.',
    trend: '-1.1%',
    sparkline: [11, 10, 9, 10, 11, 10, 9, 9]
  },
  {
    id: 'RMCAB-BOG-03',
    name: 'Usaquén',
    zone: 'Nororiente • Carrera Séptima / Calle 116',
    category: 'dc',
    isSensitive: false,
    ica: 46,
    icaLabel: 'Buena',
    pm25: 11.5,
    pm10: 23.8,
    co: 0.9,
    o3: 30.5,
    so2: 2.3,
    no2: 16.4,
    elevation: 2620,
    syncTime: 'Hace 2 min',
    lat: 4.6931,
    lon: -74.0321,
    description: 'Proximidad a los Cerros Orientales, favorecida por vientos limpios descendentes.',
    citizenAdvice: 'Calidad favorable. Excelente para correr o caminar en parques locales.',
    trend: '±0.3%',
    sparkline: [14, 13, 12, 14, 15, 13, 12, 12]
  },
  {
    id: 'RMCAB-BOG-07',
    name: 'Parque Simón Bolívar',
    zone: 'Centro Geográfico • Pulmón Verde de Bogotá',
    category: 'dc',
    isSensitive: false,
    ica: 55,
    icaLabel: 'Moderada',
    pm25: 14.8,
    pm10: 28.4,
    co: 1.1,
    o3: 32.1,
    so2: 2.8,
    no2: 19.5,
    elevation: 2570,
    syncTime: 'Hace 1 min',
    lat: 4.6583,
    lon: -74.0933,
    description: 'Estación de fondo dentro del principal parque metropolitano. Efecto amortiguador por dosel arbóreo.',
    citizenAdvice: 'El parque ofrece aire más fresco que las avenidas circundantes. Buen lugar para ejercitarse.',
    trend: '±0.3%',
    sparkline: [16, 17, 18, 20, 21, 18, 16, 15]
  },
  {
    id: 'RMCAB-BOG-12',
    name: 'Tunjuelito',
    zone: 'Sur • Cuenca del Río Tunjuelo',
    category: 'dc',
    isSensitive: false,
    ica: 92,
    icaLabel: 'Moderada',
    pm25: 31.9,
    pm10: 51.6,
    co: 1.8,
    o3: 19.3,
    so2: 5.4,
    no2: 26.5,
    elevation: 2565,
    syncTime: 'Hace 4 min',
    lat: 4.5756,
    lon: -74.1364,
    description: 'Zona de topografía encajonada en el sur capitalino con atrapamiento matutino de aerosoles.',
    citizenAdvice: 'Cuidado al hacer ejercicio temprano en la mañana. Mejor esperar al mediodía.',
    trend: '+2.1%',
    sparkline: [26, 28, 31, 38, 42, 37, 33, 32]
  },
  {
    id: 'CAR-MOS-04',
    name: 'Mosquera Industrial',
    zone: 'Cundinamarca Occidente • Vía Mosquera - Funza',
    category: 'sabana',
    isSensitive: false,
    ica: 74,
    icaLabel: 'Moderada',
    pm25: 23.4,
    pm10: 42.1,
    co: 1.3,
    o3: 27.6,
    so2: 3.9,
    no2: 21.0,
    elevation: 2545,
    syncTime: 'Hace 5 min',
    lat: 4.7061,
    lon: -74.2302,
    description: 'Corredor agroindustrial y logístico del occidente con vientos moderados.',
    citizenAdvice: 'Nivel aceptable para la rutina diaria.',
    trend: '±0.3%',
    sparkline: [20, 21, 23, 27, 29, 26, 24, 23]
  }
];

export const CORRIDORS_DATA: Corridor[] = [
  {
    name: 'Eje Suroccidental',
    coverage: 'Carvajal • Sevillana • Soacha Centro',
    ica: 112,
    pm25: 39.4,
    trend: '+4.2%',
    trendDirection: 'up',
    stationId: 'RMCAB-BOG-16',
    description: 'Retención de material particulado por barrera geográfica y alta circulación de carga pesada.'
  },
  {
    name: 'Eje Central',
    coverage: 'Puente Aranda • Fontibón • Kennedy',
    ica: 89,
    pm25: 27.1,
    trend: '±0.3%',
    trendDirection: 'flat',
    stationId: 'RMCAB-BOG-04',
    description: 'Condiciones de estabilidad moderada en la llanura aluvial con transición fluida.'
  },
  {
    name: 'Eje Norte de Cundinamarca',
    coverage: 'Suba • Guaymaral • Chía • Cajicá',
    ica: 38,
    pm25: 9.6,
    trend: '-2.1%',
    trendDirection: 'down',
    stationId: 'RMCAB-BOG-08',
    description: 'Alta tasa de ventilación, gradiente térmico favorable y cercanía a humedales y reservas.'
  }
];

export const EMISSION_SOURCES: EmissionSource[] = [
  {
    id: 'diesel',
    name: 'Diésel e Industria de Combustión',
    percentage: 42,
    color: '#000000',
    subtitle: 'Carga pesada (Calle 13 / Autopista Sur) y calderas',
    description: 'Generación directa de hollín ultrafino (Black Carbon) por transporte de carga y calderas industriales.',
    reductionTip: 'Fomentar renovación de flotas a gas/eléctricas y mantenimiento de filtros DPF.'
  },
  {
    id: 'dust',
    name: 'Resuspensión Vial y Polvo Mineral',
    percentage: 28,
    color: '#515f74',
    subtitle: 'Vías sin pavimentar, abrasión de neumáticos y sedimentación',
    description: 'Partículas levantadas repetidamente por el paso vehicular constante en corredores periurbanos.',
    reductionTip: 'Riego con agua tratada en vías industriales y pavimentación prioritaria.'
  },
  {
    id: 'vehicles',
    name: 'Tráfico Vehicular Mixto (Gasolina / Gas)',
    percentage: 16,
    color: '#76777d',
    subtitle: 'Flota particular, motocicletas de 4T e interurbanos livianos',
    description: 'Emisiones secundarias de hidrocarburos no quemados y óxidos de nitrógeno por paradas constantes.',
    reductionTip: 'Uso de transporte público, bicicleta o compartir trayectos.'
  },
  {
    id: 'photochem',
    name: 'Aerosol Secundario Fotoquímico',
    percentage: 14,
    color: '#c6c6cd',
    subtitle: 'Transformación de NOx, SOx y COVs ante radiación UV',
    description: 'Reacciones químicas atmosféricas catalizadas por la intensa radiación solar de gran altitud.',
    reductionTip: 'Evitar solventes y pinturas en horas de máxima insolación.'
  }
];

export const HEALTH_GUIDELINES: HealthGuideline[] = [
  {
    id: 'children',
    group: 'Niños y Entornos Escolares',
    tag: 'POBLACIÓN 0–14 AÑOS',
    iconName: 'Baby',
    summary: 'Ajustar la actividad al aire libre según el AQI y los avisos oficiales; priorizar espacios interiores cuando la calidad del aire sea desfavorable.',
    rules: [
      'Si el AQI local supera 100 o hay una alerta oficial, reducir la actividad intensa al aire libre y seguir el protocolo escolar.',
      'Si el pronóstico local indica condiciones desfavorables, considerar actividades en espacios interiores.',
      'Si aparecen síntomas respiratorios, detener la actividad y seguir las indicaciones del cuidador o profesional de salud.'
    ],
    citizenNote: 'Las condiciones cambian durante el día; consulta el AQI local y los avisos oficiales antes de planear actividades al aire libre.'
  },
  {
    id: 'elderly',
    group: 'Adultos Mayores y Pacientes EPOC',
    tag: 'GRUPO SENSIBLE',
    iconName: 'HeartPulse',
    summary: 'Personas mayores y quienes tienen EPOC pueden ser más sensibles; ajustar la exposición al aire libre según el AQI local y los avisos oficiales.',
    rules: [
      'Si el AQI local supera 100, considerar reducir o reprogramar la actividad intensa al aire libre.',
      'Ventilar el hogar cuando los avisos locales indiquen mejores condiciones exteriores; no hay un horario fijo para todos los días.',
      'Seguir el plan acordado con el profesional de salud y buscar atención si los síntomas empeoran o son intensos.'
    ],
    citizenNote: 'Las condiciones cambian; usa los datos locales y los avisos vigentes, no un horario fijo.'
  },
  {
    id: 'cardio',
    group: 'Cardiopatías y Asma',
    tag: 'CONDICIÓN CRÓNICA',
    iconName: 'ShieldAlert',
    summary: 'Si tienes asma o una cardiopatía, sigue tu plan de atención y atiende los avisos locales; el AQI no sustituye una valoración clínica.',
    rules: [
      'Usar los medicamentos prescritos según el plan del profesional; no cambiar dosis por una estimación del AQI.',
      'Si el AQI local supera 100 o hay una alerta oficial, reducir la exposición y el esfuerzo intenso al aire libre.',
      'Buscar atención médica inmediata ante dificultad intensa para respirar u otros síntomas graves.'
    ],
    citizenNote: 'AIREA ofrece estimaciones ambientales, no diagnósticos; ante síntomas graves, contacta los servicios de salud.'
  }
];

export function getIcaSeverity(ica: number): {
  category: string;
  badgeBg: string;
  badgeText: string;
  borderClass: string;
  iconShape: 'circle' | 'square' | 'triangle' | 'octagon';
  citizenText: string;
} {
  if (ica <= 50) {
    return {
      category: 'Buena',
      badgeBg: 'bg-emerald-950 text-white',
      badgeText: 'text-white',
      borderClass: 'border-emerald-700',
      iconShape: 'circle',
      citizenText: 'Aire limpio y puro. Excelente para salir a disfrutar.'
    };
  }
  if (ica <= 100) {
    return {
      category: 'Aceptable • Moderada',
      badgeBg: 'bg-neutral-900 text-white',
      badgeText: 'text-white',
      borderClass: 'border-neutral-700',
      iconShape: 'square',
      citizenText: 'Calidad normal para Bogotá. Sin riesgos para la mayoría de personas.'
    };
  }
  if (ica <= 150) {
    return {
      category: 'Dañina p/ Grupos Sensibles',
      badgeBg: 'bg-amber-950 text-amber-200 border border-amber-600',
      badgeText: 'text-amber-200',
      borderClass: 'border-amber-700',
      iconShape: 'triangle',
      citizenText: 'Cuidado si sufres de asma, rinitis o si sales con niños y abuelitos.'
    };
  }
  if (ica <= 200) {
    return {
      category: 'Dañina para Todos',
      badgeBg: 'bg-rose-950 text-rose-200 border border-rose-600',
      badgeText: 'text-rose-200',
      borderClass: 'border-rose-700',
      iconShape: 'octagon',
      citizenText: 'Aire cargado. Usa tapabocas N95 y evita ejercicio al aire libre.'
    };
  }
  return {
    category: 'Muy Dañina / Peligrosa',
    badgeBg: 'bg-purple-950 text-purple-200 border border-purple-600',
    badgeText: 'text-purple-200',
    borderClass: 'border-purple-700',
    iconShape: 'octagon',
    citizenText: 'Alerta ambiental. Permanece en interiores con ventanas cerradas.'
  };
}
