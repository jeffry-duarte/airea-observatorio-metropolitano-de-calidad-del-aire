import React, { useEffect, useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';

export const TERMS_VERSION = '2026-12-03';

type LegalDocument = 'terms' | 'privacy';

interface LegalDocumentsModalProps {
  isOpen: boolean;
  acceptanceRequired: boolean;
  onClose: () => void;
  onAcceptTerms: () => void;
}

const sectionClass = 'space-y-2';
const headingClass = 'text-sm font-bold text-slate-950 dark:text-white';
const paragraphClass = 'text-sm leading-relaxed text-slate-700 dark:text-slate-200';

export const LegalDocumentsModal: React.FC<LegalDocumentsModalProps> = ({
  isOpen,
  acceptanceRequired,
  onClose,
  onAcceptTerms
}) => {
  const [activeDocument, setActiveDocument] = useState<LegalDocument>('terms');
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveDocument('terms');
    setTermsAccepted(false);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="airea-overlay-enter fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-documents-title"
    >
      <section className="airea-panel-enter flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-950">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700 sm:px-7">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 id="legal-documents-title" className="text-lg font-bold text-slate-950 dark:text-white">
                Términos y privacidad de AIREA
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Versión {TERMS_VERSION} · Vigente desde el 3 de diciembre de 2026
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Cerrar términos y privacidad"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-700 sm:px-7">
          <button
            type="button"
            role="tab"
            aria-selected={activeDocument === 'terms'}
            onClick={() => setActiveDocument('terms')}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
              activeDocument === 'terms'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="h-4 w-4" />
            Términos y condiciones
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDocument === 'privacy'}
            onClick={() => setActiveDocument('privacy')}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${
              activeDocument === 'privacy'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Aviso de privacidad
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-5 sm:px-7" role="tabpanel">
          {activeDocument === 'terms' ? (
            <div className="space-y-5">
              <p className={paragraphClass}>
                Al continuar como visitante, confirmas que pudiste consultar estos términos y aceptas las reglas de uso de AIREA. Si no estás de acuerdo, cierra esta ventana y no ingreses al servicio.
              </p>

              <section className={sectionClass}>
                <h3 className={headingClass}>1. Quién presta el servicio</h3>
                <p className={paragraphClass}>
                  AIREA (Observatorio Metropolitano de Calidad del Aire) es un proyecto digital operado por Jeffry Andrés Duarte Carrascal. Para consultas, solicitudes o reclamaciones: <a className="underline underline-offset-2" href="mailto:duartecarrascal42@gmail.com">duartecarrascal42@gmail.com</a>. AIREA no es una autoridad ambiental, una entidad médica ni un servicio de emergencias.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>2. Alcance y acceso</h3>
                <p className={paragraphClass}>
                  AIREA permite consultar mapas, estaciones, pronósticos, estimaciones de calidad del aire y orientación general. El acceso público sin cuenta es gratuito y no crea una cuenta ni una suscripción. Algunas funciones pueden requerir una cuenta, permisos del dispositivo o servicios de terceros.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>3. Datos ambientales y decisiones</h3>
                <p className={paragraphClass}>
                  Los valores pueden provenir de modelos, fuentes abiertas o estaciones disponibles; pueden ser estimados, incompletos, tardíos o distintos de una medición oficial en tu ubicación. AIREA identifica la fuente cuando está disponible, pero no garantiza exactitud, cobertura, continuidad ni idoneidad para una decisión particular. Contrasta alertas e instrucciones con las autoridades competentes.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>4. Salud y emergencias</h3>
                <p className={paragraphClass}>
                  El contenido y las respuestas automatizadas son información general, no diagnóstico, tratamiento ni consejo médico individual. No sustituyen la evaluación de profesionales de salud ni las alertas oficiales. Ante síntomas graves, busca atención médica o llama a los servicios de emergencia de tu localidad.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>5. Uso permitido</h3>
                <p className={paragraphClass}>
                  Usa el servicio de forma lícita y sin afectar su seguridad, disponibilidad o derechos de otras personas. No intentes acceder sin autorización a cuentas o sistemas, interferir con el servicio, suplantar identidades, introducir código malicioso ni reutilizar contenido de terceros en contra de sus licencias o de la ley.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>6. Fuentes, terceros y propiedad intelectual</h3>
                <p className={paragraphClass}>
                  AIREA puede enlazar o depender de servicios externos, que tienen sus propias condiciones y políticas. Sus datos y marcas pertenecen a sus respectivos titulares. El software, contenido, datos y marcas se rigen por los derechos y licencias que les sean aplicables; estos términos no anulan licencias de código abierto ni requisitos de atribución.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>7. Disponibilidad y responsabilidad</h3>
                <p className={paragraphClass}>
                  El servicio puede cambiar, interrumpirse o dejar de estar disponible por mantenimiento, fallas, cambios de fuentes o circunstancias fuera del control razonable del operador. En la medida permitida por la ley, AIREA no responde por decisiones tomadas únicamente con base en estimaciones o recomendaciones generales. Nada en estos términos elimina derechos irrenunciables de consumidores ni excluye responsabilidades que la ley no permita excluir.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>8. Datos personales</h3>
                <p className={paragraphClass}>
                  El aviso de privacidad, disponible en la pestaña siguiente, explica qué datos se usan y cómo ejercer tus derechos. Aceptar estos términos no equivale a autorizar de forma general el tratamiento de datos personales sensibles. La ubicación del dispositivo solo se solicita cuando activas esa función y con el permiso del navegador.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>9. Reclamaciones, ley aplicable y cambios</h3>
                <p className={paragraphClass}>
                  Puedes presentar preguntas, peticiones, quejas o reclamaciones al correo indicado en la sección 1. Estos términos se interpretan conforme a las leyes de Colombia, incluidas las normas imperativas de protección al consumidor. La aceptación electrónica se realiza mediante una acción afirmativa, de acuerdo con las reglas aplicables a mensajes de datos. Los cambios materiales se identificarán con una nueva versión y podrán requerir una nueva aceptación.
                </p>
              </section>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <p className={`${paragraphClass} text-xs`}>
                  Referencias: <a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306" target="_blank" rel="noreferrer">Ley 1480 de 2011</a> (Estatuto del Consumidor) y <a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4276" target="_blank" rel="noreferrer">Ley 527 de 1999</a> (mensajes de datos y comercio electrónico).
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <p className={paragraphClass}>
                Este aviso resume el tratamiento de datos personales de AIREA conforme a la Ley 1581 de 2012 y sus normas reglamentarias. No reemplaza las autorizaciones específicas que la ley exija para tratamientos particulares.
              </p>

              <section className={sectionClass}>
                <h3 className={headingClass}>Responsable y contacto</h3>
                <p className={paragraphClass}>
                  Responsable: Jeffry Andrés Duarte Carrascal, operador de AIREA. Canal para ejercer derechos: <a className="underline underline-offset-2" href="mailto:duartecarrascal42@gmail.com">duartecarrascal42@gmail.com</a>.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>Datos y finalidades</h3>
                <p className={paragraphClass}>
                  Si creas una cuenta, AIREA trata los datos que entregas en el registro y perfil —por ejemplo, nombre, correo, localidad, estación favorita, preferencias y perfil seleccionado— para crear y administrar la cuenta, personalizar funciones y proteger el servicio. Las credenciales se procesan para autenticación y no deben compartirse.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>Ubicación y asistente</h3>
                <p className={paragraphClass}>
                  La geolocalización es opcional. Si activas GPS, el navegador solicita permiso y las coordenadas se usan para consultar estimaciones; al usar el asistente con ubicación activa, la pregunta y la ubicación pueden enviarse al proveedor de IA configurado para producir una respuesta. No incluyas diagnósticos, documentos de identidad ni otra información sensible en el chat.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>Proveedores y transferencias</h3>
                <p className={paragraphClass}>
                  El servicio utiliza proveedores de alojamiento, base de datos, fuentes ambientales y, cuando está habilitado, IA generativa. Estos proveedores pueden tratar datos técnicos o los datos necesarios para prestar la función y podrían operar fuera de Colombia. AIREA debe sujetar cualquier transmisión o transferencia internacional a las condiciones y salvaguardas exigidas por la normativa colombiana; cada proveedor aplica además sus propias políticas.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>Datos sensibles y derechos</h3>
                <p className={paragraphClass}>
                  Algunos perfiles de salud o información que compartas pueden ser datos sensibles. Su entrega es opcional: no ingreses información médica que no sea necesaria. La aceptación de los términos no autoriza por sí sola el tratamiento de datos sensibles; cuando una función los requiera, debe solicitarse una autorización previa, expresa e informada por separado. Puedes conocer, actualizar o rectificar tus datos, solicitar prueba de autorización, pedir información sobre su uso, revocar la autorización o solicitar supresión cuando proceda, y presentar consultas o reclamos al correo de contacto. También puedes acudir a la Superintendencia de Industria y Comercio en los casos previstos por la ley.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>Conservación y almacenamiento local</h3>
                <p className={paragraphClass}>
                  Los datos de cuenta se conservan mientras sean necesarios para prestar el servicio, cumplir obligaciones legales o atender reclamaciones; puedes solicitar revisión o supresión al canal indicado, sujeto a las excepciones legales y técnicas. El tema visual y la versión aceptada de estos términos se guardan en el almacenamiento local del navegador. La aceptación como visitante no se envía al servidor ni constituye un registro autenticado de identidad.
                </p>
              </section>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <p className={`${paragraphClass} text-xs`}>
                  Referencias: <a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981" target="_blank" rel="noreferrer">Ley 1581 de 2012</a> y <a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646" target="_blank" rel="noreferrer">Decreto 1377 de 2013</a>.
                </p>
              </div>
            </div>
          )}
        </div>

        <footer className="border-t border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-700 dark:bg-slate-900 sm:px-7">
          {acceptanceRequired ? (
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0 accent-emerald-700"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                />
                <span>He leído y acepto los Términos y condiciones para acceder como visitante. Entiendo que esto no sustituye una autorización separada para datos personales sensibles.</span>
              </label>
              <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  No acepto
                </button>
                <button
                  type="button"
                  onClick={onAcceptTerms}
                  disabled={!termsAccepted}
                  className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300"
                >
                  Acepto y continuar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
              >
                Cerrar
              </button>
            </div>
          )}
        </footer>
      </section>
    </div>
  );
};
