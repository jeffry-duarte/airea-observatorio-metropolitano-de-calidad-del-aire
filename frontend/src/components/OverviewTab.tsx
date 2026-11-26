import React, { useState } from 'react';
import { CORRIDORS_DATA, Station } from '../data/airQualityData';
import { UserProfile, HEALTH_PROFILE_LABELS } from '../types/auth';
import { InteractiveMap } from './InteractiveMap';
import { ArrowRight, TrendingUp, TrendingDown, Minus, Layers, Compass, Radio, HeartPulse, HelpCircle, User, MapPin, ShieldCheck, RefreshCw } from 'lucide-react';
import { getUsAqiCategory } from '../data/liveAirQuality';
import type { AirDataStatus, AirQualityMeasurement, LiveAirReadings } from '../data/liveAirQuality';
import type { UserLocation } from '../data/userLocation';
import type { AssistantMapSelection } from '../data/mapPlace';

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

  const citizenHelper = 'Estimación atmosférica horaria por celdas de modelo. No corresponde a una lectura directa de sensores RMCAB ni al índice oficial IBOCA.';

  return (
    <div className="overview-dashboard w-full flex flex-col gap-8 sm:gap-10">
      {/* Telemetry Header Section */}
      <section className="w-full pt-4 pb-8 border-b border-[#DEE2E6]" aria-labelledby="telemetry-overview-title">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 pb-5 sm:pb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block w-2 h-2 rounded-full bg-black animate-pulse"></span>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#515F74] font-semibold">
                CUENCA METROPOLITANA BOGOTÁ & CUNDINAMARCA • RED RMCAB
              </span>
            </div>
            <p className="font-mono text-xs text-[#45464D] flex flex-wrap items-center gap-2">
              <span className="font-semibold text-black">
                {citizenMode
                  ? (airDataStatus === 'ready' || airDataStatus === 'refreshing' ? 'ACTUALIZADO RECIENTEMENTE' : 'CONSULTANDO EL AIRE HOY')
                  : airDataStatus === 'ready' || airDataStatus === 'refreshing' ? 'MODELO CAMS • ACTUALIZACIÓN HORARIA' : 'FUENTE DE CALIDAD DEL AIRE'}
              </span>
              <span>/</span>
              <span id="live-clock" className="text-[#515F74]">
                {sourceTime ? (citizenMode ? `Actualizado: ${sourceTime}` : `${sourceTime} COT`) : airDataStatus === 'error' ? 'No se pudo obtener el dato' : 'Consultando estimaciones...'}
              </span>
              <button
                type="button"
                onClick={onRefreshAir}
                disabled={airDataStatus === 'loading' || airDataStatus === 'refreshing'}
                className="inline-flex items-center gap-1.5 text-black hover:text-emerald-700 disabled:opacity-50"
                aria-label="Actualizar estimaciones de calidad del aire"
                title="Actualizar estimaciones"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${airDataStatus === 'refreshing' ? 'animate-spin' : ''}`} />
                <span className="sr-only">Actualizar estimaciones</span>
              </button>
            </p>
          </div>

          {/* Estimated pollutant parameters */}
          <div
            role="group"
            aria-label="Promedios estimados de contaminantes"
            className="w-full self-start rounded-xl border border-[#DEE2E6] bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900 md:w-auto md:self-auto"
          >
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#515F74] dark:text-slate-300">
                Contaminantes estimados
              </span>
              <span className="font-mono text-[9px] uppercase text-[#64748B] dark:text-slate-400">
                Promedio · µg/m³
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'PM2.5', value: average('pm2_5') },
                { label: 'PM10', value: average('pm10') },
                { label: 'Ozono · O₃', value: average('ozone') }
              ].map(({ label, value }) => (
                <div
                  key={label}
                  className="flex min-w-0 flex-col gap-1 rounded-lg border border-[#E8ECF1] bg-[#F8FAFC] px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800"
                >
                  <span className="truncate font-mono text-[9px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-300 sm:text-[10px]">
                    {label}
                  </span>
                  <span className="flex items-baseline gap-1 whitespace-nowrap font-mono text-sm font-bold tabular-nums text-[#111827] dark:text-white sm:text-base">
                    {value?.toFixed(1) ?? '—'}
                    <span className="text-[9px] font-medium text-[#64748B] dark:text-slate-400">µg/m³</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hero Score Callout */}
        <div className="pt-6 pb-2 flex flex-col lg:flex-row lg:items-baseline justify-between gap-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-6 sm:gap-8">
            {/* Big Score */}
            <div className="flex items-baseline gap-2 sm:gap-3 flex-wrap">
              <span className="font-mono text-[clamp(3rem,15vw,6.5rem)] leading-none tracking-tighter text-black font-extrabold">
                {averageUsAqi === null ? '—' : Math.round(averageUsAqi)}
              </span>
              <div className="flex flex-col min-w-[120px]">
                <span className="font-mono text-[10px] sm:text-xs uppercase text-[#515F74] font-bold">{citizenMode ? 'CALIDAD DEL AIRE' : 'US AQI ESTIMADO'}</span>
                <span className="font-mono text-[9px] sm:text-[10px] text-[#515F74]">{citizenMode ? 'HOY' : 'MODELO CAMS'}</span>
              </div>
            </div>

            {/* Assessment */}
            <div className="space-y-1.5">
              {!citizenMode && (
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#EDEEEF] text-black border border-[#DEE2E6]">
                  <span className="w-2 h-2 rounded-full bg-black"></span>
                  {colorBlindGlyphs && <span className="font-mono text-xs font-bold">[■]</span>}
                  <span className="font-mono text-xs uppercase font-bold tracking-wider">
                    {averageUsAqi === null ? 'Esperando fuente' : getUsAqiCategory(averageUsAqi)}
                  </span>
                </div>
              )}
              <p className="text-sm sm:text-base text-[#45464D] max-w-xl leading-relaxed">
                {citizenMode ? citizenHeadline : citizenHelper}
              </p>

            </div>
          </div>

          <div className="flex flex-row flex-wrap lg:flex-col items-start lg:items-end justify-between sm:justify-start gap-2 text-[#515F74]">
            <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider">
              Norma MinAmbiente Res. 2254
            </span>
            <div className="flex items-center gap-2 font-mono text-[10px] sm:text-xs text-black">
              <span className="w-2 h-2 rounded-full bg-black shrink-0"></span>
              <span className="font-semibold">Estimación CAMS • No sensor directo</span>
            </div>
          </div>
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
                  PORTAL CIUDADANO
                </span>
              </div>
              <h2 id="citizen-portal-title" className="text-lg sm:text-xl font-bold text-black font-sans">
                Personaliza la información del aire para ti
              </h2>
              <p className="text-xs sm:text-sm text-[#45464D] leading-relaxed">
                Crea un perfil para guardar tu zona de referencia, tus preferencias de salud y recibir recomendaciones según la calidad del aire.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-black text-white hover:bg-[#1E293B] font-mono text-xs font-bold tracking-wider transition-colors shadow-sm focus-visible:ring-2 focus-visible:ring-black"
              >
                <span>Crear cuenta</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#DEE2E6] bg-[#F8F9FA] px-5 py-2.5 font-mono text-xs font-bold tracking-wider text-black hover:bg-[#E2E8F0]"
              >
                <span>Iniciar sesión</span>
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
                    SESIÓN ACTIVA
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  <span className="font-mono text-[10px] text-emerald-800 font-semibold">En línea</span>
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
                  <span>{HEALTH_PROFILE_LABELS[currentUser.healthProfile]}</span>
                </div>
              </div>
            </div>

            {/* Favorite Station Live Pill & Actions */}
            {userStation && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-[#F8F9FA] p-3 rounded-lg border border-[#DEE2E6]">
                <div className="flex flex-col font-mono text-xs">
                  <span className="text-[10px] text-[#515F74] uppercase">Tu Estación:</span>
                  <span className="font-bold text-black">{userStation.name}</span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-white font-mono text-xs font-bold" style={{ backgroundColor: liveReadings[userStation.id]?.us_aqi == null ? '#64748b' : '#334155' }}>
                  <span>US AQI {liveReadings[userStation.id]?.us_aqi == null ? '—' : Math.round(liveReadings[userStation.id].us_aqi!)}</span>
                </div>
                <button
                  onClick={() => onSelectStation(userStation.id)}
                  className="inline-flex items-center gap-1 font-mono text-xs text-black uppercase font-bold hover:underline"
                >
                  <span>Inspeccionar</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenAuth('login')}
                className="px-3 py-1.5 rounded-lg border border-[#DEE2E6] hover:bg-[#F8F9FA] font-mono text-xs text-black uppercase font-semibold"
              >
                Mi Perfil
              </button>
              <button
                onClick={() => void logout()}
                className="px-3 py-1.5 rounded-lg text-red-700 hover:bg-red-50 font-mono text-xs uppercase font-semibold"
              >
                Salir
              </button>
            </div>
            {logoutError && <p role="alert" className="text-sm font-semibold text-red-800">{logoutError}</p>}
          </div>
        )}
      </section>

      {/* Interactive & Minimalist Basin Dispersion Map */}
      <section className="w-full" aria-label="Mapa interactivo de la cuenca">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-black dark:bg-white animate-pulse"></span>
            <h2 className="text-base sm:text-lg font-bold text-black dark:text-white font-sans">
              Mapa Interactivo de la Cuenca
            </h2>
          </div>
          <span className="text-xs font-mono text-[#515F74] dark:text-[#94A3B8]">
            {userLocation
              ? `Tu ubicación${userLocationReading?.us_aqi == null ? '' : ` • US AQI estimado ${Math.round(userLocationReading.us_aqi)}`}`
              : 'Zoom táctil, arrastre y selección de estaciones'}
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
            GPS activo durante esta sesión (precisión aproximada {Math.round(userLocation.accuracyMeters)} m). La nube difuminada representa la categoría AQI modelada en un entorno aproximado de 0,8 km de radio; el valor proviene de Open-Meteo/CAMS, no de una medición directa de un sensor local.
          </p>
        )}
      </section>

      {/* Executive Corridors Summary */}
      <section className="w-full py-8" aria-labelledby="corridors-title">
        <div className="flex items-baseline justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-black"></span>
            <h2 id="corridors-title" className="text-base sm:text-lg font-bold text-black uppercase tracking-wider font-sans">
              Ejes Metropolitanos Clave
            </h2>
          </div>
          <span className="font-mono text-[10px] text-[#515F74] uppercase font-semibold">
            Valores de referencia • no son tiempo real
          </span>
        </div>

        {/* Structured Table */}
        <div className="w-full bg-white rounded-xl border border-[#DEE2E6] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8F9FA] border-b border-[#DEE2E6] text-[#515F74] font-mono text-xs uppercase">
                  <th className="py-3 px-4 sm:px-6 font-semibold">Corredor Atmosférico</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">ICA referencia</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">PM2.5 referencia</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">Tendencia</th>
                  <th className="py-3 px-4 sm:px-6 font-semibold text-right">Inspección</th>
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
                          {corr.name}
                        </span>
                        <span className="text-xs text-[#515F74] font-mono mt-0.5">
                          {corr.coverage}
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
                        aria-label={`Ver detalle telemétrico de ${corr.name}`}
                      >
                        <span className="hidden sm:inline">Ver detalle</span>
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
      <section className="w-full pt-4 pb-12" aria-label="Accesos directos">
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
                Explorar las estaciones y zonas
              </h3>
              <p className="text-xs sm:text-sm text-[#45464D] max-w-md leading-relaxed">
                Consulta estimaciones actuales del modelo atmosférico por zona y contaminante. No son mediciones directas de sensores.
              </p>
            </div>
            <div className="pt-6 flex items-center gap-2 font-mono text-xs text-black uppercase font-bold">
              <span>Abrir cuadrícula de estaciones</span>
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
                Consultar recomendaciones de salud para hoy
              </h3>
              <p className="text-xs sm:text-sm text-[#45464D] max-w-md leading-relaxed">
                Pautas preventivas oficiales para actividad física al aire libre, horarios de ventilación en hogares y protocolos epidemiológicos.
              </p>
            </div>
            <div className="pt-6 flex items-center gap-2 font-mono text-xs text-black uppercase font-bold">
              <span>Ver protocolo sanitario</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
