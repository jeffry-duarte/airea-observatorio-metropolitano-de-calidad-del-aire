/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { HeartPulse } from 'lucide-react';
import { useLanguage } from '../i18n';

const HEALTH_ADVICE = [
  'Revisa el índice de calidad del aire antes de hacer actividad física al aire libre.',
  'Si la contaminación aumenta, reduce la intensidad o duración del ejercicio en exteriores.',
  'Prefiere calles y rutas alejadas del tráfico intenso cuando camines o montes en bicicleta.',
  'Cuando haya humo o polvo afuera, cierra las ventanas para reducir la entrada de aire contaminado.',
  'Ventila la vivienda cuando los reportes indiquen mejores condiciones de aire exterior.',
  'Evita fumar o encender velas e incienso dentro de espacios cerrados.',
  'Limpia el polvo de las superficies con un paño húmedo para no levantar partículas.',
  'Si el humo, el polvo o el olor te irritan, aléjate de la fuente y busca un lugar cerrado.',
  'Si tienes asma o una condición respiratoria, sigue el plan acordado con tu profesional de salud.',
  'Mantén a mano los medicamentos que te hayan recetado y úsalos según las indicaciones médicas.',
  'Niños, personas mayores y quienes tengan afecciones cardiacas o respiratorias pueden prestar atención a los avisos locales.',
  'Si la calidad del aire es desfavorable, considera trasladar el ejercicio a un espacio interior con aire limpio.',
  'Evita quemar residuos o madera; estas actividades agregan contaminantes al aire.',
  'Consulta los avisos de las autoridades ambientales y de salud de tu municipio.',
  'Si notas síntomas respiratorios, descansa en un lugar con aire más limpio.',
  'Busca atención médica si tienes dificultad intensa o persistente para respirar.',
  'Comparte los avisos de calidad del aire con quienes puedan ser más sensibles.',
  'Si una actividad exterior te causa irritación, haz una pausa en un sitio con aire más limpio.'
];

interface AdviceRotation {
  advice: string[];
  index: number;
  cycle: number;
}

const createAdviceRotation = (
  previousAdvice?: string,
  cycle = 0
): AdviceRotation => {
  const advice = [...HEALTH_ADVICE];

  for (let index = advice.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [advice[index], advice[swapIndex]] = [advice[swapIndex], advice[index]];
  }

  if (previousAdvice && advice[0] === previousAdvice) {
    const nextDifferentAdvice = advice.findIndex((item) => item !== previousAdvice);
    [advice[0], advice[nextDifferentAdvice]] = [advice[nextDifferentAdvice], advice[0]];
  }

  return { advice, index: 0, cycle };
};

export const HealthAdviceCarousel: React.FC = () => {
  const { t } = useLanguage();
  const [rotation, setRotation] = useState(() => createAdviceRotation());
  const [animationPhase, setAnimationPhase] = useState<'enter' | 'idle' | 'exit'>('enter');

  useEffect(() => {
    let transitionTimer: number | null = null;

    const interval = window.setInterval(() => {
      setAnimationPhase('exit');
      transitionTimer = window.setTimeout(() => {
        setRotation((current) => {
          const nextIndex = current.index + 1;
          if (nextIndex < current.advice.length) {
            return { ...current, index: nextIndex };
          }

          return createAdviceRotation(
            current.advice[current.index],
            current.cycle + 1
          );
        });
        setAnimationPhase('enter');
        transitionTimer = window.setTimeout(() => setAnimationPhase('idle'), 560);
      }, 200);
    }, 6000);

    return () => {
      window.clearInterval(interval);
      if (transitionTimer !== null) {
        window.clearTimeout(transitionTimer);
      }
    };
  }, []);

  return (
    <section className="space-y-3" aria-labelledby="health-advice-title">
      <div className="flex items-center gap-3">
        <HeartPulse className="h-7 w-7 text-slate-700 dark:text-slate-200" aria-hidden="true" />
        <h2 id="health-advice-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
          {t('Consejos sencillos para cuidarte')}
        </h2>
      </div>
      <div
        key={`${rotation.cycle}-${rotation.index}`}
        className={`airea-health-advice-card flex min-h-36 items-center rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-8${animationPhase === 'exit' ? ' airea-health-advice-exit' : animationPhase === 'enter' ? ' airea-health-advice-enter' : ''}`}
      >
        <p
          className="text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-100"
          aria-live="polite"
          aria-atomic="true"
        >
          {t(rotation.advice[rotation.index])}
        </p>
      </div>
    </section>
  );
};
