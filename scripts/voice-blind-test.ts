/**
 * Blind listening test for the company line's voice (phase 0, task 1).
 *
 * Renders the same three debt-collection phrases in Spanish, Portuguese and
 * Italian with Kokoro (DeepInfra), Google WaveNet and Deepgram Aura-2, and
 * writes them under neutral letters so whoever listens cannot tell which is
 * which. The answer key goes to a separate file, to open only after scoring.
 *
 *   DEEPINFRA_API_KEY=… GOOGLE_TTS_API_KEY=… DEEPGRAM_API_KEY=… \
 *     npx tsx scripts/voice-blind-test.ts [out-dir]
 *
 *   Behind an HTTPS proxy (a cloud session), Node's fetch needs
 *   NODE_USE_ENV_PROXY=1 to use it.
 *
 * A provider whose key is missing is skipped and said so; Aura-2 has no
 * Portuguese voice, so Portuguese is a two-way test. Nothing here is used by
 * the app: it only prepares the samples for the decision.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";

type Lang = "es" | "pt" | "it";

const PHRASES: Record<Lang, string[]> = {
  es: [
    "Buenas tardes, le saluda Lucía, del área de cobranzas. ¿Hablo con el señor Ramírez?",
    "Entiendo que el mes ha sido difícil. ¿Le parece si dejamos un compromiso de pago para el viernes quince?",
    "Su cuota vencida es de cuatrocientos veinte soles, y hoy podemos dividirla en dos pagos sin intereses.",
  ],
  pt: [
    "Boa tarde, aqui é a Lúcia, do setor de cobrança. Eu falo com o senhor Ramírez?",
    "Entendo que o mês foi difícil. Podemos combinar um compromisso de pagamento para sexta-feira, dia quinze?",
    "A sua parcela em atraso é de quatrocentos e vinte reais, e hoje podemos dividi-la em dois pagamentos sem juros.",
  ],
  it: [
    "Buongiorno, sono Lucia, dell'ufficio recupero crediti. Parlo con il signor Ramírez?",
    "Capisco che il mese è stato difficile. Possiamo fissare un impegno di pagamento per venerdì quindici?",
    "La sua rata scaduta è di quattrocentoventi euro, e oggi possiamo dividerla in due pagamenti senza interessi.",
  ],
};

/** One female voice per provider and language, so the voices compare like for like. */
const KOKORO: Record<Lang, string> = { es: "ef_dora", pt: "pf_dora", it: "if_sara" };
const WAVENET: Record<Lang, { name: string; languageCode: string }> = {
  es: { name: "es-US-Wavenet-A", languageCode: "es-US" },
  pt: { name: "pt-BR-Wavenet-A", languageCode: "pt-BR" },
  it: { name: "it-IT-Wavenet-A", languageCode: "it-IT" },
};

interface Provider {
  id: "kokoro" | "wavenet" | "aura2";
  label: string;
  ready: () => boolean;
  /** Null when the provider has no voice in that language. */
  speak: (text: string, lang: Lang) => Promise<Uint8Array | null>;
}

async function ok(response: Response, who: string): Promise<Response> {
  if (!response.ok) throw new Error(`${who} answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response;
}

const kokoro: Provider = {
  id: "kokoro",
  label: "Kokoro-82M (DeepInfra)",
  ready: () => Boolean(process.env.DEEPINFRA_API_KEY),
  speak: async (text, lang) => {
    const response = await ok(
      await fetch("https://api.deepinfra.com/v1/openai/audio/speech", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.DEEPINFRA_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "hexgrad/Kokoro-82M", input: text, voice: KOKORO[lang], response_format: "mp3" }),
      }),
      "DeepInfra",
    );
    return new Uint8Array(await response.arrayBuffer());
  },
};

const wavenet: Provider = {
  id: "wavenet",
  label: "Google WaveNet",
  ready: () => Boolean(process.env.GOOGLE_TTS_API_KEY),
  speak: async (text, lang) => {
    const response = await ok(
      await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
        method: "POST",
        headers: { "X-Goog-Api-Key": process.env.GOOGLE_TTS_API_KEY ?? "", "Content-Type": "application/json" },
        body: JSON.stringify({ input: { text }, voice: WAVENET[lang], audioConfig: { audioEncoding: "MP3" } }),
      }),
      "Google",
    );
    const body = (await response.json()) as { audioContent?: string };
    if (!body.audioContent) throw new Error("Google returned no audio");
    return new Uint8Array(Buffer.from(body.audioContent, "base64"));
  },
};

/** Aura-2's voices per language, read from Deepgram's own model list. */
let auraVoices: Partial<Record<Lang, string>> | null = null;
async function auraVoiceFor(lang: Lang): Promise<string | null> {
  if (!auraVoices) {
    auraVoices = {};
    const response = await ok(
      await fetch("https://api.deepgram.com/v1/models", { headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}` } }),
      "Deepgram",
    );
    const body = (await response.json()) as { tts?: { canonical_name?: string; languages?: string[]; metadata?: { tags?: string[] } }[] };
    for (const model of body.tts ?? []) {
      const name = model.canonical_name ?? "";
      if (!name.startsWith("aura-2-")) continue;
      for (const code of model.languages ?? []) {
        const base = code.slice(0, 2) as Lang;
        const female = (model.metadata?.tags ?? []).some((tag) => /fem/i.test(tag));
        if (base in PHRASES && (!auraVoices[base] || female)) auraVoices[base] = name;
      }
    }
  }
  return auraVoices[lang] ?? null;
}

