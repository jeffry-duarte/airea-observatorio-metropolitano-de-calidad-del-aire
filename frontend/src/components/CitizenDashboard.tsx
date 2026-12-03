import React from 'react';
import { HeartPulse, Info, RefreshCw, Wind } from 'lucide-react';
import { getCitizenAirLevel, getCitizenAirLevelColor } from '../data/citizenAirQuality';
import type { AirDataStatus, AirQualityMeasurement, LiveAirReadings } from '../data/liveAirQuality';
import type { Station } from '../data/airQualityData';
import { InteractiveMap } from './InteractiveMap';
import type { UserLocation } from '../data/userLocation';
import type { AssistantMapSelection } from '../data/mapPlace';
import type { UserProfile } from '../types/auth';
import { Header } from './Header';
import { AtmosphericBackdrop } from './AtmosphericBackdrop';

interface CitizenDashboardProps {
  liveReadings: LiveAirReadings;
  airDataStatus: AirDataStatus;
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
  onOpenAlerts: () => void;
  onOpenAdmin: () => void;
  onSpeakSummary: () => void;
  isSpeaking: boolean;
  onRefreshAir: () => void;
  onGoToCover: () => void;
  setCitizenMode: (value: boolean) => void;
  onOpenAccessibility: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  stations: readonly Station[];
  canUseUserLocation: boolean;
  userLocation: UserLocation | null;
  userLocationReading: AirQualityMeasurement | null;
  userLocationError: string | null;
  userLocationGpsError: string | null;
  isRequestingUserLocation: boolean;
  onRequestUserLocation: () => void;
  assistantMapSelection: AssistantMapSelection | null;
}

