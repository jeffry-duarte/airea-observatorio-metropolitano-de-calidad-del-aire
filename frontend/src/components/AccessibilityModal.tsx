/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, Volume2, Type, Contrast, Sparkles, RotateCcw, Check, HeartHandshake, Sun, Moon } from 'lucide-react';
import { useLanguage } from '../i18n';

export interface AccessibilitySettings {
  textSize: 'normal' | 'large' | 'xlarge';
  highContrast: boolean;
  colorBlindGlyphs: boolean;
  reducedMotion: boolean;
  citizenMode: boolean;
}

interface AccessibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AccessibilitySettings;
  updateSettings: (newSettings: Partial<AccessibilitySettings>) => void;
  resetSettings: () => void;
  onSpeakSummary: () => void;
  isSpeaking: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const AccessibilityModal: React.FC<AccessibilityModalProps> = ({
  isOpen,
  onClose,
  settings,
  updateSettings,
  resetSettings,
  onSpeakSummary,
  isSpeaking,
  theme,
  onToggleTheme
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  return (
    <div
      className="airea-overlay-enter fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accessibility-title"
    >
      <div className="airea-panel-enter w-full max-w-lg bg-white rounded-xl shadow-2xl border border-[#DEE2E6] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8F9FA] border-b border-[#DEE2E6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-black" />
            <div>
              <h2 id="accessibility-title" className="text-base font-bold text-black font-sans">
                {t('Funciones de Accesibilidad')}
              </h2>
              <p className="text-xs text-[#515F74] font-mono">
                {t('Adaptado para cualquier persona y lector de pantalla')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#515F74] hover:text-black hover:bg-[#E2E8F0] transition-colors focus-visible:ring-2 focus-visible:ring-black"
            aria-label={t('Cerrar panel de accesibilidad')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Audio Speech Section */}
          <div className="p-4 rounded-lg bg-[#F1F5F9] border border-[#DEE2E6]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-semibold text-sm text-black block">
                  {t('Lector de Voz del Reporte')}
                </span>
                <p className="text-xs text-[#515F74] mt-0.5">
                  {t('Escucha el resumen del aire actual, índice ICA y recomendaciones sanitarias en voz alta sin leer la pantalla.')}
                </p>
              </div>
              <button
                onClick={onSpeakSummary}
                className={`px-3 py-2 rounded text-xs font-mono uppercase tracking-wider font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                  isSpeaking
                    ? 'bg-red-700 text-white hover:bg-red-800'
                    : 'bg-black text-white hover:bg-[#1E293B]'
                }`}
                aria-label={t(isSpeaking ? 'Detener lectura en voz alta' : 'Escuchar reporte por audio ahora')}
              >
                <Volume2 className="w-4 h-4" />
                <span>{t(isSpeaking ? 'Detener' : 'Escuchar')}</span>
              </button>
            </div>
          </div>

          {/* Text Size Scale */}
          <div>
            <label className="text-xs font-mono uppercase tracking-wider text-[#515F74] font-semibold flex items-center gap-1.5 mb-2">
              <Type className="w-4 h-4" />
              <span>{t('Tamaño de Texto')}</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => updateSettings({ textSize: 'normal' })}
                className={`py-2 px-3 rounded border text-xs font-medium text-center transition-all ${
                  settings.textSize === 'normal'
                    ? 'bg-black text-white border-black font-bold'
                    : 'bg-white text-black border-[#DEE2E6] hover:bg-[#F8F9FA]'
                }`}
              >
                {t('Normal (100%)')}
              </button>
              <button
                onClick={() => updateSettings({ textSize: 'large' })}
                className={`py-2 px-3 rounded border text-sm font-medium text-center transition-all ${
                  settings.textSize === 'large'
                    ? 'bg-black text-white border-black font-bold'
                    : 'bg-white text-black border-[#DEE2E6] hover:bg-[#F8F9FA]'
                }`}
              >
                {t('Grande (115%)')}
              </button>
              <button
                onClick={() => updateSettings({ textSize: 'xlarge' })}
                className={`py-2 px-3 rounded border text-base font-medium text-center transition-all ${
                  settings.textSize === 'xlarge'
                    ? 'bg-black text-white border-black font-bold'
                    : 'bg-white text-black border-[#DEE2E6] hover:bg-[#F8F9FA]'
                }`}
              >
                {t('Extra (+30%)')}
              </button>
            </div>
          </div>

          {/* Theme Mode Toggle (Claro / Oscuro) */}
          <div className="p-3.5 rounded-lg border border-[#DEE2E6] flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-sm text-black block flex items-center gap-1.5">
                {theme === 'dark' ? <Moon className="w-4 h-4 text-amber-300" /> : <Sun className="w-4 h-4 text-amber-500" />}
                <span>{t('Tema de la Página')} ({t(theme === 'dark' ? 'Modo Oscuro' : 'Modo Claro')})</span>
              </span>
              <p className="text-xs text-[#515F74] mt-0.5">
                {t('Alterna entre el fondo claro de lectura o el tema oscuro para reducir el cansancio visual nocturno.')}
              </p>
            </div>
            <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-lg border border-[#DEE2E6]">
              <button
                type="button"
                onClick={() => { if (theme === 'dark') onToggleTheme(); }}
                className={`px-2.5 py-1 rounded text-xs font-mono uppercase font-bold transition-all ${
                  theme === 'light'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-[#515F74] hover:text-black'
                }`}
              >
                {t('Claro')}
              </button>
              <button
                type="button"
                onClick={() => { if (theme === 'light') onToggleTheme(); }}
                className={`px-2.5 py-1 rounded text-xs font-mono uppercase font-bold transition-all ${
                  theme === 'dark'
                    ? 'bg-black text-white shadow-sm'
                    : 'text-[#515F74] hover:text-black'
                }`}
              >
                {t('Oscuro')}
              </button>
            </div>
          </div>

          {/* Citizen Mode vs Technical Mode */}
          <div className="p-3.5 rounded-lg border border-[#DEE2E6] flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-sm text-black block">
                {t('Modo Ciudadano (Lenguaje Claro)')}
              </span>
              <p className="text-xs text-[#515F74] mt-0.5">
                {t('Traduce términos científicos complejos a explicaciones fáciles con consejos prácticos para tu vida diaria.')}
              </p>
            </div>
            <button
              onClick={() => updateSettings({ citizenMode: !settings.citizenMode })}
              role="switch"
              aria-checked={settings.citizenMode}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                settings.citizenMode ? 'bg-black' : 'bg-[#CED4DA]'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.citizenMode ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* High Contrast Mode */}
          <div className="p-3.5 rounded-lg border border-[#DEE2E6] flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-sm text-black block flex items-center gap-1.5">
                <Contrast className="w-4 h-4" />
                <span>{t('Modo Alto Contraste')}</span>
              </span>
              <p className="text-xs text-[#515F74] mt-0.5">
                {t('Maximiza la separación de bordes y fondos para personas con baja visión o deslumbramiento solar.')}
              </p>
            </div>
            <button
              onClick={() => updateSettings({ highContrast: !settings.highContrast })}
              role="switch"
              aria-checked={settings.highContrast}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                settings.highContrast ? 'bg-black' : 'bg-[#CED4DA]'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.highContrast ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Color-blind Friendly Support */}
          <div className="p-3.5 rounded-lg border border-[#DEE2E6] flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-sm text-black block flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>{t('Apoyo para Daltonismo')}</span>
              </span>
              <p className="text-xs text-[#515F74] mt-0.5">
                {t('Añade formas geométricas e iconos descriptivos (círculo, triángulo, octágono) para no depender de colores.')}
              </p>
            </div>
            <button
              onClick={() => updateSettings({ colorBlindGlyphs: !settings.colorBlindGlyphs })}
              role="switch"
              aria-checked={settings.colorBlindGlyphs}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                settings.colorBlindGlyphs ? 'bg-black' : 'bg-[#CED4DA]'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.colorBlindGlyphs ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Reduced Motion */}
          <div className="p-3.5 rounded-lg border border-[#DEE2E6] flex items-center justify-between gap-4">
            <div>
              <span className="font-semibold text-sm text-black block">
                {t('Reducción de Movimiento')}
              </span>
              <p className="text-xs text-[#515F74] mt-0.5">
                {t('Desactiva parpadeos y animaciones si tienes sensibilidad vestibular.')}
              </p>
            </div>
            <button
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
              role="switch"
              aria-checked={settings.reducedMotion}
              className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                settings.reducedMotion ? 'bg-black' : 'bg-[#CED4DA]'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.reducedMotion ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-4 bg-[#F8F9FA] border-t border-[#DEE2E6] flex items-center justify-between">
          <button
            onClick={resetSettings}
            className="inline-flex items-center gap-1 text-xs font-mono text-[#515F74] hover:text-black transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Restablecer')}</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-black text-white hover:bg-[#1E293B] font-mono text-xs uppercase tracking-wider font-semibold transition-colors flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>{t('Aplicar Cambios')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
