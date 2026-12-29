/**
 * The legal texts of Mockio for companies: the terms a company accepts, and
 * the privacy notice its employees read before practising.
 *
 * Spanish only, like every company screen: the pilots are in Lima, under
 * Peruvian law (Ley 29733 and its regulation, DS 016-2024-JUS). They are a
 * draft for a lawyer to review, not a reviewed text.
 *
 * The same two rules as content.ts. Every claim about data is what the code
 * does: no audio is stored (org-practice.ts keeps the transcript and the
 * result), the providers are the ones the company practice calls, and the
 * price is the one in org-billing.ts. And nothing only the operator knows is
 * made up: those are placeholders, and the page says it is unfinished while
 * any is left.
 */
import { PLACEHOLDER, type LegalDocument } from "./content";

/** Facts for the company documents only Mockio's owner can supply. */
export const COMPANY_OPERATOR = {
  /** The registered company that signs with the client. */
  legalName: "[COMPLETAR: razón social]",
  ruc: "[COMPLETAR: RUC]",
  address: "[COMPLETAR: domicilio fiscal]",
  /** The code the Autoridad Nacional de Protección de Datos Personales gives the data bank. */
  dataBank: "[COMPLETAR: código de inscripción del banco de datos ante la ANPD]",
  email: "hello@getmockio.com",
} as const;

export const COMPANY_UPDATED = "2026-12-29";

export function companyDraft(): boolean {
  return Object.values(COMPANY_OPERATOR).some((value) => value.includes(PLACEHOLDER));
}

const who = () => `${COMPANY_OPERATOR.legalName}, con RUC ${COMPANY_OPERATOR.ruc} y domicilio en ${COMPANY_OPERATOR.address} ("Mockio")`;

export function companyTerms(): LegalDocument {
  return {
    title: "Términos de Mockio para empresas",
    intro: `Estos términos rigen el uso de Mockio para empresas entre ${who()} y la empresa que lo contrata ("la empresa"). Son aparte de los términos de la app de Mockio para personas.`,
    updated: COMPANY_UPDATED,
    sections: [
      {
        heading: "El servicio",
        body: [
          "Mockio permite que los empleados de la empresa practiquen llamadas con un cliente simulado por voz, que cada práctica se califique contra la lista de control que la empresa aprueba, y que sus jefes vean los resultados.",
          "Los escenarios los arma la empresa, a partir de plantillas, de su propio guion o manual, o de una descripción. Una persona de la empresa los revisa y aprueba antes de que los vea un empleado. La calificación la hace un modelo de inteligencia artificial y puede equivocarse: es una herramienta de práctica, no una evaluación de desempeño laboral.",
        ],
      },
      {
        heading: "Precio y pago",
        body: [
          "S/59 al mes más IGV por hasta 20 empleados activos, y S/2.50 más IGV por cada empleado activo desde el 21. Cada empleado tiene 60 minutos de práctica al mes incluidos.",
          "Un empleado activo es el que hizo al menos una llamada de práctica en el mes calendario, en hora de Lima. El que no practicó no se cobra, y un mes en que nadie practicó cuesta S/0.",
          "Cada mes se cierra una cuenta, que se paga hasta el día 10 del mes siguiente, por Mercado Pago o por transferencia. Si sigue sin pagarse después de esa fecha, los empleados no pueden empezar prácticas nuevas hasta que se pague; los resultados guardados siguen disponibles.",
          "El piloto, cuando se contrata, cuesta S/199 más IGV por 30 días, para hasta 30 empleados. Si la empresa sigue después del piloto, ese monto se descuenta de su primera cuenta mensual.",
        ],
      },
      {
        heading: "Lo que hace la empresa",
        body: [
          [
            "Informar a sus empleados, antes de que practiquen, que la empresa ve sus prácticas. Mockio muestra ese aviso a cada empleado y le pide aceptarlo antes de entrar.",
            "Subir solo guiones y manuales que tenga derecho a usar, y no pedir escenarios para engañar, amenazar o acosar a clientes. Mockio rechaza esos pedidos.",
            "No escribir en los escenarios datos reales de sus clientes: los clientes de la práctica son ficticios.",
            "Cuidar el acceso de sus administradores y jefes, y quitar a quien deja la empresa.",
          ],
        ],
      },
      {
        heading: "Confidencialidad y datos",
        body: [
          "El guion, el manual y los escenarios de la empresa son confidenciales. Se guardan separados de los de otras empresas, que no pueden verlos, y Mockio no los usa para entrenar modelos de inteligencia artificial. Para que las prácticas funcionen, su contenido se envía a los proveedores que nombra el aviso de privacidad para empleados, que lo tratan según sus propias condiciones.",
          "Mockio no guarda el audio de las prácticas. Guarda la transcripción, el puntaje y el resultado de la lista de control.",
          "Respecto de los datos de sus empleados, la empresa decide para qué se usan y Mockio los trata por su encargo, según el aviso de privacidad para empleados, que es parte de estos términos.",
          "Si Mockio detecta un incidente de seguridad que afecte datos de la empresa, se lo avisa en un plazo de 48 horas desde que lo conoce.",
        ],
      },
      {
        heading: "Duración y fin",
        body: [
          "El servicio es de mes a mes y la empresa puede dejarlo cuando quiera, escribiendo a " + COMPANY_OPERATOR.email + ". Se paga la cuenta del mes en curso, sin penalidad.",
          "Al terminar, la empresa puede pedir una copia de sus resultados. Mockio borra sus escenarios, manuales y prácticas dentro de los 30 días siguientes, salvo lo que la ley obligue a conservar, como los comprobantes de pago.",
        ],
      },
      {
        heading: "Responsabilidad",
        body: [
          "Mockio se ofrece tal cual, y se hace lo razonable para que funcione sin interrupciones. Lo que Mockio responde ante la empresa por cualquier reclamo se limita a lo que la empresa pagó en los 3 meses anteriores al hecho que lo origina.",
        ],
      },
      {
        heading: "Ley y controversias",
        body: ["Estos términos se rigen por las leyes del Perú. Cualquier controversia se resuelve ante los jueces de Lima Metropolitana."],
      },
    ],
  };
}

