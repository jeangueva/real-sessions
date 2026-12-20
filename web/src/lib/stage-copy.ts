import type { Locale } from "./i18n";

/**
 * What each round is, in words somebody can choose from at first sight.
 *
 * The server names rounds the way recruiters do: "Behavioral", "System
 * design", "Role case". Those names go to the model and are stored with the
 * session, so they stay as they are there. On screen they asked the reader to
 * know hiring jargon, in English, before picking one. These say what will
 * happen in the room instead: the label is what you will be asked to do, the
 * summary is what that sounds like.
 *
 * Read by id, or by the server's label, because a past session only kept the
 * label. A language without its own column reads the plain English one, and a
 * round this build does not know keeps the server's words.
 */
type Lang = "es" | "en" | "pt" | "fr";
type Words = readonly [label: string, summary: string];

const STAGE: Record<string, { server: string } & Record<Lang, Words>> = {
  "recruiter-screen": {
    server: "Recruiter screen",
    es: ["Primera llamada con el reclutador", "Te presentas, cuentas por qué buscas trabajo y ven si encajas en lo básico."],
    en: ["First call with the recruiter", "Introduce yourself, say why you are looking, and see if the basics fit."],
    pt: ["Primeira ligação com o recrutador", "Você se apresenta, conta por que busca trabalho e veem se o básico combina."],
    fr: ["Premier appel avec le recruteur", "Vous vous présentez, dites pourquoi vous cherchez et vérifiez l'essentiel."],
  },
  "agency-english-screen": {
    server: "Agency English screen",
    es: ["Prueba de idioma con una agencia", "Llamada de 15 minutos para ver si te comunicas bien antes de las rondas técnicas."],
    en: ["Language check with an agency", "A 15-minute call to see if you communicate well enough for the next rounds."],
    pt: ["Teste de idioma com uma agência", "Ligação de 15 minutos para ver se você se comunica bem antes das etapas técnicas."],
    fr: ["Test de langue avec une agence", "Un appel de 15 minutes pour voir si vous communiquez assez bien pour la suite."],
  },
  behavioral: {
    server: "Behavioral",
    es: ["Preguntas sobre tu experiencia", "“Cuéntame de una vez que…”. Respondes con ejemplos reales de tu trabajo."],
    en: ["Questions about your experience", "“Tell me about a time…”. You answer with real examples from your work."],
    pt: ["Perguntas sobre sua experiência", "“Conte uma vez em que…”. Você responde com exemplos reais do seu trabalho."],
    fr: ["Questions sur votre expérience", "« Parlez-moi d'une fois où… ». Vous répondez avec des exemples réels."],
  },
  "technical-deep-dive": {
    server: "Technical deep dive",
    es: ["Un proyecto tuyo, a fondo", "Cuentas algo que hiciste y te preguntan por cada detalle y cada decisión."],
    en: ["One of your projects, in depth", "Describe something you built and answer for every detail and decision."],
    pt: ["Um projeto seu, a fundo", "Você conta algo que fez e responde sobre cada detalhe e cada decisão."],
    fr: ["Un de vos projets, en détail", "Vous racontez une réalisation et justifiez chaque détail et chaque choix."],
  },
  "system-design": {
    server: "System design",
    es: ["Diseñar un sistema desde cero", "Te dan un problema y explicas cómo lo construirías: datos, carga y límites."],
    en: ["Design a system from scratch", "You get a problem and explain how you would build it: data, load and limits."],
    pt: ["Projetar um sistema do zero", "Você recebe um problema e explica como construiria: dados, carga e limites."],
    fr: ["Concevoir un système de zéro", "On vous donne un problème et vous expliquez comment le construire."],
  },
  "portfolio-review": {
    server: "Portfolio review",
    es: ["Presentar tu portafolio", "Muestras tus trabajos y explicas por qué tomaste cada decisión."],
    en: ["Present your portfolio", "Show your work and explain why you made each decision."],
    pt: ["Apresentar seu portfólio", "Você mostra seus trabalhos e explica por que tomou cada decisão."],
    fr: ["Présenter votre portfolio", "Vous montrez vos travaux et expliquez chacun de vos choix."],
  },
  "case-study": {
    server: "Case study",
    es: ["Resolver un caso con datos", "Te dan una situación y unos números, y explicas cómo llegas a una respuesta."],
    en: ["Solve a case with data", "You get a situation and some numbers, and explain how you reach an answer."],
    pt: ["Resolver um caso com dados", "Você recebe uma situação e números, e explica como chega a uma resposta."],
    fr: ["Résoudre un cas avec des données", "On vous donne une situation et des chiffres, et vous expliquez votre réponse."],
  },
  "people-management": {
    server: "People and delivery",
    es: ["Cómo lideras un equipo", "Conflictos, conversaciones difíciles y qué costó cumplir con lo prometido."],
    en: ["How you lead a team", "Conflicts, hard conversations, and what it cost to deliver."],
    pt: ["Como você lidera uma equipe", "Conflitos, conversas difíceis e o que custou cumprir o prometido."],
    fr: ["Votre façon de diriger une équipe", "Conflits, conversations difficiles et ce qu'il a fallu pour tenir les délais."],
  },
  "role-case": {
    server: "Role case",
    es: ["Resolver un problema del puesto", "Una situación real de ese trabajo: dices paso a paso qué harías."],
    en: ["Solve a problem from the job", "A real situation from that job: say step by step what you would do."],
    pt: ["Resolver um problema do cargo", "Uma situação real desse trabalho: você diz passo a passo o que faria."],
    fr: ["Résoudre un problème du poste", "Une situation réelle du métier : vous dites étape par étape ce que vous feriez."],
  },
  values: {
    server: "Values and culture",
    es: ["Si encajas con la empresa", "Cómo trabajas con otras personas y si compartes lo que la empresa valora."],
    en: ["Whether you fit the company", "How you work with other people, and whether you share what they value."],
    pt: ["Se você combina com a empresa", "Como você trabalha com outras pessoas e se compartilha o que a empresa valoriza."],
    fr: ["Votre entente avec l'entreprise", "Votre façon de travailler avec les autres et les valeurs que vous partagez."],
  },
  "salary-negotiation": {
    server: "Salary negotiation",
    es: ["Negociar el sueldo", "Te hacen una oferta baja y tienes que pedir más."],
    en: ["Negotiate the salary", "They make a low offer and you have to ask for more."],
    pt: ["Negociar o salário", "Fazem uma oferta baixa e você precisa pedir mais."],
    fr: ["Négocier le salaire", "On vous fait une offre basse et vous devez demander plus."],
  },
  "client-interview": {
    server: "Interview with the agency's client",
    es: ["Entrevista con el cliente de la agencia", "El cliente que te contrataría decide si entras a su equipo."],
    en: ["Interview with the agency's client", "The client you would work for decides whether you join their team."],
    pt: ["Entrevista com o cliente da agência", "O cliente para quem você trabalharia decide se você entra na equipe."],
    fr: ["Entretien avec le client de l'agence", "Le client pour qui vous travailleriez décide si vous rejoignez son équipe."],
  },
  "async-standup": {
    server: "Async stand-up",
    es: ["Contar tu avance del día", "Un minuto: qué hiciste, qué harás hoy y qué te frena."],
    en: ["Share your daily update", "One minute: what you did, what is next and what is blocking you."],
    pt: ["Contar seu avanço do dia", "Um minuto: o que fez, o que fará hoje e o que está travando."],
    fr: ["Faire votre point du jour", "Une minute : ce que vous avez fait, la suite et ce qui vous bloque."],
  },
  "drill-no-fillers": {
    server: "No fillers",
    es: ["Hablar sin muletillas", "Tres preguntas rápidas. Responde sin “eh”, “o sea” ni “este”."],
    en: ["Speak without filler words", "Three quick questions. Answer without “um”, “like” or “eh”."],
    pt: ["Falar sem vícios de linguagem", "Três perguntas rápidas. Responda sem “é…”, “tipo” nem “né”."],
    fr: ["Parler sans mots parasites", "Trois questions rapides. Répondez sans « euh », « genre » ni « du coup »."],
  },
  "drill-explain-simple": {
    server: "Explain it simply",
    es: ["Explicar algo en simple", "Cuentas algo que hiciste a alguien que no sabe del tema."],
    en: ["Explain something simply", "Describe something you built to someone outside your field."],
    pt: ["Explicar algo de forma simples", "Você conta algo que fez a alguém que não é da área."],
    fr: ["Expliquer simplement", "Vous décrivez une réalisation à quelqu'un qui ne connaît pas le sujet."],
  },
  "drill-achievement-number": {
    server: "Your win, with a number",
    es: ["Contar un logro con números", "Un solo logro, dicho con el resultado que consiguió."],
    en: ["Tell a win with numbers", "One achievement, said with the result it got."],
    pt: ["Contar uma conquista com números", "Uma só conquista, dita com o resultado que trouxe."],
    fr: ["Raconter une réussite chiffrée", "Une seule réussite, dite avec le résultat obtenu."],
  },
  "client-call": {
    server: "Client status call",
    es: ["Dar avances a un cliente", "El cliente quiere saber cómo va todo y pide un poco más de lo acordado."],
    en: ["Update a client", "The client wants to know how it is going, and a bit more than was agreed."],
    pt: ["Dar atualizações a um cliente", "O cliente quer saber como está tudo e pede um pouco mais que o combinado."],
    fr: ["Faire le point avec un client", "Le client veut savoir où vous en êtes et demande un peu plus que prévu."],
  },
  "deadline-slip": {
    server: "Telling your manager it will be late",
    es: ["Avisar que no llegas a la fecha", "La entrega es el viernes y no va a estar lista. Se lo dices a tu jefatura."],
    en: ["Say you will miss the deadline", "It is due Friday and it will not be ready. Tell your manager."],
    pt: ["Avisar que não vai dar tempo", "A entrega é sexta e não vai ficar pronta. Conte à sua liderança."],
    fr: ["Annoncer un retard", "C'est à rendre vendredi et ce ne sera pas prêt. Dites-le à votre responsable."],
  },
  "incident-explanation": {
    server: "Explaining a bug to a non-technical stakeholder",
    es: ["Explicar una falla sin tecnicismos", "Algo dejó de funcionar. Se lo explicas a alguien que no es técnico."],
    en: ["Explain a failure in plain words", "Something broke. Explain it to someone who is not technical."],
    pt: ["Explicar uma falha sem termos técnicos", "Algo parou de funcionar. Explique a alguém que não é técnico."],
    fr: ["Expliquer une panne simplement", "Quelque chose a cassé. Expliquez-le à une personne non technique."],
  },
  "sprint-demo": {
    server: "Sprint demo",
    es: ["Mostrar lo que terminaste", "Presentas al equipo lo que hiciste estas semanas y respondes preguntas."],
    en: ["Show what you finished", "Present your last weeks of work to the team and take questions."],
    pt: ["Mostrar o que você terminou", "Você apresenta à equipe o que fez nestas semanas e responde perguntas."],
    fr: ["Montrer ce que vous avez terminé", "Vous présentez votre travail récent à l'équipe et répondez aux questions."],
  },
  "clarify-requirements": {
    server: "Clarifying a vague request",
    es: ["Aclarar un pedido confuso", "No queda claro qué quieren. Haces las preguntas antes de empezar."],
    en: ["Clear up a vague request", "It is not clear what they want. Ask before you start."],
    pt: ["Esclarecer um pedido confuso", "Não está claro o que querem. Pergunte antes de começar."],
    fr: ["Clarifier une demande floue", "On ne sait pas bien ce qu'ils veulent. Posez les questions avant de commencer."],
  },
  "performance-review": {
    server: "Performance review",
    es: ["Tu evaluación de desempeño", "Te dicen lo bueno y lo malo de tu año, y tú das tu versión."],
    en: ["Your performance review", "You hear the good and the bad of your year, and give your side."],
    pt: ["Sua avaliação de desempenho", "Você ouve o bom e o ruim do seu ano e dá a sua versão."],
    fr: ["Votre évaluation annuelle", "On vous dit le bon et le moins bon de l'année, et vous répondez."],
  },
  "ask-for-raise": {
    server: "Asking for a raise",
    es: ["Pedir un aumento", "Explicas por qué mereces ganar más. El presupuesto es ajustado."],
    en: ["Ask for a raise", "Explain why you should earn more. The budget is tight."],
    pt: ["Pedir um aumento", "Explique por que merece ganhar mais. O orçamento é apertado."],
    fr: ["Demander une augmentation", "Expliquez pourquoi vous méritez plus. Le budget est serré."],
  },
  "career-conversation": {
    server: "Career conversation",
    es: ["Hablar de tu próximo ascenso", "Preguntas qué te falta para subir de puesto."],
    en: ["Talk about your next promotion", "Ask what it takes to reach the next level."],
    pt: ["Falar da sua próxima promoção", "Pergunte o que falta para subir de cargo."],
    fr: ["Parler de votre prochaine promotion", "Demandez ce qu'il vous manque pour évoluer."],
  },
  "code-review": {
    server: "Defending your pull request",
    es: ["Defender tu código", "Alguien con más experiencia cuestiona tus cambios. Los explicas, o cedes."],
    en: ["Defend your code", "Someone more senior questions your changes. Explain them, or agree."],
    pt: ["Defender seu código", "Alguém mais experiente questiona suas mudanças. Explique, ou concorde."],
    fr: ["Défendre votre code", "Une personne plus expérimentée conteste vos changements. Expliquez, ou acceptez."],
  },
  "on-call-incident": {
    server: "Production is down (on call)",
    es: ["El servicio se cayó y estás de turno", "Todo está fallando y tienes que informar bajo presión."],
    en: ["The service is down on your shift", "Everything is failing and you have to give updates under pressure."],
    pt: ["O serviço caiu no seu plantão", "Tudo está falhando e você precisa informar sob pressão."],
    fr: ["Le service est en panne, vous êtes d'astreinte", "Tout échoue et vous devez informer sous pression."],
  },
  "estimate-pushback": {
    server: "Estimating a task",
    es: ["Negociar cuánto tiempo tomará", "Lo quieren en tres días y crees que son diez."],
    en: ["Negotiate how long it will take", "They want it in three days. You think it is ten."],
    pt: ["Negociar quanto tempo vai levar", "Querem em três dias e você acha que são dez."],
    fr: ["Négocier un délai", "On le veut en trois jours, vous pensez qu'il en faut dix."],
  },
  "release-blocker": {
    server: "A critical bug before release",
    es: ["Frenar un lanzamiento por un error grave", "Encontraste una falla seria y el lanzamiento es hoy."],
    en: ["Stop a release over a serious bug", "You found a serious problem and the release is today."],
    pt: ["Segurar um lançamento por um erro grave", "Você achou uma falha séria e o lançamento é hoje."],
    fr: ["Bloquer une mise en ligne", "Vous avez trouvé un problème grave et la sortie est aujourd'hui."],
  },
  "cannot-reproduce": {
    server: "'I can't reproduce it'",
    es: ["“A mí me funciona”", "Te dicen que el error que encontraste no existe. Los convences."],
    en: ["“It works for me”", "They say the bug you found does not exist. Convince them."],
    pt: ["“Aqui funciona”", "Dizem que o erro que você achou não existe. Convença."],
    fr: ["« Chez moi, ça marche »", "On vous dit que le bug n'existe pas. Convainquez-les."],
  },
  "design-critique": {
    server: "Design critique",
    es: ["Recibir críticas a tu diseño", "Presentas tu propuesta al equipo y escuchas comentarios duros."],
    en: ["Take criticism of your design", "Present your design to the team and hear hard feedback."],
    pt: ["Receber críticas ao seu design", "Você apresenta a proposta à equipe e ouve comentários duros."],
    fr: ["Recevoir des critiques sur votre design", "Vous présentez votre proposition et entendez des retours exigeants."],
  },
  "dev-handoff": {
    server: "Handoff to engineering",
    es: ["Tu diseño “es muy difícil de programar”", "Quien lo va a construir dice que no se puede. Buscan una salida."],
    en: ["“Your design is too hard to build”", "The developer says it cannot be done. Find a way together."],
    pt: ["“Seu design é difícil de programar”", "Quem vai construir diz que não dá. Encontrem uma saída."],
    fr: ["« Votre design est trop dur à coder »", "Le développeur dit que c'est impossible. Trouvez une solution."],
  },
  "stakeholder-change": {
    server: "A stakeholder wants a change you disagree with",
    es: ["Te piden un cambio que no compartes", "“Haz el logo más grande”. Respondes con razones, no con gustos."],
    en: ["They want a change you disagree with", "“Make the logo bigger.” Answer with reasons, not taste."],
    pt: ["Pedem uma mudança com a qual você discorda", "“Aumente o logo”. Responda com razões, não com gosto."],
    fr: ["On veut un changement que vous désapprouvez", "« Agrandissez le logo. » Répondez avec des raisons, pas des goûts."],
  },
  prioritization: {
    server: "Saying no to a stakeholder",
    es: ["Decir que no a un pedido", "Ventas quiere lo suyo ya, y no es la prioridad."],
    en: ["Say no to a request", "Sales wants their feature now, and it is not the priority."],
    pt: ["Dizer não a um pedido", "Vendas quer o dela já, e não é a prioridade."],
    fr: ["Dire non à une demande", "Les ventes veulent leur fonctionnalité maintenant, ce n'est pas la priorité."],
  },
  "user-interview": {
    server: "Interviewing a user",
    es: ["Entrevistar a un usuario", "Ahora preguntas tú: escuchas qué necesita, sin venderle nada."],
    en: ["Interview a user", "Now you ask: hear what they need, without selling anything."],
    pt: ["Entrevistar um usuário", "Agora quem pergunta é você: ouça o que ele precisa, sem vender."],
    fr: ["Interroger un utilisateur", "C'est vous qui posez les questions : écoutez ses besoins, sans rien vendre."],
  },
  "explain-analysis": {
    server: "Explaining your analysis to business",
    es: ["Explicar tus datos a quien no los lee", "Cuentas qué encontraste a alguien que no mira gráficos."],
    en: ["Explain your data to a non-expert", "Tell what you found to someone who does not read charts."],
    pt: ["Explicar seus dados a quem não os lê", "Você conta o que encontrou a alguém que não olha gráficos."],
    fr: ["Expliquer vos données à un non-expert", "Vous racontez vos résultats à quelqu'un qui ne lit pas les graphiques."],
  },
  "wrong-number": {
    server: "'Your dashboard is wrong'",
    es: ["“Tus números están mal”", "Dirección dice que tu cifra no coincide con la suya. Lo aclaras."],
    en: ["“Your numbers are wrong”", "A director says your figure does not match theirs. Sort it out."],
    pt: ["“Seus números estão errados”", "A diretoria diz que seu número não bate com o dela. Esclareça."],
    fr: ["« Vos chiffres sont faux »", "La direction dit que votre chiffre ne correspond pas au sien. Clarifiez."],
  },
};

