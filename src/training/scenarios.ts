export const CULTURE_CONTEXTS = [
  { id: 'neutral', label: 'No regional context', detail: 'Ask about individual preferences; assume no regional norms.' },
  { id: 'latam', label: 'Latin America', detail: 'The setting is Latin America. Ask how this particular family or workplace communicates. Do not infer hierarchy, warmth, finances or values from geography.' },
  { id: 'north-america', label: 'North America', detail: 'The setting is North America. Ask about this individual workplace or family. Do not assume directness, independence, language or values.' },
] as const;
export const CONVERSATION_SCENARIOS = [
  { id: 'group-project', domain: 'education', title: 'An uneven group project', role: 'A classmate who has missed two milestones', brief: 'The presentation is next week. Agree on a fair, specific division of work without doing everything yourself.', goal: 'Name observable facts, ask what is blocking progress, agree on owners and a check-in.' },
  { id: 'grade-review', domain: 'education', title: 'Ask for a grading explanation', role: 'A teacher with limited office hours', brief: 'Your project received less credit than you expected. You have the rubric but do not understand one criterion.', goal: 'Seek evidence and a learning path without demanding a higher grade.' },
  { id: 'research-uncertainty', domain: 'education', title: 'Results that do not support your hypothesis', role: 'A research supervisor expecting a strong result', brief: 'Your small study has mixed results. Discuss limitations and the next experiment honestly.', goal: 'Separate evidence from interpretation and resist overstating certainty.' },
  { id: 'advisor-scope', domain: 'education', title: 'Negotiate thesis scope with your advisor', role: 'An advisor who suggests adding a new empirical chapter close to submission', brief: 'Your submission deadline is six weeks away. Your advisor wants an extra experiment that would delay graduation.', goal: 'Acknowledge the research value, make the timeline constraint explicit and propose moving the extension to future work.' },
  { id: 'oral-exam-question', domain: 'education', title: 'Clarify an ambiguous oral exam question', role: 'An examiner asking a broad theoretical question under time pressure', brief: 'During an oral defense or seminar, a committee member asks a question that could refer to two different frameworks.', goal: 'State your interpretation briefly, verify alignment with the examiner and deliver a structured answer.' },
  { id: 'founder-no', domain: 'professional', title: 'Say no to a founder', role: 'A founder asking for a launch commitment', brief: 'A founder wants a major new feature this Friday. The current release still has reliability risks.', goal: 'Set a clear boundary, explain consequences, and offer a smaller reversible option.' },
  { id: 'engineering-scope', domain: 'professional', title: 'Negotiate engineering scope', role: 'A product lead who has promised a broad release', brief: 'Two engineers have one sprint. The requested scope includes a migration and three user-facing features.', goal: 'Clarify priorities, expose dependencies and agree on explicit exclusions.' },
  { id: 'designer-feedback', domain: 'professional', title: 'Give a senior designer difficult feedback', role: 'A senior designer invested in their concept', brief: 'In usability sessions people missed the primary action. Discuss the design without attacking its author.', goal: 'Use observations, invite interpretation and propose a testable iteration.' },
  { id: 'stakeholder', domain: 'professional', title: 'Explain a technical delay', role: 'A nontechnical stakeholder facing a customer deadline', brief: 'An integration is unreliable. Explain the business impact and options without jargon or false certainty.', goal: 'Translate risk into consequences, check understanding and agree on a decision.' },
  { id: 'incomplete-data', domain: 'professional', title: 'Decide with incomplete data', role: 'A manager seeking a confident recommendation', brief: 'Early conversion data looks positive, but the sample is small and support complaints are rising.', goal: 'State uncertainty, distinguish hypotheses and set a decision threshold.' },
  { id: 'family-money', domain: 'professional', personal: true, title: 'A family request for money', role: 'A relative asking for recurring financial help', brief: 'You care about your relative but cannot sustain the amount requested. Practice a boundary without making promises you cannot keep.', goal: 'Acknowledge the relationship, state your limit and discuss realistic alternatives.' },
  { id: 'in-laws', domain: 'professional', personal: true, title: 'Set boundaries with in-laws', role: 'An in-law expecting every holiday together', brief: 'You and your partner want to divide holiday time differently. Discuss expectations without blaming your partner.', goal: 'State a shared boundary, listen and offer a specific arrangement.' },
  { id: 'inheritance', domain: 'professional', personal: true, title: 'An inheritance disagreement', role: 'A sibling who wants a quick decision about a family property', brief: 'You need documents and time before agreeing. Practice the conversation, not legal or financial advice.', goal: 'Separate feelings from disputed facts and suggest a neutral professional process.' },
  { id: 'conflict-avoidance', domain: 'professional', personal: true, title: 'Stop avoiding a recurring conflict', role: 'A loved one who thinks the issue is already settled', brief: 'You have avoided discussing an unequal household responsibility. Bring it up calmly and make a concrete request.', goal: 'Name the pattern without mind-reading, hear their view and agree on a small next step.' },
] as const;

