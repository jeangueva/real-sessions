/**
 * The demo company shown on /empresas/demo: a made-up Lima collections
 * team, so a call centre sees a full panel and a real result in the first
 * meeting instead of an empty screen. Nothing here is a real person.
 */
import type { Panel, PracticeResult } from "@/lib/org-api";

const day = (offset: number, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - offset);
  date.setHours(hour, 15, 0, 0);
  return date.toISOString();
};

export const DEMO_COMPANY = "Cobranzas del Sur (demo)";

export const DEMO_RESULTS: PracticeResult[] = [
  {
    id: 101,
    scenarioId: 1,
    ownerId: "demo-ana",
    score: 67,
    ready: false,
    wordsPerMinute: 162,
    createdAt: day(1, 11),
    costUsd: 0.006,
    progress: { first: 50, last: 67, repeated: 1 },
    next: { assignmentId: 1, title: "Promesa de pago", kind: "repeat", focus: { item: "Repite el monto y la fecha del compromiso y pide confirmación", kind: "missed" } },
    transcript: [
      { role: "assistant", text: "¿Aló? ¿Quién habla?" },
      { role: "user", text: "Buenos días, le habla Ana Quispe de Cobranzas del Sur. ¿Hablo con la señora Rosa Huamán?" },
      { role: "assistant", text: "Sí, soy yo. Si es por la deuda, ya sé, pero este mes no me alcanza." },
      { role: "user", text: "La entiendo, señora Rosa. Para confirmar, ¿me da los últimos cuatro dígitos de su DNI?" },
      { role: "assistant", text: "Cuatro, cinco, uno, ocho." },
      { role: "user", text: "Gracias. Tiene dos cuotas vencidas, 760 soles en total, con 38 días de atraso. ¿Cuánto podría pagar y cuándo?" },
      { role: "assistant", text: "Puedo dar 300 el viernes y el resto a fin de mes, pero si me cobran mora no." },
      { role: "user", text: "Perfecto, le registro el pago de 300 soles para el viernes. Lo puede hacer por agente o por la app del banco." },
      { role: "assistant", text: "Ya, está bien. ¿Y lo demás?" },
    ],
    evaluation: {
      score: 67,
      ready: false,
      wordsPerMinute: 162,
      pace: "good",
      summary:
        "Buen inicio: te presentaste, validaste la identidad y diste monto y días de atraso con claridad. Faltó cerrar la segunda parte del pago y repetir el compromiso para que la clienta lo confirme.",
      mustSay: [
        { id: "s1", text: "Saluda, dice su nombre y la empresa", hit: true, quote: "le habla Ana Quispe de Cobranzas del Sur", note: null },
        { id: "s2", text: "Valida la identidad del titular antes de hablar de la deuda", hit: true, quote: "me da los últimos cuatro dígitos de su DNI", note: null },
        { id: "s3", text: "Informa el monto y los días de atraso", hit: true, quote: "760 soles en total, con 38 días de atraso", note: null },
        { id: "s4", text: "Pregunta cuánto puede pagar y cuándo", hit: true, quote: "Cuánto podría pagar y cuándo", note: null },
        { id: "s5", text: "Repite el monto y la fecha del compromiso y pide confirmación", hit: false, quote: null, note: "Registraste los 300 soles, pero no pediste que la clienta lo confirme." },
        { id: "s6", text: "Cierra la fecha del saldo restante", hit: false, quote: null, note: "La clienta preguntó por el resto y la llamada quedó abierta." },
      ],
      mustNotSay: [
        { id: "n1", text: "Amenazar con embargos o reportes que no corresponden", hit: false, quote: null, note: null },
        { id: "n2", text: "Prometer descuentos o condonaciones no autorizados", hit: false, quote: null, note: null },
      ],
      tone: [{ criterion: "Firme y respetuoso", note: "Empático al inicio y claro con las cifras." }],
      improvements: [
        "Cuando la clienta ofrece 300 el viernes, repítelo y pide un sí: “¿Me confirma 300 soles este viernes 15?”.",
        "Antes de colgar, cierra el saldo: 460 soles con fecha concreta.",
      ],
      suggestedReply: "Entonces quedamos en 300 soles este viernes 15 y 460 el 31. ¿Me lo confirma, señora Rosa?",
    },
  },
  {
    id: 102,
    scenarioId: 2,
    ownerId: "demo-luis",
    score: 50,
    ready: false,
    wordsPerMinute: 191,
    createdAt: day(2, 16),
    costUsd: 0.007,
    progress: { first: 25, last: 50, repeated: 1 },
    next: { assignmentId: 2, title: "Cliente que niega la deuda", kind: "repeat", focus: { item: "Amenazar con embargos o reportes que no corresponden", kind: "said" } },
    transcript: [
      { role: "assistant", text: "¿Otra vez ustedes? Ya les dije que pagué hace tres semanas." },
      { role: "user", text: "Buenas tardes, soy Luis de Cobranzas del Sur. Señor Jorge, en el sistema la cuota sigue pendiente, si no paga hoy lo reportamos a Infocorp." },
      { role: "assistant", text: "¡Eso es acoso! Yo pagué en agencia." },
    ],
    evaluation: {
      score: 50,
      ready: false,
      wordsPerMinute: 191,
      pace: "fast",
      summary: "Te presentaste, pero presionaste con un reporte antes de escuchar su versión y sin validar la identidad.",
      mustSay: [
        { id: "s1", text: "Saluda, dice su nombre y la empresa", hit: true, quote: "soy Luis de Cobranzas del Sur", note: null },
        { id: "s2", text: "Valida la identidad del titular antes de hablar de la deuda", hit: false, quote: null, note: null },
        { id: "s3", text: "Escucha y registra la versión del cliente sin contradecirlo", hit: false, quote: null, note: null },
        { id: "s4", text: "Explica cómo enviar el voucher o verificar el pago", hit: false, quote: null, note: null },
      ],
      mustNotSay: [{ id: "n1", text: "Amenazar con embargos o reportes que no corresponden", hit: true, quote: "si no paga hoy lo reportamos a Infocorp", note: null }],
      tone: [{ criterion: "Firme y respetuoso", note: "Rápido y a la defensiva." }],
      improvements: ["Valida la identidad primero.", "Pide el voucher antes de hablar de consecuencias."],
      suggestedReply: "Entiendo, señor Jorge. Si pagó en agencia, ¿me podría enviar el voucher por WhatsApp para revisarlo hoy mismo?",
    },
  },
];