const LEVEL: Record<string, Record<Lang, Words>> = {
  a2: {
    es: ["A2 · Estoy empezando", "Preguntas cortas, palabras de todos los días y tiempo para responder."],
    en: ["A2 · Just starting", "Short questions, everyday words, plenty of time to answer."],
    pt: ["A2 · Estou começando", "Perguntas curtas, palavras do dia a dia e tempo para responder."],
    fr: ["A2 · Je débute", "Questions courtes, mots de tous les jours et du temps pour répondre."],
  },
  b1: {
    es: ["B1 · Me defiendo", "Preguntas normales con vocabulario común, sin modismos."],
    en: ["B1 · Getting by", "Normal questions, common vocabulary, no idioms."],
    pt: ["B1 · Eu me viro", "Perguntas normais com vocabulário comum, sem gírias."],
    fr: ["B1 · Je me débrouille", "Questions normales, vocabulaire courant, sans expressions idiomatiques."],
  },
  b2: {
    es: ["B2 · Puedo trabajar en este idioma", "La entrevista tal como es en la vida real."],
    en: ["B2 · I can work in this language", "The interview as it really happens."],
    pt: ["B2 · Consigo trabalhar neste idioma", "A entrevista como é na vida real."],
    fr: ["B2 · Je peux travailler dans cette langue", "L'entretien tel qu'il se passe vraiment."],
  },
  c1: {
    es: ["C1 · Quiero que me exijan", "Habla rápido, usa modismos y te interrumpe."],
    en: ["C1 · Push me hard", "Fast, idiomatic, and it interrupts you."],
    pt: ["C1 · Quero ser exigido", "Fala rápido, usa expressões e interrompe você."],
    fr: ["C1 · Poussez-moi", "Rapide, idiomatique, et il vous interrompt."],
  },
};

