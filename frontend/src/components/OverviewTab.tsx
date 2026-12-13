/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CORRIDORS_DATA, Station } from '../data/airQualityData';
import { UserProfile, HEALTH_PROFILE_LABELS } from '../types/auth';
import { InteractiveMap } from './InteractiveMap';
import { ArrowRight, TrendingUp, TrendingDown, Minus, Layers, Compass, Radio, HeartPulse, HelpCircle, User, MapPin, ShieldCheck, RefreshCw } from 'lucide-react';
import { getUsAqiCategory } from '../data/liveAirQuality';
import type { AirDataStatus, AirQualityMeasurement, LiveAirReadings } from '../data/liveAirQuality';
import type { UserLocation } from '../data/userLocation';
import type { AssistantMapSelection } from '../data/mapPlace';
import { useLanguage } from '../i18n';

interface OverviewTabProps {
  onSelectStation: (stationId: string) => void;
  onNavigateTab: (tab: 'red-de-estaciones' | 'pronostico-y-salud') => void;
  citizenMode: boolean;
  colorBlindGlyphs: boolean;
  currentUser: UserProfile | null;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onLogout: () => Promise<void>;
  liveReadings: LiveAirReadings;
  airDataStatus: AirDataStatus;
  onRefreshAir: () => void;
  stations: readonly Station[];
  userLocation: UserLocation | null;
  userLocationReading: AirQualityMeasurement | null;
  userLocationGpsError: string | null;
  isRequestingUserLocation: boolean;
  onRequestUserLocation: () => void;
  assistantMapSelection: AssistantMapSelection | null;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  onSelectStation,
  onNavigateTab,
  citizenMode,
  colorBlindGlyphs,
  currentUser,
  onOpenAuth,
  onLogout,
  liveReadings,
  airDataStatus,
  onRefreshAir,
  stations,
  userLocation,
  userLocationReading,
  userLocationGpsError,
  isRequestingUserLocation,
  onRequestUserLocation,
  assistantMapSelection
}) => {
  const { t } = useLanguage();
  const [selectedPollutant, setSelectedPollutant] = useState<'pm25' | 'pm10' | 'o3' | 'no2'>('pm25');
  const [hoveredStation, setHoveredStation] = useState<Station | null>(null);
  const [logoutError, setLogoutError] = useState('');

  const logout = async () => {
    setLogoutError('');
    try {
      await onLogout();
    } catch {
      setLogoutError('No se pudo cerrar la sesión. Comprueba tu conexión e inténtalo de nuevo.');
    }
  };

  const readings = Object.values(liveReadings);
  const average = (field: 'pm2_5' | 'pm10' | 'ozone' | 'us_aqi') => {
    const values = readings.map((reading) => reading[field]).filter((value): value is number => value !== null);
    return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  };
  const averageUsAqi = average('us_aqi');
  const sourceTime = readings[0]?.time.replace('T', ' ') ?? null;

  // Find user's favorite station if logged in
  const userStation = currentUser
    ? stations.find(s => s.id === currentUser.favoriteStationId) || stations[0]
    : null;

  // Pollutant multiplier effect for the interactive visual map
  const pollutantLabels = {
    pm25: 'PM2.5 (Partículas Finas <2.5µm)',
    pm10: 'PM10 (Polvo y Partículas <10µm)',
    o3: 'O₃ (Ozono Troposférico)',
    no2: 'NO₂ (Dióxido de Nitrógeno)'
  };

  const citizenHeadline = averageUsAqi === null
    ? 'Todavía estamos revisando el aire en la ciudad.'
    : averageUsAqi <= 50
      ? 'Hoy el aire está bien para la mayoría.'
      : averageUsAqi <= 100
        ? 'Hoy el aire está regular, pero sigue siendo razonable para la mayoría.'
        : averageUsAqi <= 150
          ? 'Hoy el aire puede molestar a personas sensibles.'
          : 'Hoy el aire puede ser incómodo para muchas personas.';

  const citizenHelper = 'Estimación horaria del modelo CAMS. No es una medición directa de sensores ni el índice oficial IBOCA.';
  const statusMessage = airDataStatus === 'error'
    ? sourceTime ? `${t('Último dato disponible:')} ${sourceTime}` : t('Sin información disponible por ahora.')
    : airDataStatus === 'refreshing'
      ? t('Actualizando estimaciones...')
      : sourceTime ? `${t('Actualizado:')} ${sourceTime}` : t('Consultando estimaciones...');
  const overviewMessage = averageUsAqi === null && airDataStatus === 'error'
    ? 'No pudimos obtener una estimación en este momento. Inténtalo de nuevo más tarde.'
    : citizenMode ? citizenHeadline : citizenHelper;

  return (
    <div className="overview-dashboard w-full flex flex-col gap-8 sm:gap-10">
      <section
        className="grid w-full gap-4 border-b border-[#DEE2E6] pb-6 pt-2 xl:grid-cols-[minmax(0,1fr)_minmax(22rem,0.9fr)]"
        aria-labelledby="telemetry-overview-title"
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div className="space-y-2">
            <h2 id="telemetry-overview-title" className="text-xl font-bold text-[#111827] dark:text-slate-100 sm:text-2xl">
              {t('Resumen de calidad del aire')}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#515F74] dark:text-slate-300">
              <span className="font-semibold">{t('Bogotá y Cundinamarca')}</span>
              <span aria-hidden="true">·</span>
              <span id="live-clock" aria-live="polite">{statusMessage}</span>
              <button
                type="button"
                onClick={onRefreshAir}
                disabled={airDataStatus === 'loading' || airDataStatus === 'refreshing'}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold text-[#111827] hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50 dark:text-slate-100 dark:hover:bg-slate-800"
                aria-label={t('Actualizar estimaciones de calidad del aire')}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${airDataStatus === 'refreshing' ? 'animate-spin' : ''}`} />
                <span>{t('Actualizar')}</span>
              </button>
            </div>
          </div>

          <article className="rounded-2xl border border-[#DEE2E6] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                  {t(citizenMode ? 'Índice estimado' : 'Índice de calidad del aire · US AQI')}
                </p>
                <p className="mt-1 text-sm text-[#515F74] dark:text-slate-300">
                  {t('Promedio de las zonas consultadas')}
                </p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#DEE2E6] bg-[#F8FAFC] px-3 py-1.5 text-sm font-semibold text-[#111827] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                {!citizenMode && colorBlindGlyphs && <span aria-hidden="true">[■]</span>}
                {averageUsAqi === null
                  ? airDataStatus === 'error' ? t('Sin dato') : t('Consultando')
                  : t(getUsAqiCategory(averageUsAqi))}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className="font-mono text-6xl font-extrabold leading-none tracking-tight text-[#111827] dark:text-white sm:text-7xl">
                {averageUsAqi === null ? '—' : Math.round(averageUsAqi)}
              </span>
              <span className="pb-1 text-sm font-medium text-[#515F74] dark:text-slate-300">
                {t(citizenMode ? 'calidad del aire' : 'US AQI estimado')}
              </span>
            </div>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#45464D] dark:text-slate-300">
              {t(overviewMessage)}
            </p>
          </article>
        </div>

        <div
          role="group"
          aria-label={t('Promedios estimados de contaminantes')}
          className="rounded-2xl border border-[#DEE2E6] bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6"
        >
          <div className="mb-4">
            <h3 className="font-semibold text-[#111827] dark:text-white">{t('Contaminantes estimados')}</h3>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              {t('Concentración promedio · microgramos por metro cúbico (µg/m³)')}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: 'PM2.5', description: 'Partículas finas', value: average('pm2_5') },
              { label: 'PM10', description: 'Partículas', value: average('pm10') },
              { label: 'Ozono · O₃', description: 'Gas', value: average('ozone') }
            ].map(({ label, description, value }) => (
              <div
                key={label}
                className="flex min-w-0 flex-col gap-1 rounded-xl border border-[#E8ECF1] bg-[#F8FAFC] p-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <span className="truncate text-xs font-bold text-[#334155] dark:text-slate-200">{label}</span>
                <span className="truncate text-[10px] text-[#64748B] dark:text-slate-400">{description}</span>
                <span className="mt-1 font-mono text-lg font-bold tabular-nums text-[#111827] dark:text-white">
                  {value?.toFixed(1) ?? '—'}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-[#E8ECF1] pt-3 text-xs leading-relaxed text-[#64748B] dark:border-slate-700 dark:text-slate-400">
            {t('Son estimaciones del modelo CAMS; no son mediciones directas ni el índice oficial IBOCA.')}
          </p>
        </div>
      </section>

      {/* Citizen Account & Registration Section (Requested User Area) */}
      <section className="w-full" aria-labelledby="citizen-portal-title">
        {!currentUser ? (
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-[#DEE2E6] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                <span className="font-mono text-[10px] uppercase text-[#515F74] font-bold tracking-widest">
                  {t('PORTAL CIUDADANO')}
                </span>
              </div>
              <h2 id="citizen-portal-title" className="text-lg sm:text-xl font-bold text-black font-sans">
                {t('Personaliza la información del aire para ti')}
              </h2>
              <p className="text-xs sm:text-sm text-[#45464D] leading-relaxed">
                {t('Crea un perfil para guardar tu zona de referencia, tus preferencias de salud y recibir recomendaciones según la calidad del aire.')}
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-black text-white hover:bg-[#1E293B] font-mono text-xs font-bold tracking-wider transition-colors shadow-sm focus-visible:ring-2 focus-visible:ring-black"
              >
                <span>{t('Crear cuenta')}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#DEE2E6] bg-[#F8F9FA] px-5 py-2.5 font-mono text-xs font-bold tracking-wider text-black hover:bg-[#E2E8F0]"
              >
                <span>{t('Iniciar sesión')}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Logged In Citizen Panel */
          <div className="bg-white rounded-xl p-5 sm:p-6 border border-[#DEE2E6] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center font-bold text-lg uppercase shrink-0">
                {currentUser.name.charAt(0)}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#515F74] font-bold">
                    {t('SESIÓN ACTIVA')}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  <span className="font-mono text-[10px] text-emerald-800 font-semibold">{t('En línea')}</span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-black font-sans">
                  ¡Hola, {currentUser.name}!
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#515F74]">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-black" />
                    <span>{currentUser.locality}</span>
                  </span>
                  <span>•</span>
                  <span>{t(HEALTH_PROFILE_LABELS[currentUser.healthProfile])}</span>
                </div>
              </div>
            </div>

            {/* Favorite Station Live Pill & Actions */}
            {userStation && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-[#F8F9FA] p-3 rounded-lg border border-[#DEE2E6]">
                <div className="flex flex-col font-mono text-xs">
                  <span className="text-[10px] text-[#515F74] uppercase">{t('Tu Estación:')}</span>
                  <span className="font-bold text-black">{userStation.name}</span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-white font-mono text-xs font-bold" style={{ backgroundColor: liveReadings[userStation.id]?.us_aqi == null ? '#64748b' : '#334155' }}>
                  <span>US AQI {liveReadings[userStation.id]?.us_aqi == null ? '—' : Math.round(liveReadings[userStation.id].us_aqi!)}</span>
                </div>
                <button
                  onClick={() => onSelectStation(userStation.id)}
                  className="inline-flex items-center gap-1 font-mono text-xs text-black uppercase font-bold hover:underline"
                >
                  <span>{t('Inspeccionar')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAuth('login')}
                className="px-3 py-1.5 rounded-lg border border-[#DEE2E6] hover:bg-[#F8F9FA] font-mono text-xs text-black uppercase font-semibold"
              >
                {t('Mi Perfil')}
              </button>
              <button
                onClick={() => void logout()}
                className="px-3 py-1.5 rounded-lg text-red-700 hover:bg-red-50 font-mono text-xs uppercase font-semibold"
              >
                {t('Salir')}
              </button>
            </div>
            {logoutError && <p role="alert" className="text-sm font-semibold text-red-800">{logoutError}</p>}
          </div>
        )}
      </section>

      {/* Interactive & Minimalist Basin Dispersion Map */}
      <section className="w-full" aria-label={t('Mapa interactivo de la cuenca')}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-black dark:bg-white animate-pulse"></span>
            <h2 className="text-base sm:text-lg font-bold text-black dark:text-white font-sans">
              {t('Mapa Interactivo de la Cuenca')}
            </h2>
          </div>
          <span className="text-xs font-mono text-[#515F74] dark:text-[#94A3B8]">
            {userLocation
              ? `Tu ubicación${userLocationReading?.us_aqi == null ? '' : ` • US AQI estimado ${Math.round(userLocationReading.us_aqi)}`}`
              : t('Zoom táctil, arrastre y selección de estaciones')}
          </span>
        </div>

        <InteractiveMap
          onSelectStation={onSelectStation}
          stations={stations}
          colorBlindGlyphs={colorBlindGlyphs}
          liveReadings={liveReadings}
          citizenMode={citizenMode}
          userLocation={userLocation}
          userLocationReading={userLocationReading}
          canUseUserLocation={Boolean(currentUser)}
          isRequestingUserLocation={isRequestingUserLocation}
          userLocationError={userLocationGpsError}
          onRequestUserLocation={onRequestUserLocation}
          assistantMapSelection={assistantMapSelection}
        />
        {userLocation && (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            {t('GPS activo durante esta sesión (precisión aproximada')} {Math.round(userLocation.accuracyMeters)} m{t('). La nube difuminada representa la categoría AQI modelada en un entorno aproximado de 0,8 km de radio; el valor proviene de Open-Meteo/CAMS, no de una medición directa de un sensor local.')}
          </p>
        )}
      </section>

      {/* Executive Corridors Summary */}
      <section className="w-full py-8" aria-labelledby="corridors-title">
        <div className="flex items-baseline justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-black"></span>
            <h2 id="corridors-title" className="text-base sm:text-lg font-bold text-black uppercase tracking-wider font-sans">
              {t('Ejes Metropolitanos Clave')}
            </h2>
          </div>
          <span className="font-mono text-[10px] text-[#515F74] uppercase font-semibold">
            {t('Valores de referencia • no son tiempo real')}
          </span>
        </div>

        {/* Structured Table */}
        <div className="w-full bg-white rounded-xl border border-[#DEE2E6] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#DEE2E6] text-[#515F74] font-mono text-xs uppercase">
                  <th className="py-3 px-4 sm:px-6 font-semibold">{t('Corredor Atmosférico')}</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">{t('ICA referencia')}</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">{t('PM2.5 referencia')}</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">{t('Tendencia')}</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">{t('Inspección')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEE2E6] text-sm">
                {CORRIDORS_DATA.map((corr) => (
                  <tr
                    key={corr.name}
                    className="hover:bg-[#F8F9FA] transition-colors group cursor-pointer"
                    onClick={() => onSelectStation(corr.stationId)}
                  >
                    <td className="py-4 px-4 sm:px-6">
                      <div className="flex flex-col">
                        <span className="font-bold text-black group-hover:underline">
                          {t(corr.name)}
                        </span>
                        <span className="text-xs text-[#515F74] font-mono mt-0.5">
                          {t(corr.coverage)}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 sm:px-6 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded font-mono text-xs font-bold bg-[#E2E8F0] text-black border border-[#CBD5E1]">
                        {corr.ica}
                      </span>
                    </td>
                    <td className="py-4 px-4 sm:px-6 text-right font-mono font-bold text-black">
                      {corr.pm25}{' '}
                      <span className="text-xs text-[#515F74] font-normal">µg/m³</span>
                    </td>
                    <td className="py-4 px-4 sm:px-6 text-right font-mono text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-black">
                        {corr.trendDirection === 'up' && <TrendingUp className="w-3.5 h-3.5 text-black" />}
                        {corr.trendDirection === 'down' && <TrendingDown className="w-3.5 h-3.5 text-black" />}
                        {corr.trendDirection === 'flat' && <Minus className="w-3.5 h-3.5 text-black" />}
                        {corr.trend}
                      </span>
                    </td>
                    <td className="py-4 px-4 sm:px-6 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectStation(corr.stationId);
                        }}
                        className="inline-flex items-center gap-1 font-mono text-xs text-black uppercase font-bold hover:underline p-1"
                        aria-label={`${t('Ver detalle telemétrico de')} ${t(corr.name)}`}
                      >
                        <span className="hidden sm:inline">{t('Ver detalle')}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Bottom Action Blocks */}
      <section className="w-full pt-4 pb-12" aria-label={t('Accesos directos')}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Action 1: Network Discovery */}
          <button
            onClick={() => onNavigateTab('red-de-estaciones')}
            className="group p-6 sm:p-8 rounded-xl bg-white hover:bg-[#F8F9FA] border border-[#DEE2E6] transition-all shadow-sm flex flex-col justify-between text-left focus-visible:ring-2 focus-visible:ring-black"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] border border-[#DEE2E6] flex items-center justify-center text-black group-hover:bg-black group-hover:text-white transition-colors">
                <Radio className="w-5 h-5" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-black font-sans">
                {t('Explorar las estaciones y zonas')}
              </h3>
              <p className="text-xs sm:text-sm text-[#45464D] max-w-md leading-relaxed">
                {t('Consulta estimaciones actuales del modelo atmosférico por zona y contaminante. No son mediciones directas de sensores.')}
              </p>
            </div>
            <div className="pt-6 flex items-center gap-2 font-mono text-xs text-black uppercase font-bold">
              <span>{t('Abrir cuadrícula de estaciones')}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>

          {/* Action 2: Health Advisory */}
          <button
            onClick={() => onNavigateTab('pronostico-y-salud')}
            className="group p-6 sm:p-8 rounded-xl bg-white hover:bg-[#F8F9FA] border border-[#DEE2E6] transition-all shadow-sm flex flex-col justify-between text-left focus-visible:ring-2 focus-visible:ring-black"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] border border-[#DEE2E6] flex items-center justify-center text-black group-hover:bg-black group-hover:text-white transition-colors">
                <HeartPulse className="w-5 h-5" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-black font-sans">
                {t('Consultar recomendaciones de salud para hoy')}
              </h3>
              <p className="text-xs sm:text-sm text-[#45464D] max-w-md leading-relaxed">
                {t('Pautas preventivas oficiales para actividad física al aire libre, horarios de ventilación en hogares y protocolos epidemiológicos.')}
              </p>
            </div>
            <div className="pt-6 flex items-center gap-2 font-mono text-xs text-black uppercase font-bold">
              <span>{t('Ver protocolo sanitario')}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
