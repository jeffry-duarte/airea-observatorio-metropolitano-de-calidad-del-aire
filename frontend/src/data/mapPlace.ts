/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MapPlace {
  latitude: number;
  longitude: number;
  displayName: string;
  type: string;
}

export interface AssistantMapSelection {
  place: MapPlace;
  requestId: number;
  modelTime?: string;
}

export function getModelHour(modelTime: string | undefined): number | null {
  const match = modelTime?.match(/^\d{4}-\d{2}-\d{2}T(\d{2}):\d{2}$/);
  if (!match) return null;
  const hour = Number(match[1]);
  return hour <= 23 ? hour : null;
}
