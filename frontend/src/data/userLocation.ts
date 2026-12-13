/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

export const USER_LOCATION_ID = 'USER_LOCATION';

export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

function getLocationFromPosition(position: GeolocationPosition): UserLocation {
  const { latitude, longitude, accuracy } = position.coords;
  if (
    !Number.isFinite(latitude)
    || !Number.isFinite(longitude)
    || !Number.isFinite(accuracy)
    || latitude < -90
    || latitude > 90
    || longitude < -180
    || longitude > 180
  ) {
    throw new Error('El navegador devolvió coordenadas no válidas.');
  }
  return { latitude, longitude, accuracyMeters: accuracy };
}

function getGeolocationError(error: GeolocationPositionError): Error {
  const message = error.code === error.PERMISSION_DENIED
    ? 'No se concedió permiso de ubicación.'
    : error.code === error.POSITION_UNAVAILABLE
      ? 'El dispositivo no pudo determinar la ubicación.'
      : 'La solicitud de ubicación agotó el tiempo de espera.';
  return new Error(message);
}

export function requestBrowserLocation(): Promise<UserLocation> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error('Este navegador no ofrece geolocalización.'));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        try {
          resolve(getLocationFromPosition(position));
        } catch (error) {
          reject(error);
        }
      },
      (error) => reject(getGeolocationError(error)),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}

export function watchBrowserLocation(
  onLocation: (location: UserLocation) => void,
  onError: (error: Error) => void
): number {
  if (!navigator.geolocation) {
    throw new Error('Este navegador no ofrece geolocalización.');
  }

  return navigator.geolocation.watchPosition(
    (position) => {
      try {
        onLocation(getLocationFromPosition(position));
      } catch (error) {
        onError(error instanceof Error ? error : new Error('No se pudo leer la ubicación.'));
      }
    },
    (error) => onError(getGeolocationError(error)),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
  );
}

export function stopWatchingBrowserLocation(watchId: number): void {
  navigator.geolocation?.clearWatch(watchId);
}