export function employeePrivacy(): LegalDocument {
  return {
    title: "Privacidad para empleados que practican en Mockio",
    intro: `Tu empresa usa Mockio para que practiques llamadas. Este aviso explica qué datos tuyos se tratan, quién los ve y qué derechos tienes, según la Ley 29733 de Protección de Datos Personales y su reglamento. Tu empresa decide usar Mockio; ${who()} trata tus datos por encargo de ella. Banco de datos inscrito con el código ${COMPANY_OPERATOR.dataBank}.`,
    updated: COMPANY_UPDATED,
    sections: [
      {
        heading: "Qué datos se tratan",
        body: [
          [
            "Tu nombre, tu correo y el equipo al que perteneces en tu empresa.",
            "Lo que dices en cada práctica, como texto: la transcripción de la llamada.",
            "El resultado de cada práctica: el puntaje, qué pasos del guion cumpliste, tu ritmo al hablar y cuántos minutos practicaste.",
          ],
          "No se guarda el audio de tu voz. Mientras hablas, el audio se manda a transcribir y no se conserva.",
        ],
      },
      {
        heading: "Para qué",
        body: ["Para que practiques, para darte tu resultado y para que tu empresa vea cómo va tu preparación. No se usan para publicidad ni se venden."],
      },
      {
        heading: "Quién los ve",
        body: [
          "Tú ves todas tus prácticas. Tu jefe de equipo y los administradores de tu empresa ven tu transcripción, tu puntaje y tu resultado; no escuchan tu voz, porque no se guarda.",
          "Lo que practicas para tu trabajo queda en el espacio de tu empresa, separado de cualquier uso personal que hagas de Mockio. Si dejas la empresa, se te quita del espacio y tus prácticas de trabajo quedan para la empresa.",
        ],
      },
      {
        heading: "Proveedores fuera del Perú",
        body: [
          "Para funcionar, Mockio usa estos proveedores, con servidores fuera del Perú, principalmente en Estados Unidos. Cada uno recibe solo lo que necesita para su parte:",
          [
            "Groq — hace hablar al cliente simulado, califica la práctica y transcribe tu voz. Recibe el texto de la llamada y el audio de tu micrófono mientras hablas. Según sus propias condiciones publicadas, no guarda esto por defecto, y puede conservarlo hasta 30 días para resolver una falla o investigar un abuso.",
            "DeepInfra — lee en voz alta al cliente simulado. Recibe solo el texto que dice el cliente, nunca tu voz.",
            "Tu navegador — se encarga de la voz si los servicios anteriores no están disponibles. En Chrome, eso significa que Google recibe el audio de tu micrófono.",
            "Railway — aloja el servidor y la base de datos donde se guardan tus prácticas.",
            "Resend — envía el código de acceso a tu correo.",
          ],
        ],
      },
      {
        heading: "Cuánto tiempo",
        body: ["Mientras tu empresa use Mockio. Cuando deja de usarlo, sus prácticas se borran dentro de los 30 días siguientes."],
      },
      {
        heading: "Tus derechos",
        body: [
          `Puedes pedir acceder a tus datos, corregirlos, cancelarlos u oponerte a su tratamiento escribiendo a ${COMPANY_OPERATOR.email}. Te respondemos dentro de los plazos de la ley. Como estos datos son parte de tu trabajo, puede que tengamos que coordinar el pedido con tu empresa. Si no quedas conforme, puedes acudir a la Autoridad Nacional de Protección de Datos Personales.`,
        ],
      },
    ],
  };
}