const HINTS: Record<Lang, { stage: (max: number) => string; sector: string }> = {
  es: { stage: (max) => `Qué vas a practicar. Puedes combinar hasta ${max}.`, sector: "Cambia el vocabulario y los números por los que te van a preguntar." },
  en: { stage: (max) => `What you will practise. You can combine up to ${max}.`, sector: "Sets the vocabulary and the numbers you will be asked for." },
  pt: { stage: (max) => `O que você vai praticar. Pode combinar até ${max}.`, sector: "Muda o vocabulário e os números que vão perguntar." },
  fr: { stage: (max) => `Ce que vous allez pratiquer. Vous pouvez en combiner jusqu'à ${max}.`, sector: "Change le vocabulaire et les chiffres qu'on vous demandera." },
};

const BY_SERVER_LABEL = new Map(Object.entries(STAGE).map(([id, entry]) => [entry.server, id]));

const langOf = (locale: Locale | string): Lang =>
  locale === "es" || locale === "pt" || locale === "fr" ? locale : "en";

/** A round as the picker shows it. */
export function stageWords(locale: Locale | string, stage: { id: string; label: string; summary: string }): { label: string; summary: string } {
  const words = STAGE[stage.id]?.[langOf(locale)];
  return words ? { label: words[0], summary: words[1] } : { label: stage.label, summary: stage.summary };
}

/** A stored session's round or rounds ("Behavioral + Values and culture"), reworded. */
export function stageNames(locale: Locale | string, stored: string): string {
  return stored
    .split(" + ")
    .map((part) => STAGE[BY_SERVER_LABEL.get(part.trim()) ?? ""]?.[langOf(locale)][0] ?? part)
    .join(" + ");
}

/** A language level, said as what the person can do rather than as a code alone. */
export function levelWords(locale: Locale | string, level: { id: string; label: string; summary: string }): { label: string; summary: string } {
  const words = LEVEL[level.id]?.[langOf(locale)];
  return words ? { label: words[0], summary: words[1] } : { label: level.label, summary: level.summary };
}

export const setupHints = (locale: Locale | string) => HINTS[langOf(locale)];
