import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUp, Play } from "lucide-react";
import { HeroVideo, Wordmark } from "@/design-system";
import { useLocale } from "@/hooks/useLocale";
import { savePendingAsk } from "@/lib/pending-ask";
import { AudienceTabs } from "./AudienceTabs";
import { TrustSection, WaysSection } from "./LandingClosers";
import { ScenarioKinds } from "./ScenarioKinds";

/**
 * The public home: the app's own first screen, over the video.
 *
 * One question, one box, a short row of popular rehearsals. Nothing to read
 * first. What a visitor types (or picks) waits while they sign in, and the
 * app prepares it on arrival — so the first thing anyone does here is the
 * thing Mockio is for.
 */

const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO ?? "/hero-2.mp4";
const HERO_POSTER = "/hero-2.jpg";
const SUPPORT_URL = "https://ko-fi.com/mockio";

type Card = { title: string; subtitle: string; ask: string; avatar: string };

const COPY = {
  es: {
    meta: "Ensaya con IA tu sustentación, una entrevista o una conversación difícil. Gratis.",
    title: "¿Qué quieres ensayar?",
    lede: "Sustentaciones, entrevistas y conversaciones difíciles. Gratis.",
    placeholder: "Cuéntame la situación…",
    send: "Empezar",
    signIn: "Iniciar sesión",
    signUp: "Crear cuenta",
    popular: "Populares",
    terms: "Términos",
    privacy: "Privacidad",
    support: "Apoyar",
    more: {
      howTitle: "Así de simple",
      steps: [
        ["Cuéntalo", "Escribe la situación o elige un escenario."],
        ["Ensaya en voz alta", "Mocki hace de jurado, entrevistador o tu jefa."],
        ["Mejora", "Recibe un feedback corto y vuelve a intentarlo."],
      ],
      kinds: {
        lead: "Del aula a la sobremesa.",
        title: "Elige qué quieres ensayar.",
        aside: "Cuatro tipos de escenario. Toca uno y Mocki entra en el papel.",
        you: "Tú",
        cta: "Contar mi situación",
        prev: "Anterior",
        next: "Siguiente",
        items: [
          {
            name: "Académicos",
            body: "Sustentaciones, exámenes orales y reuniones con tu asesor.",
            scene: "Sustentación de tesis",
            who: "Presidenta del jurado",
            line: "¿Por qué eligió esa muestra y no una más grande?",
            reply: "Porque buscaba profundidad, no representatividad.",
            ask: "Ensayar mi sustentación de tesis",
            avatars: ["/avatars/level-3.png", "/avatars/level-2.png", "/avatars/level-6.png"],
          },
          {
            name: "Entrevistas",
            body: "Para el puesto que buscas, con preguntas de ese rol.",
            scene: "Entrevista · Product Manager",
            who: "Entrevistador",
            line: "Cuéntame de una decisión que tomaste con pocos datos.",
            reply: "Lanzamos con cinco entrevistas y un prototipo.",
            ask: "Ensayar una entrevista de trabajo",
            avatars: ["/avatars/level-4.png"],
          },
          {
            name: "Trabajo",
            body: "Aumentos, feedback difícil y límites con tu jefe o tu equipo.",
            scene: "Reunión con tu jefa",
            who: "Tu jefa",
            line: "Este año el presupuesto ya está cerrado.",
            reply: "Entiendo. ¿Qué fecha ponemos para revisarlo?",
            ask: "Pedirle un aumento a mi jefa",
            avatars: ["/avatars/level-5.png"],
          },
          {
            name: "Vida personal",
            body: "Esa charla con tu familia, tu pareja o un amigo que vienes postergando.",
            scene: "Domingo en casa",
            who: "Tu hermano",
            line: "¿Me prestas otra vez? Te pago a fin de mes.",
            reply: "Te quiero ayudar, pero esta vez no puedo.",
            ask: "Decirle a mi hermano que no puedo prestarle dinero",
            avatars: ["/avatars/level-1.png"],
          },
        ],
      },
      trust: {
        title: "Gratis, y solo tuyo.",
        body: "Ensayar es equivocarse en voz alta. Aquí puedes hacerlo las veces que quieras, sin pagar y sin público.",
        languages: "Ensaya en",
        question: "¿Qué pasa con lo que digo aquí?",
        answers: "Mocki responde",
        points: ["Todo abierto, sin límites semanales.", "Tus ensayos son tuyos; los borras con un clic.", "No entrenamos modelos con tus datos."],
        deleted: "Tesis borrada",
        deletedBody: "Con un clic, junto con todo lo que se escribió a partir de ella.",
      },
      ways: {
        title: "Ayúdalo a seguir, o llévalo a tu aula.",
        note: "Ensayar es gratis.",
        noteDim: "Estas son dos formas de ir más lejos.",
        institution: {
          tag: "Universidades e institutos",
          title: "Mockio en tu aula virtual",
          body: "Tus estudiantes ensayan su sustentación desde Moodle, Canvas o Blackboard.",
          points: ["Entran con un clic desde el curso", "Tu rúbrica en cada acta", "La nota vuelve al aula virtual"],
          cta: "Ver integración",
        },
        support: {
          tag: "Para quien quiera",
          title: "¿Te sirve Mockio?",
          body: "Es gratis para todos. Si te ayudó, puedes apoyarlo.",
          points: ["Desde USD 1", "Una sola vez o cada mes", "Aportes o no, usas lo mismo"],
          cta: "Apoyar en Ko-fi",
        },
      },
    },
    cards: [
      { title: "Sustentación", subtitle: "Jurado de tres", ask: "Ensayar mi sustentación de tesis", avatar: "/avatars/level-3.png" },
      { title: "Entrevista", subtitle: "Product Manager", ask: "Entrevista para Product Manager", avatar: "/avatars/level-4.png" },
      { title: "Pedir aumento", subtitle: "Con tu jefa", ask: "Pedirle un aumento a mi jefa", avatar: "/avatars/level-5.png" },
      { title: "Examen oral", subtitle: "Académico", ask: "Ensayar un examen oral", avatar: "/avatars/level-2.png" },
      { title: "Decir que no", subtitle: "En el trabajo", ask: "Decirle que no a un pedido urgente de mi jefe", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
  en: {
    meta: "Rehearse your thesis defence, a job interview or a difficult conversation with AI. Free.",
    title: "What do you want to rehearse?",
    lede: "Defences, interviews and difficult conversations. Free.",
    placeholder: "Describe the situation…",
    send: "Start",
    signIn: "Sign in",
    signUp: "Create account",
    popular: "Popular",
    terms: "Terms",
    privacy: "Privacy",
    support: "Support",
    more: {
      howTitle: "It's this simple",
      steps: [
        ["Say it", "Describe the situation or pick a scenario."],
        ["Rehearse out loud", "Mocki plays the jury, the interviewer or your manager."],
        ["Improve", "Get short feedback and try again."],
      ],
      kinds: {
        lead: "From the classroom to the kitchen table.",
        title: "Pick what to rehearse.",
        aside: "Four kinds of scenario. Tap one and Mocki steps into the role.",
        you: "You",
        cta: "Describe my situation",
        prev: "Previous",
        next: "Next",
        items: [
          {
            name: "Academic",
            body: "Thesis defences, oral exams and meetings with your advisor.",
            scene: "Thesis defence",
            who: "Chair of the jury",
            line: "Why this sample and not a larger one?",
            reply: "Because I was after depth, not representativeness.",
            ask: "Rehearse my thesis defence",
            avatars: ["/avatars/level-3.png", "/avatars/level-2.png", "/avatars/level-6.png"],
          },
          {
            name: "Interviews",
            body: "For the job you want, with questions for that role.",
            scene: "Interview · Product Manager",
            who: "Interviewer",
            line: "Tell me about a decision you made with little data.",
            reply: "We launched on five interviews and a prototype.",
            ask: "Rehearse a job interview",
            avatars: ["/avatars/level-4.png"],
          },
          {
            name: "Work",
            body: "Raises, difficult feedback and limits with your manager or team.",
            scene: "One-to-one with your manager",
            who: "Your manager",
            line: "This year's budget is already closed.",
            reply: "I understand. What date can we set to review it?",
            ask: "Ask my manager for a raise",
            avatars: ["/avatars/level-5.png"],
          },
          {
            name: "Personal life",
            body: "The talk with family, a partner or a friend you keep putting off.",
            scene: "Sunday at home",
            who: "Your brother",
            line: "Can you lend me some again? I'll pay you back.",
            reply: "I want to help, but this time I can't.",
            ask: "Tell my brother I can't lend him money",
            avatars: ["/avatars/level-1.png"],
          },
        ],
      },
      trust: {
        title: "Free, and only yours.",
        body: "Rehearsing means getting it wrong out loud. Here you can do it as often as you like, with no bill and no audience.",
        languages: "Rehearse in",
        question: "What happens to what I say here?",
        answers: "Mocki answers",
        points: ["Everything open, no weekly limits.", "Your rehearsals are yours; delete them in one click.", "We don't train models on your data."],
        deleted: "Thesis deleted",
        deletedBody: "In one click, along with everything written from it.",
      },
      ways: {
        title: "Help it keep going, or bring it to your classroom.",
        note: "Rehearsing is free.",
        noteDim: "These are two ways to go further.",
        institution: {
          tag: "Universities and institutes",
          title: "Mockio in your LMS",
          body: "Your students rehearse their defence from Moodle, Canvas or Blackboard.",
          points: ["They enter in one click from the course", "Your rubric in every report", "The grade returns to the gradebook"],
          cta: "See integration",
        },
        support: {
          tag: "For whoever wants to",
          title: "Is Mockio useful?",
          body: "It's free for everyone. If it helped you, you can support it.",
          points: ["From USD 1", "Once or every month", "Give or not, you get the same Mockio"],
          cta: "Support on Ko-fi",
        },
      },
    },
    cards: [
      { title: "Thesis defence", subtitle: "A jury of three", ask: "Rehearse my thesis defence", avatar: "/avatars/level-3.png" },
      { title: "Interview", subtitle: "Product Manager", ask: "Product Manager interview", avatar: "/avatars/level-4.png" },
      { title: "Ask for a raise", subtitle: "With your manager", ask: "Ask my manager for a raise", avatar: "/avatars/level-5.png" },
      { title: "Oral exam", subtitle: "Academic", ask: "Rehearse an oral exam", avatar: "/avatars/level-2.png" },
      { title: "Say no", subtitle: "At work", ask: "Say no to an urgent request from my manager", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
  pt: {
    meta: "Ensaie com IA sua defesa, uma entrevista ou uma conversa difícil. Grátis.",
    title: "O que você quer ensaiar?",
    lede: "Defesas, entrevistas e conversas difíceis. Grátis.",
    placeholder: "Conte a situação…",
    send: "Começar",
    signIn: "Entrar",
    signUp: "Criar conta",
    popular: "Populares",
    terms: "Termos",
    privacy: "Privacidade",
    support: "Apoiar",
    more: {
      howTitle: "Simples assim",
      steps: [
        ["Conte", "Descreva a situação ou escolha um cenário."],
        ["Ensaie em voz alta", "O Mocki faz a banca, o entrevistador ou sua chefe."],
        ["Melhore", "Receba um feedback curto e tente de novo."],
      ],
      kinds: {
        lead: "Da sala de aula à mesa de casa.",
        title: "Escolha o que ensaiar.",
        aside: "Quatro tipos de cenário. Toque em um e o Mocki entra no papel.",
        you: "Você",
        cta: "Contar minha situação",
        prev: "Anterior",
        next: "Próximo",
        items: [
          {
            name: "Acadêmicos",
            body: "Defesas, provas orais e reuniões com seu orientador.",
            scene: "Defesa de tese",
            who: "Presidente da banca",
            line: "Por que essa amostra e não uma maior?",
            reply: "Porque eu buscava profundidade, não representatividade.",
            ask: "Ensaiar minha defesa",
            avatars: ["/avatars/level-3.png", "/avatars/level-2.png", "/avatars/level-6.png"],
          },
          {
            name: "Entrevistas",
            body: "Para a vaga que você quer, com perguntas dessa função.",
            scene: "Entrevista · Product Manager",
            who: "Entrevistador",
            line: "Conte uma decisão que você tomou com poucos dados.",
            reply: "Lançamos com cinco entrevistas e um protótipo.",
            ask: "Ensaiar uma entrevista de emprego",
            avatars: ["/avatars/level-4.png"],
          },
          {
            name: "Trabalho",
            body: "Aumentos, feedback difícil e limites com a chefia ou a equipe.",
            scene: "Reunião com sua chefe",
            who: "Sua chefe",
            line: "Este ano o orçamento já está fechado.",
            reply: "Entendo. Que data marcamos para rever isso?",
            ask: "Pedir um aumento à minha chefe",
            avatars: ["/avatars/level-5.png"],
          },
          {
            name: "Vida pessoal",
            body: "Aquela conversa com a família, o par ou um amigo que você vem adiando.",
            scene: "Domingo em casa",
            who: "Seu irmão",
            line: "Me empresta de novo? Pago no fim do mês.",
            reply: "Quero ajudar, mas desta vez não posso.",
            ask: "Dizer ao meu irmão que não posso emprestar dinheiro",
            avatars: ["/avatars/level-1.png"],
          },
        ],
      },
      trust: {
        title: "Grátis, e só seu.",
        body: "Ensaiar é errar em voz alta. Aqui você pode fazer isso quantas vezes quiser, sem pagar e sem plateia.",
        languages: "Ensaie em",
        question: "O que acontece com o que eu digo aqui?",
        answers: "Mocki responde",
        points: ["Tudo aberto, sem limites semanais.", "Seus ensaios são seus; apague com um clique.", "Não treinamos modelos com seus dados."],
        deleted: "Trabalho apagado",
        deletedBody: "Com um clique, junto com tudo o que foi escrito a partir dele.",
      },
      ways: {
        title: "Ajude a continuar, ou leve para sua sala de aula.",
        note: "Ensaiar é grátis.",
        noteDim: "Estas são duas formas de ir mais longe.",
        institution: {
          tag: "Universidades e institutos",
          title: "Mockio no seu ambiente virtual",
          body: "Seus estudantes ensaiam a defesa pelo Moodle, Canvas ou Blackboard.",
          points: ["Entram com um clique a partir do curso", "Sua rubrica em cada ata", "A nota volta ao ambiente virtual"],
          cta: "Ver integração",
        },
        support: {
          tag: "Para quem quiser",
          title: "O Mockio te ajuda?",
          body: "É grátis para todos. Se te ajudou, você pode apoiar.",
          points: ["A partir de USD 1", "Uma vez ou todo mês", "Apoiando ou não, você usa o mesmo"],
          cta: "Apoiar no Ko-fi",
        },
      },
    },
    cards: [
      { title: "Defesa", subtitle: "Banca de três", ask: "Ensaiar minha defesa", avatar: "/avatars/level-3.png" },
      { title: "Entrevista", subtitle: "Product Manager", ask: "Entrevista para Product Manager", avatar: "/avatars/level-4.png" },
      { title: "Pedir aumento", subtitle: "Com sua chefe", ask: "Pedir um aumento à minha chefe", avatar: "/avatars/level-5.png" },
      { title: "Prova oral", subtitle: "Acadêmico", ask: "Ensaiar uma prova oral", avatar: "/avatars/level-2.png" },
      { title: "Dizer não", subtitle: "No trabalho", ask: "Dizer não a um pedido urgente do meu chefe", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
  fr: {
    meta: "Répétez votre soutenance, un entretien ou une conversation difficile avec l'IA. Gratuit.",
    title: "Que voulez-vous répéter ?",
    lede: "Soutenances, entretiens et conversations difficiles. Gratuit.",
    placeholder: "Décrivez la situation…",
    send: "Commencer",
    signIn: "Se connecter",
    signUp: "Créer un compte",
    popular: "Populaires",
    terms: "Conditions",
    privacy: "Confidentialité",
    support: "Soutenir",
    more: {
      howTitle: "C'est simple",
      steps: [
        ["Racontez", "Décrivez la situation ou choisissez un scénario."],
        ["Répétez à voix haute", "Mocki joue le jury, le recruteur ou votre manager."],
        ["Progressez", "Un retour court, puis un nouvel essai."],
      ],
      kinds: {
        lead: "De la salle de cours à la table familiale.",
        title: "Choisissez quoi répéter.",
        aside: "Quatre types de scénario. Touchez-en un et Mocki entre dans le rôle.",
        you: "Vous",
        cta: "Décrire ma situation",
        prev: "Précédent",
        next: "Suivant",
        items: [
          {
            name: "Études",
            body: "Soutenances, examens oraux et réunions avec votre directeur.",
            scene: "Soutenance de mémoire",
            who: "Présidente du jury",
            line: "Pourquoi cet échantillon et pas un plus grand ?",
            reply: "Parce que je cherchais la profondeur, pas la représentativité.",
            ask: "Répéter ma soutenance",
            avatars: ["/avatars/level-3.png", "/avatars/level-2.png", "/avatars/level-6.png"],
          },
          {
            name: "Entretiens",
            body: "Pour le poste que vous visez, avec les questions de ce métier.",
            scene: "Entretien · Product Manager",
            who: "Recruteur",
            line: "Parlez-moi d'une décision prise avec peu de données.",
            reply: "Nous avons lancé avec cinq entretiens et un prototype.",
            ask: "Répéter un entretien d'embauche",
            avatars: ["/avatars/level-4.png"],
          },
          {
            name: "Travail",
            body: "Augmentations, retours difficiles et limites avec votre manager ou l'équipe.",
            scene: "Point avec votre manager",
            who: "Votre manager",
            line: "Cette année, le budget est déjà bouclé.",
            reply: "Je comprends. Quelle date fixons-nous pour en reparler ?",
            ask: "Demander une augmentation",
            avatars: ["/avatars/level-5.png"],
          },
          {
            name: "Vie personnelle",
            body: "Cette discussion en famille, en couple ou entre amis que vous repoussez.",
            scene: "Dimanche à la maison",
            who: "Votre frère",
            line: "Tu peux encore me prêter un peu d'argent ?",
            reply: "Je veux t'aider, mais cette fois je ne peux pas.",
            ask: "Dire à mon frère que je ne peux pas lui prêter d'argent",
            avatars: ["/avatars/level-1.png"],
          },
        ],
      },
      trust: {
        title: "Gratuit, et rien qu'à vous.",
        body: "Répéter, c'est se tromper à voix haute. Ici, faites-le autant que vous voulez, sans payer et sans public.",
        languages: "Répétez en",
        question: "Que devient ce que je dis ici ?",
        answers: "Mocki répond",
        points: ["Tout est ouvert, sans limite hebdomadaire.", "Vos répétitions vous appartiennent ; supprimez-les en un clic.", "Nous n'entraînons pas de modèles avec vos données."],
        deleted: "Mémoire supprimé",
        deletedBody: "En un clic, avec tout ce qui en a été tiré.",
      },
      ways: {
        title: "Aidez-le à continuer, ou amenez-le en cours.",
        note: "Répéter est gratuit.",
        noteDim: "Voici deux façons d'aller plus loin.",
        institution: {
          tag: "Universités et écoles",
          title: "Mockio dans votre plateforme",
          body: "Vos étudiants répètent leur soutenance depuis Moodle, Canvas ou Blackboard.",
          points: ["Ils entrent en un clic depuis le cours", "Votre grille dans chaque rapport", "La note revient dans le carnet de notes"],
          cta: "Voir l'intégration",
        },
        support: {
          tag: "Pour qui le souhaite",
          title: "Mockio vous aide ?",
          body: "C'est gratuit pour tous. S'il vous a aidé, vous pouvez le soutenir.",
          points: ["Dès 1 USD", "Une fois ou chaque mois", "Avec ou sans don, c'est le même Mockio"],
          cta: "Soutenir sur Ko-fi",
        },
      },
    },
    cards: [
      { title: "Soutenance", subtitle: "Un jury de trois", ask: "Répéter ma soutenance", avatar: "/avatars/level-3.png" },
      { title: "Entretien", subtitle: "Product Manager", ask: "Entretien de Product Manager", avatar: "/avatars/level-4.png" },
      { title: "Augmentation", subtitle: "Avec votre manager", ask: "Demander une augmentation", avatar: "/avatars/level-5.png" },
      { title: "Examen oral", subtitle: "Académique", ask: "Répéter un examen oral", avatar: "/avatars/level-2.png" },
      { title: "Dire non", subtitle: "Au travail", ask: "Dire non à une demande urgente de mon manager", avatar: "/avatars/level-6.png" },
    ] as Card[],
  },
};

export function PublicLanding() {
  const { locale } = useLocale();
  const c = COPY[locale as keyof typeof COPY] ?? COPY.en;
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const boxRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    document.title = `Mockio | ${c.title}`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", c.meta);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", c.meta);
  }, [c]);

  // The box grows with what is typed, up to a few lines.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 180)}px`;
  }, [text]);

  /** Into the app with the request; signing in happens on the way if needed. */
  const go = (ask: string) => {
    const typed = ask.trim();
    if (typed.length < 3) return;
    savePendingAsk(typed);
    navigate("/app");
  };

  return (
    <main className="overflow-x-clip bg-black text-white">
      <div className="on-media relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      <HeroVideo bare focus="object-[50%_20%] md:object-[65%_15%]" src={HERO_VIDEO} poster={HERO_POSTER} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/55" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-black" />

      <div className="relative z-10 border-b border-white/15 pt-[env(safe-area-inset-top,0px)]">
        <AudienceTabs current="people" media className="mx-auto max-w-6xl px-4 sm:px-6" />
      </div>
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-4 sm:px-6">
        <Wordmark className="text-xl font-semibold text-white" />
        <div className="flex items-center gap-1">
          <Link to="/signin" className="focus-ring whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm text-white/80 transition-colors hover:text-white">
            {c.signIn}
          </Link>
          {/* Below 360px the two do not fit beside the name; sign-in leads to it. */}
          <Link to="/registro" className="focus-ring hidden whitespace-nowrap rounded-full bg-white px-3.5 min-[360px]:inline-flex py-1.5 text-sm font-medium text-black transition-opacity hover:opacity-85">
            {c.signUp}
          </Link>
        </div>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
        <h1 className="text-balance text-center text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{c.title}</h1>
        <p className="mt-3 text-center text-base text-white/75">{c.lede}</p>

        <form
          className="mt-8 w-full"
          onSubmit={(event) => {
            event.preventDefault();
            go(text);
          }}
        >
          <div className="flex items-end gap-2 rounded-3xl bg-white/10 p-2 pl-4 ring-1 ring-white/20 backdrop-blur-md transition-shadow focus-within:ring-2 focus-within:ring-white/60">
            <textarea
              ref={boxRef}
              rows={1}
              maxLength={6000}
              value={text}
              aria-label={c.title}
              placeholder={c.placeholder}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  go(text);
                }
              }}
              className="block min-h-10 flex-1 resize-none bg-transparent py-2 text-base leading-relaxed text-white outline-none placeholder:text-white/55"
            />
            <button
              type="submit"
              aria-label={c.send}
              disabled={text.trim().length < 3}
              className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-[transform,opacity] duration-150 ease-press active:scale-[0.94] disabled:opacity-40"
            >
              <ArrowUp className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="popular-heading" className="relative z-10 pb-8">
        <h2 id="popular-heading" className="mx-auto mb-3 w-full max-w-6xl px-4 text-sm font-medium text-white/70 sm:px-6">
          {c.popular}
        </h2>
        <ul className="mx-auto flex w-full max-w-6xl snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
          {c.cards.map((card) => (
            <li key={card.title} className="w-[58%] shrink-0 snap-start sm:w-[32%] lg:w-[19%]">
              <button
                type="button"
                onClick={() => go(card.ask)}
                className="focus-ring group flex w-full items-center gap-3 rounded-2xl bg-white/10 p-3 text-left ring-1 ring-white/15 backdrop-blur-md transition-[transform,background-color] duration-200 ease-press hover:-translate-y-0.5 hover:bg-white/15"
              >
                <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/10">
                  <img src={card.avatar} alt="" className="h-11 w-auto object-contain" />
                  <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{card.title}</span>
                  <span className="block truncate text-xs text-white/65">{card.subtitle}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      </div>

      <More
        m={c.more}
        onPick={go}
        onStart={() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
          boxRef.current?.focus({ preventScroll: true });
        }}
      />

      <footer className="mx-auto flex w-full max-w-6xl items-center justify-center gap-5 border-t border-white/10 px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-xs text-white/55 sm:px-6">
        <Link to="/terms" className="focus-ring rounded py-1.5 hover:text-white">
          {c.terms}
        </Link>
        <Link to="/privacy" className="focus-ring rounded py-1.5 hover:text-white">
          {c.privacy}
        </Link>
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="focus-ring rounded py-1.5 hover:text-white">
          {c.support}
        </a>
      </footer>
    </main>
  );
}

type More = (typeof COPY)["es"]["more"];

/**
 * Everything else the old landing said, cut to a line each: how it works,
 * what can be rehearsed, why it can be trusted, and the two ways to go further.
 * Nothing here asks to be read before the box above can be used.
 */
function More({ m, onPick, onStart }: { m: More; onPick: (ask: string) => void; onStart: () => void }) {
  const title = "text-xs font-medium uppercase tracking-[0.14em] text-white/50";
  return (
    <div className="on-media mx-auto w-full max-w-5xl px-4 sm:px-6">
      <section aria-labelledby="how-heading" className="py-16">
        <h2 id="how-heading" className={title}>
          {m.howTitle}
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {m.steps.map(([name, body], index) => (
            <li key={name}>
              <span className="text-sm text-accent-text">{index + 1}</span>
              <p className="mt-1 text-lg font-semibold">{name}</p>
              <p className="mt-1 text-sm text-white/65">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <ScenarioKinds copy={m.kinds} onPick={onPick} onStart={onStart} />

      <TrustSection copy={m.trust} />

      <WaysSection copy={m.ways} supportUrl={SUPPORT_URL} />
    </div>
  );
}