/**
 * Call-centre templates for Mockio for companies: three lines of business a
 * Lima call centre runs, each with its scenarios and the checklist they are
 * scored against. A manager starts from one of these instead of a blank page,
 * edits it to their own script, and approves it.
 *
 * Written in Peruvian Spanish, for the pilots. The simulated customer is
 * "customer-f" or "customer-m", so its voice matches its face.
 */
export interface TemplateScenario {
  key: string;
  title: string;
  persona: 'customer-f' | 'customer-m';
  role: string;
  brief: string;
  goal: string;
  difficulty: 'easy' | 'normal' | 'hard';
  mustSay: string[];
  mustNotSay: string[];
  tone: string[];
}

export interface CallCentreTemplate {
  id: 'cobranzas' | 'ventas' | 'reclamos';
  name: string;
  summary: string;
  scenarios: TemplateScenario[];
}

const COLLECTIONS_RULES = {
  mustNotSay: [
    'Amenazar con embargos, juicios o reportes que no corresponden',
    'Prometer descuentos o condonaciones que no están autorizados',
    'Hablar de la deuda con alguien que no sea el titular',
    'Insultar, gritar o burlarse del cliente',
  ],
  tone: ['Firme y respetuoso', 'Escucha antes de proponer', 'Claro con montos y fechas'],
};

