/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ compact = false }) => {
  const { language, setLanguage, t } = useLanguage();
  const nextLanguage = language === 'es' ? 'en' : 'es';

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={t(language === 'es' ? 'Cambiar idioma a inglés' : 'Cambiar idioma a español')}
      title={t(language === 'es' ? 'Cambiar idioma a inglés' : 'Cambiar idioma a español')}
      className={compact
        ? 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
        : 'inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-full border border-white/60 bg-white/70 px-2 text-[10px] font-bold text-slate-800 backdrop-blur-md transition-all hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-800 dark:border-white/40 dark:bg-slate-900/85 dark:text-slate-100'}
    >
      <Languages className={compact ? 'h-4 w-4' : 'h-4 w-4'} aria-hidden="true" />
      {compact ? t(nextLanguage === 'en' ? 'English' : 'Español') : language.toUpperCase()}
    </button>
  );
};