export const CitizenDashboard: React.FC<CitizenDashboardProps> = ({
  liveReadings,
  airDataStatus,
  currentUser,
  onOpenAuth,
  onOpenAlerts,
  onOpenAdmin,
  onSpeakSummary,
  isSpeaking,
  onRefreshAir,
  onGoToCover,
  setCitizenMode,
  onOpenAccessibility,
  theme,
  onToggleTheme,
  stations,
  canUseUserLocation,
  userLocation,
  userLocationReading,
  userLocationError,
  userLocationGpsError,
  isRequestingUserLocation,
  onRequestUserLocation,
  assistantMapSelection
}) => {
  const availableValues = Object.values(liveReadings)
    .map((reading) => reading.us_aqi)
    .filter((value): value is number => value !== null);
  const average = availableValues.length
    ? availableValues.reduce((sum, value) => sum + value, 0) / availableValues.length
    : null;
  const displayedAqi = userLocation
    ? userLocationReading?.us_aqi ?? null
    : average;
  const level = getCitizenAirLevel(displayedAqi);
  const lastUpdated = (userLocation ? userLocationReading : Object.values(liveReadings)[0])?.time.replace('T', ' ');

  const scalePosition = displayedAqi === null ? 0 : Math.min(100, Math.max(0, displayedAqi / 250 * 100));

  return (
    <div className="airea-citizen-background min-h-screen text-slate-900 dark:text-slate-100">
      <AtmosphericBackdrop />
      <Header
        activeTab="inicio"
        setActiveTab={() => {}}
        onGoToCover={onGoToCover}
        onOpenAccessibility={onOpenAccessibility}
        onOpenAlerts={onOpenAlerts}
        citizenMode
        setCitizenMode={setCitizenMode}
        onSpeakSummary={onSpeakSummary}
        isSpeaking={isSpeaking}
        theme={theme}
        onToggleTheme={onToggleTheme}
        currentUser={currentUser}
        onOpenAuth={onOpenAuth}
        onOpenAdmin={onOpenAdmin}
        showNavigation={false}
      />

      <main className="page-transition mx-auto max-w-5xl space-y-8 px-4 py-6 pb-12 sm:space-y-10 sm:px-6 sm:py-10">
        <section className="space-y-6" aria-labelledby="citizen-summary-title">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onRefreshAir}
              disabled={airDataStatus === 'loading' || airDataStatus === 'refreshing'}
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <RefreshCw className={`h-4 w-4 ${airDataStatus === 'refreshing' ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
          </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
              <div className="mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Wind className="h-5 w-5" />
                <span className="text-sm font-semibold">{userLocation ? 'Estimación del aire en tu ubicación' : 'Así está el aire en las zonas consultadas'}</span>
              </div>
              <h1 id="citizen-summary-title" className={`text-3xl font-bold sm:text-4xl ${level.color}`}>
                {displayedAqi === null && userLocation ? 'Sin estimación local' : level.label}
              </h1>
              {displayedAqi !== null && (
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                  {userLocation
                    ? `US AQI estimado: ${Math.round(displayedAqi)}. Se usa el modelo para las coordenadas de tu dispositivo.`
                    : `Este resultado resume la información disponible en ${availableValues.length} zonas.`}
                </p>
              )}
              {displayedAqi !== null && <p className="mt-5 max-w-3xl text-lg font-medium leading-relaxed text-slate-900 dark:text-slate-100">{level.advice}</p>}
              {userLocation && !userLocationReading && (
                <p role="status" className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
                  {userLocationError ?? 'Consultando el modelo atmosférico para tu ubicación…'}
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                <span>
                  {lastUpdated
                    ? `Última actualización: ${lastUpdated}`
                    : userLocation
                      ? userLocationError ?? 'Consultando el modelo atmosférico para tu ubicación…'
                      : airDataStatus === 'error'
                        ? 'No fue posible actualizar la información.'
                        : 'Buscando la información más reciente…'}
                </span>
                {airDataStatus === 'refreshing' && <span aria-live="polite">Actualizando…</span>}
              </div>
              <div className="mt-7 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                <div className="mb-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 sm:gap-3 sm:text-sm">
                  <span className="min-w-0">Escala de calidad del aire</span>
                  <span className="shrink-0 whitespace-nowrap">{displayedAqi === null ? 'Sin dato' : `${Math.round(displayedAqi)} de 250`}</span>
                </div>
                <div className="relative pt-1">
                  <div className="flex h-4 overflow-hidden rounded-full" aria-hidden="true">
                    <span className="w-1/5 bg-emerald-600" />
                    <span className="w-1/5 bg-amber-500" />
                    <span className="w-1/5 bg-orange-600" />
                    <span className="w-1/5 bg-red-600" />
                    <span className="w-1/5 bg-purple-700" />
                  </div>
                  {displayedAqi !== null && (
                    <span
                      className="absolute top-0 h-6 w-2 -translate-x-1/2 rounded-full border-2 border-white shadow dark:border-slate-900"
                      style={{
                        left: `${scalePosition}%`,
                        backgroundColor: getCitizenAirLevelColor(displayedAqi)
                      }}
                      role="img"
                      aria-label={`${userLocation ? 'Tu ubicación' : 'Promedio de las zonas'}: ${level.label}, AQI ${Math.round(displayedAqi)}`}
                    />
                  )}
                </div>
                <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[9px] font-semibold leading-tight text-slate-800 dark:text-slate-200 sm:text-xs">
                  <span aria-label="Bueno" className="min-w-0">Bueno</span>
                  <span aria-label="Aceptable" className="min-w-0">
                    <span className="sm:hidden">Acept.</span>
                    <span className="hidden sm:inline">Aceptable</span>
                  </span>
                  <span aria-label="Precaución" className="min-w-0">
                    <span className="sm:hidden">Precauc.</span>
                    <span className="hidden sm:inline">Precaución</span>
                  </span>
                  <span aria-label="Desfavorable" className="min-w-0">
                    <span className="sm:hidden">Desfav.</span>
                    <span className="hidden sm:inline">Desfavorable</span>
                  </span>
                  <span aria-label="Muy desfavorable" className="min-w-0">
                    <span className="sm:hidden">M. desf.</span>
                    <span className="hidden sm:inline">Muy desfavorable</span>
                  </span>
                </div>
                {displayedAqi !== null && (
                  <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    El indicador está en: <span style={{ color: getCitizenAirLevelColor(displayedAqi) }}>{level.label}</span>
                  </p>
                )}
              </div>
            </div>

            <section
              aria-labelledby="citizen-map-title"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6"
            >
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 id="citizen-map-title" className="text-xl font-bold">Explora el aire en el mapa</h2>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                    {userLocation
                      ? `GPS activo durante esta sesión · precisión aproximada ${Math.round(userLocation.accuracyMeters)} m. La posición se actualiza al moverte.`
                      : 'Toca un punto para ver cómo está el aire en esa zona.'}
                  </p>
                  {!userLocation && userLocationError && (
                    <p role="status" className="mt-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                      No se está usando una ubicación GPS: {userLocationError}
                    </p>
                  )}
                </div>
              </div>
              <InteractiveMap
                onSelectStation={() => undefined}
                stations={stations}
                colorBlindGlyphs={false}
                liveReadings={liveReadings}
                citizenMode
                userLocation={userLocation}
                userLocationReading={userLocationReading}
                canUseUserLocation={canUseUserLocation}
                isRequestingUserLocation={isRequestingUserLocation}
                userLocationError={userLocationGpsError}
                onRequestUserLocation={onRequestUserLocation}
                assistantMapSelection={assistantMapSelection}
              />
              {userLocationReading?.us_aqi != null && (
                <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                  La nube difuminada representa la categoría de AQI modelada en un entorno aproximado de 0,8 km de radio; no es una frontera exacta ni una medición directa.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-900 dark:text-slate-100" aria-label="Significado de los colores del mapa">
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-full bg-amber-500 opacity-70 blur-[3px]" aria-hidden="true" />
                  Área de la zona; el color cambia con la hora
                </span>
                <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-emerald-600" />Bueno</span>
                <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-amber-600" />Aceptable</span>
                <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-orange-600" />Puede afectar a personas sensibles</span>
                <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-red-600" />Desfavorable</span>
                <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-purple-700" />Muy desfavorable</span>
              </div>
            </section>

            <div className="flex items-start gap-3 rounded-xl border border-blue-300 bg-blue-50 p-4 text-sm font-medium leading-relaxed text-blue-950 shadow-sm dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100">
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <p>
                {userLocation
                  ? 'La ubicación se mantiene solo durante esta sesión. El valor mostrado es una estimación del modelo atmosférico de Open-Meteo/CAMS para la zona cercana, no una medición directa de un sensor local; puede diferir de las condiciones exactas de tu barrio.'
                  : 'La información puede tener un pequeño retraso y no reemplaza las mediciones oficiales de cada barrio. Si una autoridad local publica una alerta, sigue sus indicaciones.'}
              </p>
            </div>
          </section>

          <section aria-labelledby="citizen-advice-title">
            <div className="mb-5 flex items-center gap-3">
              <HeartPulse className="h-7 w-7 text-slate-700 dark:text-slate-200" />
              <h2 id="citizen-advice-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">Consejos sencillos para cuidarte</h2>
            </div>
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8">
              <p className="text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-100">{level.advice}</p>
              <ul className="grid gap-3 text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                <li className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">Si el humo, el polvo o el olor te molestan, aléjate de la fuente y busca un lugar cerrado.</li>
                <li className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">Si tienes asma u otra condición respiratoria, sigue el plan de cuidado que te indicó tu profesional de salud.</li>
                <li className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">Si sientes dificultad para respirar o un malestar intenso, busca atención médica.</li>
              </ul>
            </div>
          </section>
      </main>
    </div>
  );
};
