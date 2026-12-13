/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BOGOTA_LOCALITIES, CUNDINAMARCA_MUNICIPALITIES } from '../data/locations';
import { useLanguage } from '../i18n';

const LOCATION_GROUPS = [
  {
    label: 'Bogotá D.C. y localidades',
    options: ['Bogotá D.C.', ...BOGOTA_LOCALITIES]
  },
  {
    label: 'Municipios de Cundinamarca',
    options: [...CUNDINAMARCA_MUNICIPALITIES]
  }
] as const;

const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

interface LocationSearchSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  inputClassName?: string;
  required?: boolean;
}

export const LocationSearchSelect: React.FC<LocationSearchSelectProps> = ({
  id: inputId,
  value,
  onChange,
  inputClassName = 'block w-full rounded-lg border border-slate-400 px-3 py-2 text-slate-900 focus:outline focus:outline-2 focus:outline-blue-700',
  required = false
}) => {
  const { t } = useLanguage();
  const generatedId = useId();
  const id = inputId ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    inputRef.current?.setCustomValidity(
      required && query && query !== value ? t('Selecciona una ubicación de la lista.') : ''
    );
  }, [query, required, t, value]);

  const filteredGroups = useMemo(() => {
    const search = normalize(query.trim());
    return LOCATION_GROUPS.map((group) => ({
      ...group,
      options: group.options.filter((option) => normalize(option).includes(search))
    })).filter((group) => group.options.length > 0);
  }, [query]);
  const filteredOptions = filteredGroups.flatMap((group) => group.options);

  const chooseLocation = (location: string) => {
    onChange(location);
    setQuery(location);
    setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => isOpen && filteredOptions.length > 0
        ? Math.min(index + 1, filteredOptions.length - 1)
        : 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => isOpen && filteredOptions.length > 0
        ? Math.max(index - 1, 0)
        : 0);
    } else if (event.key === 'Enter' && isOpen && filteredOptions[activeIndex]) {
      event.preventDefault();
      chooseLocation(filteredOptions[activeIndex]);
    } else if (event.key === 'Escape') {
      setQuery(value);
      setIsOpen(false);
    }
  };

  return (
    <div
      className="relative mt-1"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          if (!required || query === value) setQuery(value);
          setIsOpen(false);
        }
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={`${id}-options`}
        aria-activedescendant={isOpen && filteredOptions[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        autoComplete="off"
        required={required}
        value={query}
        placeholder={t('Buscar localidad o municipio')}
        onFocus={(event) => {
          event.currentTarget.select();
          setIsOpen(true);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={inputClassName}
      />
      {isOpen && (
        <div
          id={`${id}-options`}
          role="listbox"
          aria-label={t('Ubicaciones de referencia')}
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-300 bg-white p-1 shadow-xl dark:border-slate-600 dark:bg-slate-900"
        >
          {filteredOptions.length > 0 ? filteredGroups.map((group) => (
            <div key={group.label} role="group" aria-label={t(group.label)}>
              <p className="px-2 py-1 text-xs font-bold text-slate-500 dark:text-slate-400">{t(group.label)}</p>
              {group.options.map((location) => {
                const index = filteredOptions.indexOf(location);
                return (
                  <button
                    key={location}
                    id={`${id}-option-${index}`}
                    type="button"
                    tabIndex={-1}
                    role="option"
                    aria-selected={value === location}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseLocation(location)}
                    className={`block w-full rounded px-2 py-2 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 ${
                      activeIndex === index ? 'bg-slate-100 dark:bg-slate-800' : ''
                    }`}
                  >
                    {location}
                  </button>
                );
              })}
            </div>
          )) : (
            <p role="status" className="px-2 py-3 text-sm text-slate-600 dark:text-slate-300">
              {t('No se encontraron ubicaciones.')}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
