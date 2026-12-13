/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CitizenAirLevel {
  label: string;
  advice: string;
  color: string;
}

export function getCitizenAirLevel(value: number | null): CitizenAirLevel {
  if (value === null) {
    return {
      label: 'Sin información por ahora',
      advice: 'No pudimos obtener una actualización. Inténtalo de nuevo en un momento.',
      color: 'text-slate-700'
    };
  }

  if (value <= 50) {
    return {
      label: 'Bueno',
      advice: 'Puedes seguir con tus actividades habituales al aire libre.',
      color: 'text-emerald-700'
    };
  }

  if (value <= 100) {
    return {
      label: 'Aceptable',
      advice: 'La mayoría de las personas puede hacer sus actividades normales. Si el aire te molesta, baja el ritmo o busca un lugar cerrado.',
      color: 'text-amber-700'
    };
  }

  if (value <= 150) {
    return {
      label: 'Puede afectar a personas sensibles',
      advice: 'Niños, personas mayores y quienes tengan problemas del corazón o de respiración pueden reducir el ejercicio intenso al aire libre.',
      color: 'text-orange-700'
    };
  }

  if (value <= 200) {
    return {
      label: 'Desfavorable',
      advice: 'Considera hacer menos ejercicio al aire libre. Si tienes síntomas, busca orientación de un profesional de salud.',
      color: 'text-red-700'
    };
  }

  return {
    label: 'Muy desfavorable',
    advice: 'Evita el ejercicio al aire libre y sigue las recomendaciones de las autoridades de salud.',
    color: 'text-purple-800'
  };
}

export function getCitizenAirLevelColor(value: number | null): string {
  if (value === null) return '#64748b';
  if (value <= 50) return '#16a34a';
  if (value <= 100) return '#ca8a04';
  if (value <= 150) return '#ea580c';
  if (value <= 200) return '#dc2626';
  return '#7e22ce';
}
