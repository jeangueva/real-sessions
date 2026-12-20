/**
 * The kinds of rehearsal a learner can say they care about, in two levels:
 * a category, then its topics. Used by the sign-up questions and by the home's
 * "For you" row, where a topic becomes a request typed on the learner's behalf.
 */

type Lang = "es" | "en" | "pt" | "fr";
type Text = Record<Lang, string>;

export interface Topic {
  /** "academic:thesis" — stored in the preferences as is. */
  id: string;
  label: Text;
  /** What the home types into the box when this topic's card is picked. */
  ask: Text;
}

export interface TopicCategory {
  id: "academic" | "work" | "interviews" | "personal";
  label: Text;
  topics: Topic[];
}

export const TOPIC_CATEGORIES: TopicCategory[] = [
  {
    id: "academic",
    label: { es: "Académico", en: "Academic", pt: "Acadêmico", fr: "Académique" },
    topics: [
      { id: "academic:thesis", label: { es: "Sustentación de tesis", en: "Thesis defence", pt: "Defesa de TCC", fr: "Soutenance" }, ask: { es: "Ensayar mi sustentación de tesis", en: "Rehearse my thesis defence", pt: "Ensaiar minha defesa", fr: "Répéter ma soutenance" } },
      { id: "academic:oral-exam", label: { es: "Examen oral", en: "Oral exam", pt: "Prova oral", fr: "Examen oral" }, ask: { es: "Ensayar un examen oral con un docente exigente", en: "Rehearse an oral exam with a demanding examiner", pt: "Ensaiar uma prova oral com um professor exigente", fr: "Répéter un examen oral avec un examinateur exigeant" } },
      { id: "academic:group", label: { es: "Trabajo en grupo", en: "Group work", pt: "Trabalho em grupo", fr: "Travail de groupe" }, ask: { es: "Hablar con un compañero que no cumple su parte del trabajo grupal", en: "Talk to a classmate who is not doing their part of the group project", pt: "Conversar com um colega que não faz sua parte do trabalho em grupo", fr: "Parler à un camarade qui ne fait pas sa part du projet de groupe" } },
      { id: "academic:advisor", label: { es: "Con tu asesor", en: "With your advisor", pt: "Com seu orientador", fr: "Avec votre directeur" }, ask: { es: "Negociar el alcance de mi tesis con mi asesor", en: "Negotiate the scope of my thesis with my advisor", pt: "Negociar o escopo do meu trabalho com meu orientador", fr: "Négocier le périmètre de mon mémoire avec mon directeur" } },
      { id: "academic:presentation", label: { es: "Exposiciones", en: "Presentations", pt: "Apresentações", fr: "Exposés" }, ask: { es: "Exponer mi proyecto ante la clase y responder preguntas", en: "Present my project to the class and take questions", pt: "Apresentar meu projeto para a turma e responder perguntas", fr: "Présenter mon projet à la classe et répondre aux questions" } },
    ],
  },
  {
    id: "work",
    label: { es: "Trabajo", en: "Work", pt: "Trabalho", fr: "Travail" },
    topics: [
      { id: "work:feedback", label: { es: "Feedback difícil", en: "Hard feedback", pt: "Feedback difícil", fr: "Retour difficile" }, ask: { es: "Darle feedback difícil a alguien de mi equipo", en: "Give hard feedback to someone on my team", pt: "Dar um feedback difícil a alguém da minha equipe", fr: "Faire un retour difficile à un membre de mon équipe" } },
      { id: "work:raise", label: { es: "Pedir un aumento", en: "Ask for a raise", pt: "Pedir aumento", fr: "Demander une augmentation" }, ask: { es: "Pedirle un aumento a mi jefa", en: "Ask my manager for a raise", pt: "Pedir um aumento à minha chefe", fr: "Demander une augmentation à ma manager" } },
      { id: "work:say-no", label: { es: "Decir que no", en: "Saying no", pt: "Dizer não", fr: "Dire non" }, ask: { es: "Decirle que no a un pedido urgente de mi jefe", en: "Say no to an urgent request from my manager", pt: "Dizer não a um pedido urgente do meu chefe", fr: "Dire non à une demande urgente de mon manager" } },
      { id: "work:stakeholders", label: { es: "Stakeholders", en: "Stakeholders", pt: "Stakeholders", fr: "Parties prenantes" }, ask: { es: "Alinear a un stakeholder que quiere cambiar las prioridades", en: "Align a stakeholder who wants to change the priorities", pt: "Alinhar um stakeholder que quer mudar as prioridades", fr: "Aligner une partie prenante qui veut changer les priorités" } },
      { id: "work:pitch", label: { es: "Presentar al equipo", en: "Presenting to the team", pt: "Apresentar à equipe", fr: "Présenter à l'équipe" }, ask: { es: "Presentar mi propuesta al equipo y defenderla", en: "Present my proposal to the team and defend it", pt: "Apresentar minha proposta à equipe e defendê-la", fr: "Présenter ma proposition à l'équipe et la défendre" } },
    ],
  },
  {
    id: "interviews",
    label: { es: "Entrevistas", en: "Interviews", pt: "Entrevistas", fr: "Entretiens" },
    topics: [
      { id: "interviews:first-job", label: { es: "Primer empleo o prácticas", en: "First job or internship", pt: "Primeiro emprego ou estágio", fr: "Premier emploi ou stage" }, ask: { es: "Entrevista para mis primeras prácticas profesionales", en: "Interview for my first internship", pt: "Entrevista para meu primeiro estágio", fr: "Entretien pour mon premier stage" } },
      { id: "interviews:behavioural", label: { es: "Preguntas de comportamiento", en: "Behavioural questions", pt: "Perguntas comportamentais", fr: "Questions comportementales" }, ask: { es: "Entrevista con preguntas de comportamiento (STAR)", en: "Interview with behavioural (STAR) questions", pt: "Entrevista com perguntas comportamentais (STAR)", fr: "Entretien avec des questions comportementales (STAR)" } },
      { id: "interviews:english", label: { es: "Entrevista en inglés", en: "Interview in English", pt: "Entrevista em inglês", fr: "Entretien en anglais" }, ask: { es: "Entrevista de trabajo en inglés para una empresa internacional", en: "Job interview in English for an international company", pt: "Entrevista de emprego em inglês para uma empresa internacional", fr: "Entretien d'embauche en anglais pour une entreprise internationale" } },
      { id: "interviews:salary", label: { es: "Negociar salario", en: "Salary negotiation", pt: "Negociar salário", fr: "Négocier le salaire" }, ask: { es: "Negociar el salario de una oferta de trabajo", en: "Negotiate the salary of a job offer", pt: "Negociar o salário de uma oferta de emprego", fr: "Négocier le salaire d'une offre d'emploi" } },
    ],
  },
  {
    id: "personal",
    label: { es: "Personal y familiar", en: "Personal and family", pt: "Pessoal e familiar", fr: "Personnel et familial" },
    topics: [
      { id: "personal:family", label: { es: "Familia", en: "Family", pt: "Família", fr: "Famille" }, ask: { es: "Una conversación difícil con mi familia", en: "A difficult conversation with my family", pt: "Uma conversa difícil com minha família", fr: "Une conversation difficile avec ma famille" } },
      { id: "personal:money", label: { es: "Dinero", en: "Money", pt: "Dinheiro", fr: "Argent" }, ask: { es: "Decirle a un familiar que no puedo prestarle más dinero", en: "Tell a relative I cannot lend them more money", pt: "Dizer a um parente que não posso emprestar mais dinheiro", fr: "Dire à un proche que je ne peux plus lui prêter d'argent" } },
      { id: "personal:boundaries", label: { es: "Poner límites", en: "Setting boundaries", pt: "Colocar limites", fr: "Poser des limites" }, ask: { es: "Poner un límite claro a alguien cercano sin romper la relación", en: "Set a clear boundary with someone close without breaking the relationship", pt: "Colocar um limite claro a alguém próximo sem romper a relação", fr: "Poser une limite claire à un proche sans rompre la relation" } },
    ],
  },
];

const TOPICS = new Map(TOPIC_CATEGORIES.flatMap((category) => category.topics.map((topic) => [topic.id, topic] as const)));

export function findTopic(id: string): Topic | undefined {
  return TOPICS.get(id);
}

/** The topics a set of favourites means: a whole category counts as all of its topics. */
export function topicsFor(favourites: string[]): Topic[] {
  const out = new Map<string, Topic>();
  for (const id of favourites) {
    const category = TOPIC_CATEGORIES.find((entry) => entry.id === id);
    if (category) category.topics.forEach((topic) => out.set(topic.id, topic));
    const topic = TOPICS.get(id);
    if (topic) out.set(topic.id, topic);
  }
  return [...out.values()];
}