const aura2: Provider = {
  id: "aura2",
  label: "Deepgram Aura-2",
  ready: () => Boolean(process.env.DEEPGRAM_API_KEY),
  speak: async (text, lang) => {
    const model = await auraVoiceFor(lang);
    if (!model) return null;
    const response = await ok(
      await fetch(`https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}&encoding=mp3`, {
        method: "POST",
        headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      }),
      "Deepgram",
    );
    return new Uint8Array(await response.arrayBuffer());
  },
};

const PROVIDERS = [kokoro, wavenet, aura2];
const LANG_NAME: Record<Lang, string> = { es: "Español", pt: "Português", it: "Italiano" };

/** A fresh order for every phrase, so a letter never stands for one provider. */
function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

async function main() {
  const out = process.argv[2] ?? "voice-blind-test";
  await mkdir(out, { recursive: true });
  const ready = PROVIDERS.filter((provider) => provider.ready());
  for (const provider of PROVIDERS) if (!provider.ready()) console.warn(`skipped ${provider.label}: no key`);
  if (ready.length < 2) throw new Error("A blind test needs at least two providers with a key.");

  const key: Record<string, Record<string, string>> = {};
  const sections: string[] = [];
  let made = 0;
  for (const lang of Object.keys(PHRASES) as Lang[]) {
    const rows: string[] = [];
    for (const [i, phrase] of PHRASES[lang].entries()) {
      const clips: { provider: Provider; audio: Uint8Array }[] = [];
      for (const provider of ready) {
        try {
          const audio = await provider.speak(phrase, lang);
          if (audio) clips.push({ provider, audio });
        } catch (error) {
          console.warn(`${provider.label} ${lang}#${i + 1}: ${(error as Error).message}`);
        }
      }
      const id = `${lang}-${i + 1}`;
      key[id] = {};
      const players: string[] = [];
      for (const [n, clip] of shuffled(clips).entries()) {
        const letter = String.fromCharCode(65 + n);
        const file = `${id}-${letter}.mp3`;
        await writeFile(join(out, file), clip.audio);
        key[id][letter] = clip.provider.label;
        players.push(
          `<div class="clip"><b>${letter}</b><audio controls preload="none" src="${file}"></audio>` +
            `<select name="${id}-${letter}"><option value="">—</option>${[1, 2, 3, 4, 5].map((s) => `<option>${s}</option>`).join("")}</select></div>`,
        );
      }
      rows.push(`<li><p>“${phrase}”</p>${players.join("")}</li>`);
      made += clips.length;
      console.log(`${id}: ${clips.length} clips`);
    }
    sections.push(`<h2>${LANG_NAME[lang]}</h2><ol>${rows.join("")}</ol>`);
  }

  // Nothing to listen to is a failure, not a page of empty players.
  if (made === 0) {
    console.error("\nNo provider produced audio. Check the keys and balances above.");
    process.exit(1);
  }

  await writeFile(join(out, "answer-key.json"), JSON.stringify(key, null, 2));
  await writeFile(
    join(out, "index.html"),
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prueba a ciegas de voces</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;background:#141412;color:#eee}
li{margin:0 0 1.5rem}.clip{display:flex;gap:.75rem;align-items:center;margin:.35rem 0}audio{flex:1}select{font-size:1rem}
pre{white-space:pre-wrap;background:#222;padding:1rem;border-radius:.5rem}button{font-size:1rem;padding:.5rem 1rem}</style>
<h1>Prueba a ciegas de voces</h1>
<p>Escucha cada frase y pon una nota del 1 (robótica) al 5 (parece una persona de un call center real). Las letras cambian de frase en frase. No abras <code>answer-key.json</code> hasta terminar.</p>
${sections.join("\n")}
<button id="done">Ver mis notas</button><pre id="out"></pre>
<script>document.getElementById("done").onclick=()=>{const r={};document.querySelectorAll("select").forEach(s=>{if(s.value)r[s.name]=Number(s.value)});document.getElementById("out").textContent=JSON.stringify(r,null,2)}</script>`,
  );
  console.log(`\nListo: abre ${join(out, "index.html")} y no mires answer-key.json hasta puntuar.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
