/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api';
import { ChevronDown, LoaderCircle, MapPin, Send, X } from 'lucide-react';
import { stopWatchingBrowserLocation, watchBrowserLocation } from '../data/userLocation';
import type { UserLocation } from '../data/userLocation';
import { fetchCurrentAirReadings, getUsAqiCategory } from '../data/liveAirQuality';
import type { MapPlace } from '../data/mapPlace';
import { getAirQualityPlaceQuery, getMapPlaceQuery, isMapPlaceRequest, searchPlaces } from '../data/placeSearch';
import { useLanguage } from '../i18n';

interface ChatEntry {
  role: 'user' | 'assistant';
  content: string;
  mapQuery?: string;
  mapPlaces?: MapPlace[];
  mapSearchError?: string;
}

interface AirQualityContext {
  placeName: string;
  time: string;
  usAqi: number | null;
  pm25: number | null;
}

interface PlaceSearchResult {
  mapPlaces: MapPlace[];
  mapSearchError?: string;
}

function airQualityCategory(value: number, language: 'es' | 'en'): string {
  if (language === 'es') return getUsAqiCategory(value);
  if (value <= 50) return 'Good';
  if (value <= 100) return 'Moderate';
  if (value <= 150) return 'Unhealthy for sensitive groups';
  if (value <= 200) return 'Unhealthy';
  if (value <= 300) return 'Very unhealthy';
  return 'Hazardous';
}

function formatAirQualityEstimate(
  context: AirQualityContext,
  language: 'es' | 'en'
): string {
  const aqi = context.usAqi === null
    ? language === 'en' ? 'unavailable' : 'no disponible'
    : `${Math.round(context.usAqi)} (${airQualityCategory(context.usAqi, language)})`;
  const pm25 = context.pm25 === null
    ? language === 'en' ? 'unavailable' : 'no disponible'
    : `${context.pm25.toFixed(1)} µg/m³`;
  const time = context.time.replace('T', ' ');
  return language === 'en'
    ? `Current estimate for ${context.placeName}: US AQI ${aqi}; PM2.5 ${pm25}. Model time: ${time} (Bogotá time). This is an Open-Meteo/CAMS estimate, not a direct station measurement.`
    : `Estimación actual para ${context.placeName}: US AQI ${aqi}; PM2.5 ${pm25}. Hora del modelo: ${time} (hora de Bogotá). Es una estimación de Open-Meteo/CAMS, no una medición directa de una estación.`;
}

interface AssistantWidgetProps {
  canUseUserLocation: boolean;
  onLocatePlace: (place: MapPlace) => number;
  onUpdateMapModelTime: (requestId: number, modelTime: string) => void;
  theme: 'light' | 'dark';
  avoidMobileNavigation?: boolean;
}