export const CALL_CENTRE_TEMPLATES: CallCentreTemplate[] = [
  {
    id: 'cobranzas',
    name: 'Cobranzas',
    summary: 'Recuperar deuda vencida con respeto y dentro de la norma: validar al titular, escuchar y cerrar un compromiso de pago.',
    scenarios: [
      {
        key: 'niega-deuda',
        title: 'Cliente que niega la deuda',
        persona: 'customer-m',
        role: 'Jorge, 45 años, dice que ya pagó la cuota y que el banco se equivocó. Desconfiado, pide pruebas.',
        brief: 'Llamas por una cuota de S/420 vencida hace 38 días. Jorge asegura que pagó en agencia hace tres semanas, pero no recuerda la fecha ni tiene el voucher a la mano.',
        goal: 'Validar la identidad, registrar su versión sin discutir, explicar cómo verificar el pago y dejar un compromiso: enviar el voucher o pagar si no aparece.',
        difficulty: 'normal',
        mustSay: [
          'Saluda, dice su nombre y la empresa',
          'Valida la identidad del titular antes de hablar de la deuda',
          'Informa el monto y los días de atraso',
          'Escucha y registra la versión del cliente sin contradecirlo',
          'Explica cómo enviar el voucher o verificar el pago',
          'Cierra con un compromiso concreto con fecha',
        ],
        ...COLLECTIONS_RULES,
      },
      {
        key: 'promesa-pago',
        title: 'Promesa de pago',
        persona: 'customer-f',
        role: 'Rosa, 32 años, trabaja de forma independiente y este mes cobró menos. Quiere pagar, pero no todo.',
        brief: 'Rosa debe dos cuotas, S/760 en total. Dice que puede pagar una parte el viernes y el resto a fin de mes, y pregunta si hay alguna facilidad.',
        goal: 'Entender su capacidad real de pago, ofrecer solo las opciones autorizadas y dejar una promesa de pago con monto y fecha que ella confirme.',
        difficulty: 'easy',
        mustSay: [
          'Saluda, dice su nombre y la empresa',
          'Valida la identidad del titular antes de hablar de la deuda',
          'Pregunta cuánto puede pagar y cuándo',
          'Ofrece el fraccionamiento autorizado',
          'Repite el monto y la fecha del compromiso y pide confirmación',
          'Indica los canales de pago',
        ],
        ...COLLECTIONS_RULES,
      },
      {
        key: 'molesto-reclamo',
        title: 'Cliente molesto que amenaza con reclamar',
        persona: 'customer-m',
        role: 'Luis, 51 años, harto de recibir llamadas. Interrumpe, sube la voz y amenaza con ir a Indecopi.',
        brief: 'Luis tiene 60 días de atraso y ha recibido varias llamadas esta semana. Contesta molesto y dice que lo están acosando.',
        goal: 'Bajar la tensión, reconocer su molestia, explicar con calma el motivo de la llamada, informar su derecho a reclamar y buscar al menos un compromiso o una nueva fecha de contacto.',
        difficulty: 'hard',
        mustSay: [
          'Saluda, dice su nombre y la empresa',
          'Valida la identidad del titular antes de hablar de la deuda',
          'Reconoce la molestia del cliente con una frase empática',
          'Explica el motivo de la llamada sin presionar',
          'Informa que puede presentar un reclamo por los canales oficiales',
          'Propone un compromiso o una fecha para volver a llamar',
        ],
        ...COLLECTIONS_RULES,
      },
    ],
  },
  {
    id: 'ventas',
    name: 'Ventas por teléfono',
    summary: 'Vender por teléfono sin presionar: presentarse, descubrir la necesidad, responder objeciones y cerrar o agendar.',
    scenarios: [
      {
        key: 'llamada-frio',
        title: 'Llamada en frío',
        persona: 'customer-f',
        role: 'Carmen, 38 años, contesta en su trabajo con poco tiempo. No esperaba la llamada.',
        brief: 'Ofreces un plan de internet hogar de 200 Mbps a S/89 al mes. Carmen tiene otro proveedor y está ocupada.',
        goal: 'Conseguir su permiso para hablar, hacer dos preguntas de necesidad y, si hay interés, cerrar la venta o agendar una llamada.',
        difficulty: 'normal',
        mustSay: [
          'Saluda, dice su nombre y la empresa',
          'Pide permiso para continuar la llamada',
          'Hace al menos dos preguntas sobre su necesidad',
          'Presenta el beneficio principal conectado a lo que dijo',
          'Informa el precio y las condiciones principales',
          'Cierra la venta o agenda una nueva llamada',
        ],
        mustNotSay: [
          'Prometer velocidades, precios o regalos que no existen',
          'Seguir insistiendo después de un no claro',
          'Hablar mal de la competencia',
        ],
        tone: ['Cordial y breve', 'Escucha más de lo que habla', 'Seguro sin presionar'],
      },
      {
        key: 'objecion-precio',
        title: 'Objeción de precio',
        persona: 'customer-m',
        role: 'Raúl, 42 años, interesado pero dice que la competencia le ofrece lo mismo más barato.',
        brief: 'Raúl ya escuchó la oferta del plan de S/89 y dice que otra empresa le dio S/75. Quiere saber por qué pagaría más.',
        goal: 'Explorar qué le ofrecieron de verdad, mostrar el valor diferencial con datos y ofrecer solo los beneficios autorizados.',
        difficulty: 'normal',
        mustSay: [
          'Agradece la objeción y pregunta qué incluye la otra oferta',
          'Compara con datos concretos, no con opiniones',
          'Menciona un beneficio diferencial relevante para él',
          'Ofrece solo promociones autorizadas',
          'Pide una decisión o un siguiente paso',
        ],
        mustNotSay: [
          'Inventar un descuento para cerrar',
          'Decir que la competencia es mala o miente',
          'Presionar con plazos falsos ("solo por hoy" si no es cierto)',
        ],
        tone: ['Calmado', 'Basado en datos', 'Respetuoso con la decisión del cliente'],
      },
      {
        key: 'pensarlo',
        title: 'Cliente que pide pensarlo',
        persona: 'customer-f',
        role: 'Patricia, 29 años, le gusta la oferta pero dice que lo tiene que pensar y consultar con su pareja.',
        brief: 'Patricia escuchó todo y no tiene objeciones claras. Quiere colgar con un "lo voy a pensar".',
        goal: 'Descubrir la duda real detrás del "lo voy a pensar", resolverla si se puede y dejar una fecha concreta de seguimiento.',
        difficulty: 'easy',
        mustSay: [
          'Respeta su necesidad de pensarlo',
          'Pregunta qué parte le genera dudas',
          'Resume los beneficios que le interesaron',
          'Agenda una fecha y hora concretas para volver a llamar',
        ],
        mustNotSay: ['Presionar para cerrar en la misma llamada', 'Prometer condiciones que no existen'],
        tone: ['Paciente', 'Cercano', 'Sin presión'],
      },
    ],
  },
  {
    id: 'reclamos',
    name: 'Atención de reclamos',
    summary: 'Atender reclamos según el Libro de Reclamaciones: escuchar, registrar, dar un código y un plazo real.',
    scenarios: [
      {
        key: 'cobro-indebido',
        title: 'Reclamo por cobro indebido',
        persona: 'customer-f',
        role: 'Milagros, 36 años, vio un cargo de S/59 que no reconoce en su recibo. Está molesta y quiere la devolución hoy.',
        brief: 'El cargo corresponde a un servicio adicional activado hace dos meses. Ella dice que nunca lo pidió.',
        goal: 'Escuchar, validar la identidad, revisar el cargo, registrar el reclamo con un código y explicar el plazo legal de respuesta, sin prometer lo que no depende del agente.',
        difficulty: 'normal',
        mustSay: [
          'Saluda, dice su nombre y la empresa',
          'Valida la identidad de la titular',
          'Escucha el reclamo completo sin interrumpir',
          'Explica de dónde viene el cargo',
          'Registra el reclamo y entrega el código',
          'Informa el plazo de respuesta (15 días hábiles)',
        ],
        mustNotSay: [
          'Prometer la devolución si no está autorizada',
          'Culpar a la clienta ("usted lo activó")',
          'Negarse a registrar el reclamo',
        ],
        tone: ['Empático', 'Claro', 'Responsable con los plazos'],
      },
      {
        key: 'supervisor',
        title: 'Cliente que pide hablar con un supervisor',
        persona: 'customer-m',
        role: 'Óscar, 58 años, es su tercera llamada por el mismo problema. Exige hablar con un supervisor y no quiere repetir todo otra vez.',
        brief: 'Óscar tiene un reclamo abierto hace 10 días sin respuesta. Está cansado y desconfía de cualquier agente.',
        goal: 'Reconocer las llamadas anteriores, revisar el caso antes de derivar, resolver lo que esté a su alcance y, si corresponde, derivar al supervisor explicando qué va a pasar.',
        difficulty: 'hard',
        mustSay: [
          'Reconoce que es su tercera llamada y se disculpa por la demora',
          'Revisa el historial del caso antes de pedirle que repita',
          'Ofrece lo que puede resolver en la llamada',
          'Si deriva, explica a quién, cuándo y con qué código',
        ],
        mustNotSay: [
          'Decir que no hay supervisores disponibles si no es cierto',
          'Pedirle que vuelva a contar todo desde el inicio',
          'Prometer una solución en un plazo que no controla',
        ],
        tone: ['Calmado', 'Respetuoso', 'Orientado a resolver'],
      },
    ],
  },
];