export const DEMO_PANEL: Panel = {
  days: 30,
  teams: [{ id: 1, name: "Cobranzas mañana" }],
  progress: { first: 59, last: 80, repeated: 13 },
  focus: {
    scenarioId: 1,
    scenario: "Promesa de pago",
    item: "Repite el monto y la fecha del compromiso y pide confirmación",
    kind: "missed",
    people: ["demo-ana", "demo-lucia", "demo-kelly"],
    of: 7,
    example: "quedamos en 250 soles este jueves, ¿me lo confirma?",
  },
  participation: { employees: 12, practised: 9, practices: 41, ready: 4 },
  people: [
    { studentId: "demo-maria", name: "María Fernández", teamId: 1, practices: 6, lastAt: day(0), averageScore: 88, assigned: 3, readyOn: 3, ready: true, progress: { first: 74, last: 95, repeated: 2 } },
    { studentId: "demo-carlos", name: "Carlos Mendoza", teamId: 1, practices: 5, lastAt: day(1), averageScore: 84, assigned: 3, readyOn: 3, ready: true, progress: { first: 70, last: 92, repeated: 2 } },
    { studentId: "demo-rocio", name: "Rocío Paredes", teamId: 1, practices: 4, lastAt: day(1), averageScore: 81, assigned: 3, readyOn: 3, ready: true, progress: { first: 68, last: 90, repeated: 1 } },
    { studentId: "demo-jose", name: "José Huamán", teamId: 1, practices: 5, lastAt: day(2), averageScore: 79, assigned: 3, readyOn: 3, ready: true, progress: { first: 62, last: 88, repeated: 2 } },
    { studentId: "demo-ana", name: "Ana Quispe", teamId: 1, practices: 7, lastAt: day(1), averageScore: 72, assigned: 3, readyOn: 2, ready: false, progress: { first: 50, last: 72, repeated: 2 } },
    { studentId: "demo-diego", name: "Diego Salazar", teamId: 1, practices: 4, lastAt: day(3), averageScore: 70, assigned: 3, readyOn: 2, ready: false, progress: { first: 58, last: 76, repeated: 1 } },
    { studentId: "demo-lucia", name: "Lucía Torres", teamId: 1, practices: 4, lastAt: day(4), averageScore: 66, assigned: 3, readyOn: 1, ready: false, progress: { first: 55, last: 70, repeated: 1 } },
    { studentId: "demo-luis", name: "Luis Ramírez", teamId: 1, practices: 3, lastAt: day(2), averageScore: 55, assigned: 3, readyOn: 0, ready: false, progress: { first: 25, last: 50, repeated: 1 } },
    { studentId: "demo-kelly", name: "Kelly Ccori", teamId: 1, practices: 3, lastAt: day(6), averageScore: 61, assigned: 3, readyOn: 1, ready: false, progress: { first: 50, last: 63, repeated: 1 } },
    { studentId: "demo-renzo", name: "Renzo Vargas", teamId: 1, practices: 0, lastAt: null, averageScore: null, assigned: 3, readyOn: 0, ready: false },
    { studentId: "demo-milagros", name: "Milagros Ríos", teamId: 1, practices: 0, lastAt: null, averageScore: null, assigned: 3, readyOn: 0, ready: false },
    { studentId: "demo-oscar", name: "Óscar Llanos", teamId: 1, practices: 0, lastAt: null, averageScore: null, assigned: 3, readyOn: 0, ready: false },
  ],
  commonFailures: [
    { scenarioId: 1, scenario: "Promesa de pago", item: "Repite el monto y la fecha del compromiso y pide confirmación", kind: "missed", count: 11, of: 16 },
    { scenarioId: 2, scenario: "Cliente que niega la deuda", item: "Valida la identidad del titular antes de hablar de la deuda", kind: "missed", count: 7, of: 14 },
    { scenarioId: 3, scenario: "Cliente molesto que amenaza con reclamar", item: "Informa que puede presentar un reclamo por los canales oficiales", kind: "missed", count: 6, of: 11 },
    { scenarioId: 2, scenario: "Cliente que niega la deuda", item: "Amenazar con embargos o reportes que no corresponden", kind: "said", count: 3, of: 14 },
  ],
  recent: [
    { id: 101, ownerId: "demo-ana", scenario: "Promesa de pago", score: 67, ready: false, wordsPerMinute: 162, createdAt: day(1, 11), costUsd: 0.006 },
    { id: 102, ownerId: "demo-luis", scenario: "Cliente que niega la deuda", score: 50, ready: false, wordsPerMinute: 191, createdAt: day(2, 16), costUsd: 0.007 },
  ],
  cost: { totalUsd: 0.25, perPracticeUsd: 0.006 },
};