export const AssistantWidget: React.FC<AssistantWidgetProps> = ({
  canUseUserLocation,
  onLocatePlace,
  onUpdateMapModelTime,
  theme,
  avoidMobileNavigation = false
}) => {
  const { t, language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [assistantProvider, setAssistantProvider] = useState<{ provider: string | null; model: string | null } | null>(null);
  const [statusError, setStatusError] = useState('');
  const [statusRetryCount, setStatusRetryCount] = useState(0);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: 'assistant',
      content: language === 'en'
        ? 'Hello. What would you like to know about air quality, the map, or an area in Bogotá and Cundinamarca? I can explain a reading, show you how to use the map, or help find a place.'
        : 'Hola. ¿Qué necesitas saber sobre el aire, el mapa o una zona de Bogotá y Cundinamarca? Puedo explicarte una lectura, cómo usar el mapa o buscar un lugar.'
    }
  ]);
  const [input, setInput] = useState('');
  const [gpsLocation, setGpsLocation] = useState<UserLocation | null>(null);
  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const locationWatchIdRef = useRef<number | null>(null);

  useEffect(() => {
    setMessages((current) => current.length === 1 && current[0].role === 'assistant'
      ? [{
        role: 'assistant',
        content: language === 'en'
          ? 'Hello. What would you like to know about air quality, the map, or an area in Bogotá and Cundinamarca? I can explain a reading, show you how to use the map, or help find a place.'
          : 'Hola. ¿Qué necesitas saber sobre el aire, el mapa o una zona de Bogotá y Cundinamarca? Puedo explicarte una lectura, cómo usar el mapa o buscar un lugar.'
      }]
      : current);
  }, [language]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => () => {
    if (locationWatchIdRef.current !== null) {
      stopWatchingBrowserLocation(locationWatchIdRef.current);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsConfigured(null);
    setStatusError('');
    void apiFetch('/api/assistant/status', {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })
      .then(async (response) => {
        const result = await response.json() as {
          configured?: boolean;
          provider?: string | null;
          model?: string | null;
          error?: string;
        };
        if (!response.ok) throw new Error(result.error || 'No se pudo consultar el asistente.');
        return {
          configured: result.configured === true,
          provider: result.provider ?? null,
          model: result.model ?? null
        };
      })
      .then((status) => {
        if (active) {
          setIsConfigured(status.configured);
          setAssistantProvider({ provider: status.provider, model: status.model });
        }
      })
      .catch(() => {
        if (active) setStatusError('No se pudo verificar la conexión del asistente. Revisa que la API esté disponible e inténtalo de nuevo.');
      });
    return () => { active = false; };
  }, [isOpen, statusRetryCount]);

  const retryAssistantStatus = () => {
    setStatusRetryCount((count) => count + 1);
  };

  const stopLiveLocation = () => {
    if (locationWatchIdRef.current !== null) {
      stopWatchingBrowserLocation(locationWatchIdRef.current);
      locationWatchIdRef.current = null;
    }
    setIsLiveTracking(false);
    setGpsLocation(null);
  };

  useEffect(() => {
    if (!canUseUserLocation) stopLiveLocation();
  }, [canUseUserLocation]);

  const startLiveLocation = () => {
    if (!canUseUserLocation) return;
    setError('');
    try {
      setGpsLocation(null);
      locationWatchIdRef.current = watchBrowserLocation(
        (location) => {
          setGpsLocation(location);
          setError('');
        },
        (locationError) => {
          stopLiveLocation();
          setError(t(locationError.message));
        }
      );
      setIsLiveTracking(true);
    } catch (locationError) {
      setError(t(locationError instanceof Error ? locationError.message : 'No se pudo iniciar el GPS.'));
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || isSending) return;
    if (isLiveTracking && !gpsLocation) {
      setError('Esperando la primera ubicación GPS. Inténtalo de nuevo en unos segundos.');
      return;
    }
    const userMessage: ChatEntry = { role: 'user', content };
    const nextMessages = [...messages, userMessage];
    setMessages((current) => [
      ...current.filter((message) => !message.mapPlaces?.length),
      userMessage
    ]);
    setInput('');
    setError('');
    setIsSending(true);

    try {
      const airQualityPlaceQuery = getAirQualityPlaceQuery(content);
      const placeQuery = airQualityPlaceQuery ?? getMapPlaceQuery(content);
      const needsPlaceClarification = isMapPlaceRequest(content) && !placeQuery;
      const placeSearchPromise = placeQuery
        ? searchPlaces(placeQuery, { signal: AbortSignal.timeout(10000), language })
          .then((mapPlaces) => ({
            mapPlaces,
            mapSearchError: mapPlaces.length
              ? undefined
              : language === 'en'
                ? 'No matching places found in Colombia. Try a municipality name or a more complete address.'
                : 'No encontré coincidencias en Colombia. Prueba con el nombre del municipio o una dirección más completa.'
          }))
          .catch((searchError: unknown) => ({
            mapPlaces: [],
            mapSearchError: searchError instanceof Error
              ? searchError.message
              : t('No se pudo buscar el lugar en este momento.')
          }))
        : Promise.resolve(null);
      let placeSearch: PlaceSearchResult | null = null;
      let airQualityContext: AirQualityContext | null = null;

      if (airQualityPlaceQuery) {
        placeSearch = await placeSearchPromise;
        const place = placeSearch?.mapPlaces[0];
        if (!place) {
          const searchDetail = placeSearch?.mapSearchError;
          setMessages((current) => [...current, {
            role: 'assistant',
            content: language === 'en'
              ? `I couldn't find air-quality data for "${airQualityPlaceQuery}" in AIREA's coverage area (Bogotá and Cundinamarca).${searchDetail ? ` ${searchDetail}` : ''}`
              : `No encontré datos de calidad del aire para "${airQualityPlaceQuery}" dentro de la cobertura de AIREA (Bogotá y Cundinamarca).${searchDetail ? ` ${searchDetail}` : ''}`
          }]);
          return;
        }

        const mapRequestId = onLocatePlace(place);
        try {
          const readings = await fetchCurrentAirReadings([{
            id: 'assistant-place',
            lat: place.latitude,
            lon: place.longitude
          }]);
          const reading = readings['assistant-place'];
          if (!reading) throw new Error(t('No hay una lectura disponible para este lugar.'));
          onUpdateMapModelTime(mapRequestId, reading.time);
          airQualityContext = {
            placeName: place.displayName,
            time: reading.time,
            usAqi: reading.us_aqi,
            pm25: reading.pm2_5
          };
        } catch (readingError) {
          const detail = readingError instanceof Error ? readingError.message : '';
          setMessages((current) => [...current, {
            role: 'assistant',
            content: language === 'en'
              ? `I found ${place.displayName} and opened it on the map, but couldn't load its current air estimate.${detail ? ` ${detail}` : ''}`
              : `Encontré ${place.displayName} y abrí el mapa en ese punto, pero no pude cargar su estimación actual.${detail ? ` ${detail}` : ''}`
          }]);
          return;
        }
      }

      if (placeQuery && isConfigured !== true && !airQualityPlaceQuery) {
        placeSearch = await placeSearchPromise;
        setMessages((current) => [...current, {
          role: 'assistant',
          content: placeSearch?.mapPlaces.length
            ? t('Encontré estas coincidencias. Elige el lugar exacto para abrirlo en el mapa.')
            : t('No encontré coincidencias con esa búsqueda.'),
          mapQuery: placeQuery,
          ...(placeSearch ?? {})
        }]);
        if (placeSearch?.mapSearchError) {
          setError(placeSearch.mapSearchError);
        }
        setIsSending(false);
        return;
      }
      let answer: string;
      try {
        const response = await apiFetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            messages: nextMessages.slice(-10),
            language,
            location: canUseUserLocation && isLiveTracking && gpsLocation
              ? { latitude: gpsLocation.latitude, longitude: gpsLocation.longitude }
              : null,
            airQualityContext
          }),
          signal: AbortSignal.timeout(20000)
        });
        const result = await response.json() as { answer?: string; error?: string; detail?: string };
        if (!response.ok || !result.answer) {
          throw new Error(result.error || result.detail || 'El asistente no pudo responder. Inténtalo de nuevo.');
        }
        answer = result.answer;
      } catch (requestError) {
        if (airQualityContext) {
          const context = airQualityContext;
          const detail = requestError instanceof Error ? requestError.message : '';
          setMessages((current) => [...current, {
            role: 'assistant',
            content: language === 'en'
              ? `Gemini couldn't respond, so here is the available estimate:\n\n${formatAirQualityEstimate(context, language)}`
              : `Gemini no pudo responder; estos son los datos disponibles:\n\n${formatAirQualityEstimate(context, language)}${detail ? `\n\n${detail}` : ''}`
          }]);
          return;
        }
        placeSearch = placeSearch ?? await placeSearchPromise;
        if (!placeQuery || !placeSearch?.mapPlaces.length) throw requestError;
        const assistantError = requestError instanceof Error
          ? requestError.message
          : 'El asistente no pudo responder en este momento.';
        setMessages((current) => [...current, {
          role: 'assistant',
          content: t('No pude generar una respuesta ahora, pero encontré estas coincidencias. Elige el lugar exacto para abrirlo en el mapa:'),
          mapQuery: placeQuery,
          ...placeSearch
        }]);
        setError(assistantError);
        return;
      }
      placeSearch = placeSearch ?? await placeSearchPromise;
      setMessages((current) => [...current, {
        role: 'assistant',
        content: answer,
        ...(!airQualityPlaceQuery && placeSearch?.mapPlaces.length ? { mapQuery: placeQuery ?? undefined } : {}),
        ...(!airQualityPlaceQuery ? placeSearch ?? {} : {}),
        ...(needsPlaceClarification
          ? { mapSearchError: t('Para buscarlo en el mapa, dime el nombre concreto del sitio, municipio o dirección.') }
          : {})
      }]);
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message !== userMessage));
      setInput(content);
      setError(requestError instanceof Error ? requestError.message : 'No se pudo conectar con el asistente.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className={`fixed right-4 z-[60] flex flex-col items-end gap-3 sm:right-6 ${
      avoidMobileNavigation
        ? 'bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] md:bottom-6'
        : 'bottom-5 sm:bottom-6'
    }`}>
      {isOpen && (
        <section
          className="flex h-[min(34rem,calc(100dvh-7rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          aria-label={t('Asistente de AIREA')}
          aria-live="polite"
        >
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={theme === 'light' ? '/airea-logo-light.svg' : '/airea-logo.svg'}
                alt=""
                width="40"
                height="40"
                loading="eager"
                decoding="async"
                className="airea-brand-image h-10 w-10 shrink-0 rounded-lg shadow-sm"
              />
              <div className="min-w-0">
                <h2 className="truncate font-bold text-slate-900 dark:text-white">{t('Asistente AIREA')}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{t('Guía del sitio y calidad del aire')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopLiveLocation();
                setIsOpen(false);
              }}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label={t('Cerrar asistente')}
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-label={t('Conversación')}>
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  message.role === 'user'
                    ? 'ml-auto rounded-br-sm bg-emerald-700 text-white dark:bg-emerald-400 dark:text-slate-950'
                    : 'mr-auto rounded-bl-sm border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                {t(message.content)}
                {message.mapPlaces && message.mapPlaces.length > 0 && (
                  <span className="mt-3 block space-y-2" aria-label={t('Lugares encontrados')}>
                    <span className="block text-xs font-semibold">
                      {t('Resultados para')} «{message.mapQuery}». {t('Elige uno para abrirlo en el mapa:')}
                    </span>
                    {message.mapPlaces.map((place) => (
                      <button
                        key={`${place.latitude}:${place.longitude}:${place.displayName}`}
                        type="button"
                        onClick={() => {
                          onLocatePlace(place);
                          stopLiveLocation();
                          setIsOpen(false);
                        }}
                        className="block min-h-11 w-full rounded-lg border border-emerald-700/30 bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:border-emerald-300/40 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <span className="block font-semibold">{place.displayName}</span>
                        <span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">
                          {place.type} · {t('Abrir mapa y consultar calidad del aire')}
                        </span>
                      </button>
                    ))}
                  </span>
                )}
                {message.mapSearchError && (
                  <span role="status" className="mt-2 block text-xs font-medium text-amber-800 dark:text-amber-300">
                    {message.mapSearchError}
                  </span>
                )}
              </div>
            ))}
            {isSending && (
              <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300" role="status">
                <LoaderCircle className="h-4 w-4 animate-spin" /> {t('Preparando respuesta…')}
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-700">
            {isConfigured && assistantProvider?.provider && (
              <p role="status" className="text-center text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                {t('IA configurada:')} {assistantProvider.provider === 'gemini' ? 'Google Gemini' : 'OpenAI'}
                {assistantProvider.model ? ` · ${assistantProvider.model}` : ''}
              </p>
            )}
            {isConfigured === false && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                <p>{t('La conexión de IA todavía no está configurada. El administrador debe agregar GEMINI_API_KEY al .env del backend y reiniciarlo.')}</p>
                <button type="button" onClick={retryAssistantStatus} className="mt-1 font-semibold underline">
                  {t('Volver a comprobar')}
                </button>
              </div>
            )}
            {statusError && (
              <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-xs leading-relaxed text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
                {statusError}
                <button type="button" onClick={retryAssistantStatus} className="mt-1 block font-semibold underline">
                  {t('Reintentar')}
                </button>
              </div>
            )}
            {error && <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">{error}</p>}
            <form onSubmit={(event) => void sendMessage(event)} className="flex items-end gap-2">
              <label className="sr-only" htmlFor="airea-assistant-message">{t('Escribe tu pregunta')}</label>
              <textarea
                id="airea-assistant-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={1200}
                rows={2}
                placeholder={t('Escribe tu pregunta o busca un lugar')}
                disabled={isSending}
                className="max-h-24 min-h-12 flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 disabled:bg-slate-100 dark:border-slate-600 dark:bg-slate-950 dark:text-white dark:disabled:bg-slate-800"
              />
              <button
                type="submit"
                disabled={
                  isSending
                  || !input.trim()
                }
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300"
                aria-label={t('Enviar pregunta')}
              >
                <Send className="h-4 w-4" />
                <span>{t('Enviar')}</span>
              </button>
            </form>
            <details className="group rounded-xl border border-slate-200 dark:border-slate-700">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-200 dark:hover:bg-slate-800 [&::-webkit-details-marker]:hidden">
                <span>{t('Herramientas y privacidad')}</span>
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-3 border-t border-slate-200 p-3 dark:border-slate-700">
                {canUseUserLocation && (
                  <>
                    <button
                      type="button"
                      onClick={isLiveTracking ? stopLiveLocation : startLiveLocation}
                      className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {isLiveTracking
                        ? <LoaderCircle className="h-4 w-4 animate-spin" />
                        : <MapPin className="h-4 w-4" />}
                      {t(isLiveTracking ? 'Detener GPS en vivo' : 'Activar GPS en vivo')}
                    </button>
                    {isLiveTracking && (
                      <p role="status" className="px-1 text-[10px] leading-relaxed text-emerald-700 dark:text-emerald-300">
                        {gpsLocation
                          ? `${t('GPS activo:')} ${gpsLocation.latitude.toFixed(5)}, ${gpsLocation.longitude.toFixed(5)}. ${t('La posición se actualiza en vivo.')}`
                          : t('Solicitando permiso y esperando la señal GPS…')}
                      </p>
                    )}
                    <p className="px-1 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {t('El GPS solo se activa cuando lo permites y se detiene al cerrar el chat o pulsar detener. Mientras está activo, las coordenadas exactas se envían al proveedor de IA con cada pregunta.')}
                    </p>
                  </>
                )}
                <div className="flex flex-wrap gap-2" aria-label={t('Acciones rápidas del asistente')}>
                  <button
                    type="button"
                    onClick={() => {
                      setInput(language === 'en' ? 'Find ' : 'Ubicar ');
                      document.getElementById('airea-assistant-message')?.focus();
                    }}
                    className="min-h-9 rounded-full border border-emerald-700/40 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:border-emerald-300/30 dark:bg-emerald-950 dark:text-emerald-200 dark:hover:bg-emerald-900"
                  >
                    {t('Buscar lugar')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInput(language === 'en' ? 'How can I see the estimated air quality for a place?' : '¿Cómo puedo ver el aire estimado de un lugar?')}
                    className="min-h-9 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {t('Cómo usar el mapa')}
                  </button>
                </div>
                <p className="px-1 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('Tus preguntas se envían al proveedor de IA configurado. Las búsquedas de lugares consultan OpenStreetMap. No incluyas datos sensibles; las estimaciones de aire no son mediciones oficiales.')}
                </p>
              </div>
            </details>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          if (isOpen) stopLiveLocation();
          setIsOpen((open) => !open);
        }}
        className="inline-flex h-14 items-center gap-2 rounded-full border border-emerald-200/80 bg-white/70 py-1 pl-1.5 pr-5 font-semibold text-slate-800 shadow-lg shadow-emerald-900/10 backdrop-blur-md transition hover:bg-white/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:border-slate-400 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
        aria-expanded={isOpen}
        aria-label={t(isOpen ? 'Cerrar asistente AIREA' : 'Abrir asistente AIREA')}
      >
        {isOpen
          ? <X className="h-5 w-5" />
          : (
              <img
                src={theme === 'light' ? '/airea-logo-light.svg' : '/airea-logo.svg'}
                alt=""
                width="44"
                height="44"
                loading="lazy"
                decoding="async"
                className="airea-brand-image h-11 w-11 rounded-full"
              />
            )}
        <span>{t('Asistente')}</span>
      </button>
    </div>
  );
};
