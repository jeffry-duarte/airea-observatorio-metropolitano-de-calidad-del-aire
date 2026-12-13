/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import { useLanguage } from '../i18n';

export const TERMS_VERSION = '2026-12-03';

type LegalDocument = 'terms' | 'privacy';

interface LegalDocumentsModalProps {
  isOpen: boolean;
  acceptanceRequired: boolean;
  acceptanceContext: 'guest' | 'registration';
  onClose: () => void;
  onAcceptTerms: () => void;
}

const sectionClass = 'space-y-2';
const headingClass = 'text-sm font-bold text-slate-950 dark:text-white';
const paragraphClass = 'text-sm leading-relaxed text-slate-700 dark:text-slate-200';

export const LegalDocumentsModal: React.FC<LegalDocumentsModalProps> = ({
  isOpen,
  acceptanceRequired,
  acceptanceContext,
  onClose,
  onAcceptTerms
}) => {
  const { language } = useLanguage();
  const copy = (spanish: string, english: string) => language === 'en' ? english : spanish;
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
      className="airea-overlay-enter fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-documents-title"
    >
      <section
        className="airea-panel-enter flex max-h-[92vh] min-h-0 w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-950"
        style={{ maxHeight: '92dvh' }}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-700 sm:gap-4 sm:px-7 sm:py-4">
          <div className="flex min-w-0 items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div className="min-w-0">
              <h2 id="legal-documents-title" className="break-words text-base font-bold text-slate-950 dark:text-white sm:text-lg">
                {copy('Términos y privacidad de AIREA', 'AIREA terms and privacy')}
              </h2>
              <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-300">
                {copy('Versión', 'Version')} {TERMS_VERSION} · {copy('Vigente desde el 3 de diciembre de 2026', 'Effective December 3, 2026')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label={copy('Cerrar términos y privacidad', 'Close terms and privacy')}
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div
          className="flex shrink-0 flex-wrap gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-700 sm:px-7"
          role="tablist"
          aria-label={copy('Documentos legales', 'Legal documents')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeDocument === 'terms'}
            onClick={() => setActiveDocument('terms')}
            className={`inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2 text-center text-xs font-semibold leading-snug sm:flex-none sm:px-3 sm:text-sm ${
              activeDocument === 'terms'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="h-4 w-4" />
            {copy('Términos y condiciones', 'Terms and conditions')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDocument === 'privacy'}
            onClick={() => setActiveDocument('privacy')}
            className={`min-w-0 flex-1 rounded-lg px-2 py-2 text-center text-xs font-semibold leading-snug sm:flex-none sm:px-3 sm:text-sm ${
              activeDocument === 'privacy'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {copy('Aviso de privacidad', 'Privacy notice')}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-7 sm:py-5" role="tabpanel">
          {activeDocument === 'terms' ? (
            <div className="space-y-5">
              <p className={paragraphClass}>
                {copy(
                  acceptanceContext === 'registration'
                    ? 'Antes de crear una cuenta, revisa estos términos y el aviso de privacidad. Para continuar con el registro, debes aceptarlos.'
                    : 'Al continuar como visitante, confirmas que pudiste consultar estos términos y aceptas las reglas de uso de AIREA. Si no estás de acuerdo, cierra esta ventana y no ingreses al servicio.',
                  acceptanceContext === 'registration'
                    ? 'Before creating an account, review these terms and the privacy notice. You must accept them to continue with registration.'
                    : 'By continuing as a guest, you confirm that you have had the opportunity to review these terms and accept the rules for using AIREA. If you do not agree, close this window and do not use the service.'
                )}
              </p>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('1. Quién presta el servicio', '1. Service provider')}</h3>
                <p className={paragraphClass}>
                  {copy('AIREA (Observatorio Metropolitano de Calidad del Aire) es un proyecto digital operado por Jeffry Andrés Duarte Carrascal. Para consultas, solicitudes o reclamaciones: ', 'AIREA (Metropolitan Air Quality Observatory) is a digital project operated by Jeffry Andrés Duarte Carrascal. For questions, requests, or complaints, contact ')}
                  <a className="underline underline-offset-2" href="mailto:duartecarrascal42@gmail.com">duartecarrascal42@gmail.com</a>
                  {copy('. AIREA no es una autoridad ambiental, una entidad médica ni un servicio de emergencias.', '. AIREA is not an environmental authority, a medical provider, or an emergency service.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('2. Alcance y acceso', '2. Scope and access')}</h3>
                <p className={paragraphClass}>
                  {copy('AIREA permite consultar mapas, estaciones, pronósticos, estimaciones de calidad del aire y orientación general. El acceso público sin cuenta es gratuito y no crea una cuenta ni una suscripción. Algunas funciones pueden requerir una cuenta, permisos del dispositivo o servicios de terceros.', 'AIREA provides maps, stations, forecasts, air quality estimates, and general guidance. Public access without an account is free and does not create an account or subscription. Some features may require an account, device permissions, or third-party services.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('3. Datos ambientales y decisiones', '3. Environmental data and decisions')}</h3>
                <p className={paragraphClass}>
                  {copy('Los valores pueden provenir de modelos, fuentes abiertas o estaciones disponibles; pueden ser estimados, incompletos, tardíos o distintos de una medición oficial en tu ubicación. AIREA identifica la fuente cuando está disponible, pero no garantiza exactitud, cobertura, continuidad ni idoneidad para una decisión particular. Contrasta alertas e instrucciones con las autoridades competentes.', 'Values may come from models, open data sources, or available stations; they may be estimates, incomplete, delayed, or different from an official measurement at your location. AIREA identifies the source when available but does not guarantee accuracy, coverage, continuity, or suitability for any particular decision. Verify alerts and instructions with the relevant authorities.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('4. Salud y emergencias', '4. Health and emergencies')}</h3>
                <p className={paragraphClass}>
                  {copy('El contenido y las respuestas automatizadas son información general, no diagnóstico, tratamiento ni consejo médico individual. No sustituyen la evaluación de profesionales de salud ni las alertas oficiales. Ante síntomas graves, busca atención médica o llama a los servicios de emergencia de tu localidad.', 'Content and automated responses are general information, not a diagnosis, treatment, or individual medical advice. They do not replace assessment by a health professional or official alerts. For severe symptoms, seek medical care or contact your local emergency services.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('5. Uso permitido', '5. Permitted use')}</h3>
                <p className={paragraphClass}>
                  {copy('Usa el servicio de forma lícita y sin afectar su seguridad, disponibilidad o derechos de otras personas. No intentes acceder sin autorización a cuentas o sistemas, interferir con el servicio, suplantar identidades, introducir código malicioso ni reutilizar contenido de terceros en contra de sus licencias o de la ley.', 'Use the service lawfully and without compromising its security, availability, or other people’s rights. Do not attempt unauthorized access to accounts or systems, interfere with the service, impersonate others, introduce malicious code, or reuse third-party content contrary to its licenses or the law.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('6. Fuentes, terceros y propiedad intelectual', '6. Sources, third parties, and intellectual property')}</h3>
                <p className={paragraphClass}>
                  {copy('AIREA puede enlazar o depender de servicios externos, que tienen sus propias condiciones y políticas. Sus datos y marcas pertenecen a sus respectivos titulares. El software, contenido, datos y marcas se rigen por los derechos y licencias que les sean aplicables; estos términos no anulan licencias de código abierto ni requisitos de atribución.', 'AIREA may link to or rely on external services, which have their own terms and policies. Their data and trademarks belong to their respective owners. Software, content, data, and trademarks are governed by the rights and licenses that apply to them; these terms do not override open-source licenses or attribution requirements.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('7. Disponibilidad y responsabilidad', '7. Availability and liability')}</h3>
                <p className={paragraphClass}>
                  {copy('El servicio puede cambiar, interrumpirse o dejar de estar disponible por mantenimiento, fallas, cambios de fuentes o circunstancias fuera del control razonable del operador. En la medida permitida por la ley, AIREA no responde por decisiones tomadas únicamente con base en estimaciones o recomendaciones generales. Nada en estos términos elimina derechos irrenunciables de consumidores ni excluye responsabilidades que la ley no permita excluir.', 'The service may change, be interrupted, or become unavailable due to maintenance, failures, source changes, or circumstances beyond the operator’s reasonable control. To the extent permitted by law, AIREA is not liable for decisions based solely on estimates or general recommendations. Nothing in these terms removes non-waivable consumer rights or excludes liability that cannot legally be excluded.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('8. Datos personales', '8. Personal data')}</h3>
                <p className={paragraphClass}>
                  {copy('El aviso de privacidad, disponible en la pestaña siguiente, explica qué datos se usan y cómo ejercer tus derechos. Aceptar estos términos no equivale a autorizar de forma general el tratamiento de datos personales sensibles. La ubicación del dispositivo solo se solicita cuando activas esa función y con el permiso del navegador.', 'The privacy notice in the next tab explains what data is used and how to exercise your rights. Accepting these terms is not general consent to process sensitive personal data. Device location is requested only when you enable that feature and grant browser permission.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('9. Reclamaciones, ley aplicable y cambios', '9. Complaints, governing law, and changes')}</h3>
                <p className={paragraphClass}>
                  {copy('Puedes presentar preguntas, peticiones, quejas o reclamaciones al correo indicado en la sección 1. Estos términos se interpretan conforme a las leyes de Colombia, incluidas las normas imperativas de protección al consumidor. La aceptación electrónica se realiza mediante una acción afirmativa, de acuerdo con las reglas aplicables a mensajes de datos. Los cambios materiales se identificarán con una nueva versión y podrán requerir una nueva aceptación.', 'You may submit questions, requests, complaints, or claims to the email address in section 1. These terms are interpreted under the laws of Colombia, including mandatory consumer protection rules. Electronic acceptance is given through an affirmative action, in accordance with the rules applicable to data messages. Material changes will be identified by a new version and may require renewed acceptance.')}
                </p>
              </section>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <p className={`${paragraphClass} text-xs`}>
                  {copy('Referencias: ', 'References: ')}<a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306" target="_blank" rel="noreferrer">Ley 1480 de 2011</a> {copy('(Estatuto del Consumidor) y ', '(Consumer Statute) and ')}<a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4276" target="_blank" rel="noreferrer">Ley 527 de 1999</a> {copy('(mensajes de datos y comercio electrónico).', '(data messages and electronic commerce).')}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <p className={paragraphClass}>
                {copy('Este aviso resume el tratamiento de datos personales de AIREA conforme a la Ley 1581 de 2012 y sus normas reglamentarias. No reemplaza las autorizaciones específicas que la ley exija para tratamientos particulares.', 'This notice summarizes AIREA’s processing of personal data under Law 1581 of 2012 and its implementing regulations. It does not replace any specific consent required by law for particular processing activities.')}
              </p>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('Responsable y contacto', 'Data controller and contact')}</h3>
                <p className={paragraphClass}>
                  {copy('Responsable: Jeffry Andrés Duarte Carrascal, operador de AIREA. Canal para ejercer derechos: ', 'Data controller: Jeffry Andrés Duarte Carrascal, AIREA operator. To exercise your rights, contact ')}<a className="underline underline-offset-2" href="mailto:duartecarrascal42@gmail.com">duartecarrascal42@gmail.com</a>.
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('Datos y finalidades', 'Data and purposes')}</h3>
                <p className={paragraphClass}>
                  {copy('Si creas una cuenta, AIREA trata los datos que entregas en el registro y perfil —por ejemplo, nombre, correo, localidad, estación favorita, preferencias y perfil seleccionado— para crear y administrar la cuenta, personalizar funciones y proteger el servicio. Las credenciales se procesan para autenticación y no deben compartirse.', 'If you create an account, AIREA processes the information you provide during registration and in your profile—for example, your name, email, locality, favorite station, preferences, and selected profile—to create and manage your account, personalize features, and protect the service. Login credentials are processed for authentication and should not be shared.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('Ubicación y asistente', 'Location and assistant')}</h3>
                <p className={paragraphClass}>
                  {copy('La geolocalización es opcional. Si activas GPS, el navegador solicita permiso y las coordenadas se usan para consultar estimaciones; al usar el asistente con ubicación activa, la pregunta y la ubicación pueden enviarse al proveedor de IA configurado para producir una respuesta. No incluyas diagnósticos, documentos de identidad ni otra información sensible en el chat.', 'Geolocation is optional. If you enable GPS, your browser will request permission and your coordinates will be used to retrieve estimates. If you use the assistant while location is active, your question and location may be sent to the configured AI provider to generate a response. Do not include diagnoses, identity documents, or other sensitive information in the chat.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('Proveedores y transferencias', 'Service providers and transfers')}</h3>
                <p className={paragraphClass}>
                  {copy('El servicio utiliza proveedores de alojamiento, base de datos, fuentes ambientales y, cuando está habilitado, IA generativa. Estos proveedores pueden tratar datos técnicos o los datos necesarios para prestar la función y podrían operar fuera de Colombia. AIREA debe sujetar cualquier transmisión o transferencia internacional a las condiciones y salvaguardas exigidas por la normativa colombiana; cada proveedor aplica además sus propias políticas.', 'The service uses hosting, database, environmental data, and—when enabled—generative AI providers. These providers may process technical data or information needed to deliver their service, and may operate outside Colombia. AIREA must ensure that any international transmission or transfer meets the conditions and safeguards required by Colombian law; each provider also applies its own policies.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('Datos sensibles y derechos', 'Sensitive data and your rights')}</h3>
                <p className={paragraphClass}>
                  {copy('Algunos perfiles de salud o información que compartas pueden ser datos sensibles. Su entrega es opcional: no ingreses información médica que no sea necesaria. La aceptación de los términos no autoriza por sí sola el tratamiento de datos sensibles; cuando una función los requiera, debe solicitarse una autorización previa, expresa e informada por separado. Puedes conocer, actualizar o rectificar tus datos, solicitar prueba de autorización, pedir información sobre su uso, revocar la autorización o solicitar supresión cuando proceda, y presentar consultas o reclamos al correo de contacto. También puedes acudir a la Superintendencia de Industria y Comercio en los casos previstos por la ley.', 'Some health profiles or information you share may constitute sensitive data. Providing it is optional; do not enter medical information that is not necessary. Accepting these terms does not by itself authorize the processing of sensitive data. If a feature requires such data, separate prior, explicit, and informed consent must be requested. You may access, update, or correct your data; request proof of consent or information about its use; withdraw consent or request deletion where applicable; and submit questions or complaints using the contact email. You may also contact the Superintendence of Industry and Commerce in cases provided for by law.')}
                </p>
              </section>

              <section className={sectionClass}>
                <h3 className={headingClass}>{copy('Conservación y almacenamiento local', 'Retention and local storage')}</h3>
                <p className={paragraphClass}>
                  {copy('Los datos de cuenta se conservan mientras sean necesarios para prestar el servicio, cumplir obligaciones legales o atender reclamaciones; puedes solicitar revisión o supresión al canal indicado, sujeto a las excepciones legales y técnicas. El tema visual y la versión aceptada de estos términos se guardan en el almacenamiento local del navegador. La aceptación como visitante no se envía al servidor ni constituye un registro autenticado de identidad.', 'Account data is retained for as long as needed to provide the service, meet legal obligations, or handle claims. You may request a review or deletion using the contact channel above, subject to legal and technical exceptions. The visual theme and accepted terms version are stored in your browser’s local storage. Guest acceptance is not sent to the server and is not an authenticated identity record.')}
                </p>
              </section>

              <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
                <p className={`${paragraphClass} text-xs`}>
                  {copy('Referencias: ', 'References: ')}<a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981" target="_blank" rel="noreferrer">Ley 1581 de 2012</a> {copy('y ', 'and ')}<a className="underline" href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646" target="_blank" rel="noreferrer">Decreto 1377 de 2013</a>.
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
                <span>
                  {acceptanceContext === 'registration'
                    ? copy('He leído y acepto los Términos y condiciones para crear una cuenta. Entiendo que esto no sustituye una autorización separada para datos personales sensibles.', 'I have read and accept the Terms and Conditions to create an account. I understand this does not replace separate consent for sensitive personal data.')
                    : copy('He leído y acepto los Términos y condiciones para acceder como visitante. Entiendo que esto no sustituye una autorización separada para datos personales sensibles.', 'I have read and accept the Terms and Conditions for guest access. I understand this does not replace separate consent for sensitive personal data.')}
                </span>
              </label>
              <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {copy('No acepto', 'I do not accept')}
                </button>
                <button
                  type="button"
                  onClick={onAcceptTerms}
                  disabled={!termsAccepted}
                  className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300"
                >
                  {copy('Acepto y continuar', 'Accept and continue')}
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
                {copy('Cerrar', 'Close')}
              </button>
            </div>
          )}
        </footer>
      </section>
    </div>
  );
};
