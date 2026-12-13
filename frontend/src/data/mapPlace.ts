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
}
