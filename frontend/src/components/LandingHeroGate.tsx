/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserPlus, LogIn, ArrowRight, MapPin, Leaf, Sun, Moon, Eye, Volume2, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types/auth';
import { AirDataStatus, getUsAqiCategory, LiveAirReadings } from '../data/liveAirQuality';
import { LegalDocumentsModal, TERMS_VERSION } from './LegalDocumentsModal';
import { useLanguage } from '../i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

interface LandingHeroGateProps {
  onEnterApp: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  currentUser: UserProfile | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenAccessibility: () => void;
  onSpeakSummary: () => void;
  isSpeaking: boolean;
  liveReadings: LiveAirReadings;
  airDataStatus: AirDataStatus;
}

export const LandingHeroGate: React.FC<LandingHeroGateProps> = ({
  onEnterApp,
  onOpenAuth,
  currentUser,
  theme,
  onToggleTheme,
  onOpenAccessibility,
  onSpeakSummary,
  isSpeaking,
  liveReadings,
  airDataStatus
}) => {
  const { t, language } = useLanguage();
  const readings = Object.values(liveReadings);
  const [legalModalMode, setLegalModalMode] = React.useState<'guest' | 'register' | 'read' | null>(null);
  const averageAqi = readings.length > 0
    ? readings.reduce((total, reading) => total + (reading.us_aqi ?? 0), 0) / readings.length
    : null;

  const enterAsGuest = () => {
    try {
      const savedAcceptance = localStorage.getItem('airea_terms_acceptance');
      if (savedAcceptance) {
        const acceptance = JSON.parse(savedAcceptance) as { version?: string };
        if (acceptance.version === TERMS_VERSION) {
          onEnterApp();
          return;
        }
      }
    } catch (error) {
      console.error('No se pudo verificar la aceptación guardada de los términos.', error);
    }
    setLegalModalMode('guest');
  };

  const acceptTermsAndContinue = () => {
    const acceptedMode = legalModalMode;
    try {
      localStorage.setItem('airea_terms_acceptance', JSON.stringify({
        version: TERMS_VERSION,
        acceptedAt: new Date().toISOString()
      }));
    } catch (error) {
      console.error('No se pudo guardar localmente la aceptación de los términos.', error);
    }
    setLegalModalMode(null);
    if (acceptedMode === 'register') {
      onOpenAuth('register');
    } else if (acceptedMode === 'guest') {
      onEnterApp();
    }
  };

  return (
    <div className="landing-hero relative w-full flex flex-col justify-between bg-[#F0F4F8] dark:bg-[#070B12] transition-colors duration-700">
      {/* Animated Nature & Atmosphere Background (Forest, Hills, Mist, Floating Air Particles) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {/* Soft atmospheric gradient sky */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#E2EDF8] via-[#EDF3F7] to-[#DFE9EE] dark:from-[#070D18] dark:via-[#0B1526] dark:to-[#08101E] transition-colors duration-700" />

        {/* Ambient sunlight / nature glow */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-gradient-to-b from-sky-200/40 via-emerald-100/20 to-transparent dark:from-sky-500/10 dark:via-emerald-500/5 dark:to-transparent rounded-full blur-3xl" />

        {/* Floating atmospheric wind currents / gentle breeze waves */}
        <svg
          className="absolute inset-0 w-full h-full opacity-35 dark:opacity-20"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          viewBox="0 0 1440 900"
        >
          {/* Wave 1 */}
          <path
            d="M -100 350 C 300 280, 600 420, 1000 320 C 1250 250, 1400 380, 1600 340"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            className="text-emerald-700 dark:text-emerald-400 animate-pulse"
          />
          {/* Wave 2 */}
          <path
            d="M -50 480 C 250 420, 750 560, 1100 460 C 1350 400, 1500 500, 1650 460"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-sky-600 dark:text-sky-300"
          />
          {/* Wave 3 */}
          <path
            d="M 0 620 C 400 540, 800 680, 1200 580 C 1400 530, 1550 630, 1700 600"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="4 8"
            className="text-teal-700 dark:text-teal-400"
          />
        </svg>

        {/* Andean Cerros Orientales Silhouettes (Nature & Mountains) */}
        <div className="absolute bottom-0 left-0 right-0 h-[45vh] sm:h-[55vh] flex items-end justify-center pointer-events-none">
          <svg
            className="w-full h-full text-[#BDD0DF] dark:text-[#0E1A2D] opacity-60 dark:opacity-40 transition-colors"
            viewBox="0 0 1440 400"
            preserveAspectRatio="none"
          >
            {/* Distant Ridge */}
            <path
              d="M 0 280 Q 240 180 500 240 T 950 160 T 1440 220 L 1440 400 L 0 400 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-[35vh] sm:h-[45vh] flex items-end justify-center pointer-events-none">
          <svg
            className="w-full h-full text-[#9BBACD] dark:text-[#12223B] opacity-80 dark:opacity-60 transition-colors"
            viewBox="0 0 1440 350"
            preserveAspectRatio="none"
          >
            {/* Mid Forest Ridge */}
            <path
              d="M 0 240 C 200 160, 420 270, 700 190 C 1000 110, 1220 230, 1440 180 L 1440 350 L 0 350 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Foreground Pine & Native Andean Trees Canopy Silhouette */}
        <div className="absolute -bottom-4 left-0 right-0 h-[22vh] sm:h-[28vh] flex items-end justify-center pointer-events-none">
          <svg
            className="w-full h-full text-[#7B9EAF] dark:text-[#172D4D] transition-colors"
            viewBox="0 0 1440 220"
            preserveAspectRatio="none"
          >
            <path
              d="M 0 180 Q 150 140 320 170 T 680 130 T 1080 160 T 1440 120 L 1440 220 L 0 220 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Soft Nature Mist / Fog blur layer */}
        <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-[#F0F4F8] via-[#F0F4F8]/70 to-transparent dark:from-[#070B12] dark:via-[#070B12]/70 dark:to-transparent backdrop-blur-[6px]" />

        {/* Subtle floating particles (Air molecules / Clean oxygen spores) */}
        <div className="absolute inset-0">
          {[...Array(14)].map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full bg-white dark:bg-emerald-300 opacity-30 dark:opacity-20 animate-pulse"
              style={{
                width: `${(i % 3) * 3 + 3}px`,
                height: `${(i % 3) * 3 + 3}px`,
                top: `${(i * 7) % 85}%`,
                left: `${(i * 13) % 95}%`,
                animationDuration: `${3 + (i % 4)}s`,
                animationDelay: `${i * 0.4}s`
              }}
            />
          ))}
        </div>
      </div>

      {/* Top Floating Utility Bar (Theme, Voice, Accessibility) */}
      <header className="landing-hero-header landing-utility-header relative z-20 w-full max-w-6xl mx-auto px-4 sm:px-5 pt-3 sm:pt-5 flex items-center justify-between gap-3">
        {/* Brand Micro Marker */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse shrink-0" />
          <span className="font-mono text-[9px] sm:text-[11px] uppercase tracking-[0.16em] sm:tracking-widest text-[#455A64] dark:text-[#90A4AE] font-semibold truncate">
            {language === 'en' ? 'BOGOTÁ & CUNDINAMARCA • 2,640 M.A.S.L.' : 'BOGOTÁ & CUNDINAMARCA • 2,640 M.S.N.M.'}
          </span>
        </div>

        {/* Quick Accessibility & Theme toggles */}
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {/* Audio reader */}
          <button
            onClick={onSpeakSummary}
            className={`p-2 rounded-full transition-all border backdrop-blur-md ${
              isSpeaking
                ? 'bg-black text-white dark:bg-white dark:text-black border-transparent animate-pulse'
              : 'bg-white/70 dark:bg-slate-900/85 text-[#37474F] dark:text-[#CFD8DC] border-white/60 dark:border-white/40 hover:scale-105'
            }`}
            aria-label={t(isSpeaking ? 'Detener lectura' : 'Escuchar resumen del aire')}
            title={t('Escuchar resumen de voz')}
          >
            <Volume2 className="w-4 h-4" />
          </button>

          {/* Theme Switch */}
          <button
            onClick={onToggleTheme}
            className="p-2 rounded-full bg-white/70 dark:bg-slate-900/85 border border-white/60 dark:border-white/40 text-[#37474F] dark:text-[#CFD8DC] backdrop-blur-md hover:scale-105 transition-all"
            aria-label={t(theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro')}
            title={t('Cambiar tema')}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-[#455A64]" />}
          </button>

          {/* Accessibility options */}
          <button
            onClick={onOpenAccessibility}
            className="p-2 rounded-full bg-white/70 dark:bg-slate-900/85 border border-white/60 dark:border-white/40 text-[#37474F] dark:text-[#CFD8DC] backdrop-blur-md hover:scale-105 transition-all"
            aria-label={t('Abrir accesibilidad')}
            title={t('Accesibilidad')}
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Glassmorphic Minimalist Welcome Gate (Center Card) */}
      <main className="landing-hero-main page-transition relative z-20 w-full max-w-xl mx-auto px-4 sm:px-5 py-4 sm:py-8 flex flex-col items-center text-center">
        {/* Soft Glass Card */}
        <div className="landing-hero-card w-full bg-white/75 dark:bg-[#0E1624]/75 backdrop-blur-2xl rounded-2xl p-4 sm:p-10 border border-white/80 dark:border-white/10 flex flex-col items-center transition-all">
          
          {/* Subtle Clean Air Badge */}
          <div className="landing-hero-badge inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 dark:bg-emerald-400/15 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] sm:text-xs font-mono mb-4 sm:mb-6 text-center">
            <Leaf className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="leading-snug">{t('Estimación CAMS • Actualización horaria')}</span>
          </div>

          {/* Brand Logo */}
          <div className="landing-hero-brand flex flex-col items-center mb-3 sm:mb-4">
            <img
              src={theme === 'light' ? '/airea-logo-light.svg' : '/airea-logo.svg'}
              alt={t('AIREA, Observatorio Metropolitano de Calidad del Aire')}
              width="160"
              height="160"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="landing-hero-logo airea-brand-image h-28 w-28 rounded-2xl ring-1 ring-slate-900/10 sm:h-40 sm:w-40"
            />
            <span className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.18em] sm:tracking-[0.25em] text-[#546E7A] dark:text-[#90A4AE] font-semibold mt-1">
              CUNDINAMARCA BASIN IQ
            </span>
          </div>

          {/* Calming, Minimalist Description */}
          <p className="landing-hero-description text-sm sm:text-base text-[#455A64] dark:text-[#B0BEC5] max-w-md leading-relaxed mb-4 sm:mb-6 font-sans px-2 sm:px-0">
            {t('Observatorio de calidad del aire para Bogotá y Cundinamarca. Explora estimaciones atmosféricas, estaciones disponibles, pronósticos y orientación para la salud.')}
          </p>

          {/* Current modeled air-quality estimate */}
          <div className="landing-hero-aqi flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 rounded-xl bg-[#F0F4F8] dark:bg-[#162236] border border-[#CFD8DC]/60 dark:border-[#263750] text-[10px] sm:text-xs font-mono text-[#37474F] dark:text-[#ECEFF1] mb-4 sm:mb-8">
            <span className="w-2 h-2 rounded-full bg-black dark:bg-white animate-pulse shrink-0" />
            <span className="text-center">{t('US AQI estimado:')} <strong className="text-black dark:text-white font-bold">{averageAqi === null ? '—' : Math.round(averageAqi)}</strong></span>
            <span>•</span>
            <span className="flex items-center gap-1 justify-center">
              <MapPin className="w-3.5 h-3.5 shrink-0" /> {t('Bogotá y Cundinamarca')}
            </span>
          </div>

          <p className="landing-hero-source text-[10px] font-mono text-[#546E7A] dark:text-[#90A4AE] mb-4 sm:mb-5">
            {t(airDataStatus === 'error' ? 'Fuente temporalmente no disponible.' : averageAqi === null ? 'Consultando modelo atmosférico...' : getUsAqiCategory(averageAqi))}
            {` • ${t('Estimación modelada, no lectura directa de sensor. Fuente:')} `}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Open-Meteo / CAMS</a>
          </p>

          {/* User Auth Buttons: Iniciar Sesión & Registrarse */}
          {!currentUser ? (
            <div className="landing-hero-actions w-full flex flex-col sm:flex-row items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setLegalModalMode('register')}
                className="landing-hero-action-button w-full sm:flex-1 py-3 px-5 rounded-xl bg-emerald-700 dark:bg-emerald-400 text-white dark:text-slate-950 hover:bg-emerald-800 dark:hover:bg-emerald-300 font-mono text-xs uppercase font-bold tracking-wider transition-all flex items-center justify-center gap-2 group focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <UserPlus className="w-4 h-4 transition-transform group-hover:scale-110" />
                <span>{t('Registrarse')}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="landing-hero-action-button w-full sm:flex-1 py-3 px-5 rounded-xl bg-white/90 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 font-mono text-xs uppercase font-bold tracking-wider transition-all flex items-center justify-center gap-2 group focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <LogIn className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
                <span>{t('Iniciar Sesión')}</span>
              </button>
            </div>
          ) : (
            /* Logged in state inside hero gate */
            <div className="landing-hero-user-state w-full space-y-3">
              <div className="landing-hero-user-summary p-3 rounded-xl bg-[#F0F4F8] dark:bg-[#162236] border border-[#CFD8DC] dark:border-[#263750] flex items-center justify-between text-left">
                <div className="flex items-center gap-3">
                  <div className="landing-hero-avatar w-9 h-9 rounded-full bg-black dark:bg-white text-white dark:text-black flex items-center justify-center font-bold text-sm uppercase">
                    {currentUser.name.charAt(0)}
                  </div>
                  <div>
                    <span className="landing-hero-user-name font-bold text-sm text-black dark:text-white block font-sans">
                      {currentUser.name}
                    </span>
                    <span className="landing-hero-user-location text-xs font-mono text-[#546E7A] dark:text-[#90A4AE]">
                      {currentUser.locality}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded bg-emerald-500/10">
                {t('En línea')}
                </span>
              </div>

              <button
                type="button"
                onClick={onEnterApp}
                className="landing-hero-action-button w-full py-3.5 px-6 rounded-xl bg-black dark:bg-white text-white dark:text-black hover:bg-[#1E293B] dark:hover:bg-[#E2E8F0] font-mono text-xs uppercase font-bold tracking-wider transition-all flex items-center justify-center gap-2 group"
              >
                <span>{t('Ir al Panel de Monitoreo')}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          )}

          {/* Quick Direct Access: Explorar Mapa y Datos sin obligar registro */}
          {!currentUser && (
            <button
              type="button"
              onClick={enterAsGuest}
              className="landing-hero-guest mt-3 sm:mt-4 inline-flex items-center gap-1.5 text-xs font-mono text-[#546E7A] dark:text-[#90A4AE] hover:text-black dark:hover:text-white transition-colors group p-1"
            >
              <span>{t('Explorar mapa y estaciones sin cuenta')}</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform text-black dark:text-white" />
            </button>
          )}
        </div>
      </main>

      {/* Minimal Footer Signature */}
      <footer className="landing-hero-footer relative z-20 w-full max-w-6xl mx-auto px-5 pb-4 sm:pb-5 flex flex-col sm:flex-row items-center justify-between text-[11px] font-mono text-[#546E7A] dark:text-[#78909C] gap-2">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{t('Normativa MinAmbiente Res. 2254 • Guías OMS')}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => setLegalModalMode('read')}
            className="underline underline-offset-2 hover:text-black dark:hover:text-white"
          >
            {t('Términos y privacidad')}
          </button>
          <span>© {new Date().getFullYear()} AIREA BASIN IQ • {t('Observatorio Abierto')}</span>
        </div>
      </footer>
      <LegalDocumentsModal
        isOpen={legalModalMode !== null}
        acceptanceRequired={legalModalMode !== null && legalModalMode !== 'read'}
        acceptanceContext={legalModalMode === 'register' ? 'registration' : 'guest'}
        onClose={() => setLegalModalMode(null)}
        onAcceptTerms={acceptTermsAndContinue}
      />
    </div>
  );
};
