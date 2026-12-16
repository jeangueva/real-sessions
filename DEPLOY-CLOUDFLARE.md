# Despliegue gratis: Cloudflare + contenedor + Neon + Upstash

Mockio corre en cuatro piezas, todas en planes gratuitos:

| Pieza | Dónde | Qué hace |
| --- | --- | --- |
| Web y dominio | Cloudflare Workers (`wrangler.jsonc`) | Sirve `web/dist` y reenvía `/api` y `/lti` al backend |
| Backend Node | Google Cloud Run con el `Dockerfile` | API, voz por WebSocket, IA |
| Base de datos | Neon (Postgres) | Progreso, cuentas, costos de IA |
| Caché | Upstash (Redis) | Conversaciones en curso y límites de uso |

El navegador solo ve `www.getmockio.com`: cookies y WebSocket funcionan como antes
porque todo es el mismo origen. El Worker firma cada petición con un secreto
compartido, y el backend rechaza (403) cualquier petición que no lo traiga, así
nadie puede saltarse el Worker ni falsificar su IP.

Los pasos van en orden. Cada uno dice qué copiar para el siguiente.

## 1. Base de datos en Neon

1. Crea una cuenta en neon.tech y un proyecto (región: `AWS US East` está bien).
2. Copia la cadena de conexión **pooled** (`postgresql://…-pooler…/neondb?sslmode=require`).
   Esa es tu `DATABASE_URL`.
3. Si todavía puedes entrar a la base de Render, pasa los datos:

   ```bash
   pg_dump --no-owner --no-acl -Fc "URL_EXTERNA_DE_RENDER" -f mockio.dump
   ```

   ```bash
   pg_restore --no-owner --no-acl -d "DATABASE_URL_DE_NEON" mockio.dump
   ```

   Si Render ya no deja entrar, no pasa nada: el backend crea las tablas solo al
   arrancar. Se pierden las cuentas y el progreso anteriores.

Límite gratis: 0.5 GB y la base se duerme tras 5 minutos sin uso (despierta en ~1 s).

## 2. Redis en Upstash

1. Crea una cuenta en upstash.com y una base Redis (misma región).
2. Copia la URL que empieza con `rediss://` (con dos s, es la cifrada).
   Esa es tu `REDIS_URL`.

Límite gratis: 500 000 comandos al mes, de sobra para empezar.

## 3. Backend en Google Cloud Run

Cloud Run cobra solo por uso y el nivel gratis cubre unos 2 millones de
peticiones al mes. Pide tarjeta para crear la cuenta, pero no cobra si no pasas
el límite. Pon una alerta de presupuesto de 1 USD en Facturación para estar tranquilo.

1. Instala `gcloud`, entra con `gcloud auth login` y crea un proyecto.
2. Genera dos secretos y guárdalos:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Uno para `REALSESSIONS_SESSION_SECRET` (si ya tenías uno en Render, usa el
   mismo para no cerrar la sesión de nadie) y otro para `REALSESSIONS_PROXY_SECRET`.
3. Desde la raíz del repo:

   ```bash
   gcloud run deploy mockio-api --source . --region us-east4 --allow-unauthenticated --port 8787 --min-instances 0 --max-instances 2 --memory 512Mi --timeout 3600 --session-affinity
   ```

4. En la consola de Cloud Run → `mockio-api` → **Editar y desplegar nueva revisión**
   → Variables, pon las mismas que tenías en Render más estas:

   | Variable | Valor |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | la de Neon |
   | `REDIS_URL` | la de Upstash |
   | `REALSESSIONS_SITE_URL` | `https://www.getmockio.com` |
   | `REALSESSIONS_TRUST_PROXY` | `1` |
   | `REALSESSIONS_PROXY_SECRET` | el secreto del paso 2 |
   | `REALSESSIONS_SESSION_SECRET` | el secreto del paso 2 |
   | `GROQ_API_KEY` + las variables de modelo | ver «IA gratis con Groq» abajo |
| `RESEND_API_KEY`, `EMAIL_FROM`, `DEEPGRAM_API_KEY`, `REALSESSIONS_SUPPORT_URL`… | las que tenías |

5. Copia la URL que te da (`https://mockio-api-xxxx.a.run.app`). Esa es tu `BACKEND_URL`.
   Si la abres directo debe responder `{"error":"Forbidden."}`: así sabes que el
   secreto está funcionando.

**Sin terminal:** en la consola, Cloud Run → **Deploy container** → *Continuously
deploy from a repository* conecta el repo de GitHub y construye con el
`Dockerfile` en cada push a `main`. Usa la región `us-east4`, que está junto a
Neon y Upstash. Deja el chequeo de arranque en **TCP**: uno HTTP recibe 403
porque no trae el secreto del Worker.

**Primera visita del día:** con `min-instances 0` el backend se apaga cuando no
hay nadie y la primera petición tarda unos segundos en despertarlo.

### IA gratis con Groq

Groq tiene un plan gratis sin tarjeta (console.groq.com → API Keys). Los ids de
Groq se escriben con `groq:` delante. Los límites gratis son por modelo y por
día, así que repartir las tareas entre dos modelos duplica lo que cabe en un día:

| Variable | Valor |
| --- | --- |
| `GROQ_API_KEY` | tu clave de Groq |
| `REALSESSIONS_INTERVIEWER_MODEL` | `groq:openai/gpt-oss-120b` |
| `REALSESSIONS_EVALUATOR_MODEL` | `groq:openai/gpt-oss-20b` |
| `REALSESSIONS_COACH_MODEL` | `groq:openai/gpt-oss-20b` |
| `REALSESSIONS_THESIS_MODEL` | `groq:openai/gpt-oss-120b` |
| `REALSESSIONS_DEFENSE_MODEL` | `groq:openai/gpt-oss-120b` |
| `REALSESSIONS_DEFENSE_EVALUATOR_MODEL` | `groq:openai/gpt-oss-120b` |

No pongas `REALSESSIONS_MODEL`: manda sobre todas las demás y junta todo en un
solo modelo. Revisa en console.groq.com → Models que esos ids sigan disponibles
y, en Limits, cuánto te deja usar al día.

Límites que se notan:

- Unos 200 000 tokens al día por modelo: alcanza para unas decenas de ensayos
  cortos al día entre todos los usuarios. Pasado el tope, la IA responde con
  error hasta la medianoche UTC.
- La defensa de tesis manda prompts largos y el plan gratis permite pocos
  tokens por minuto: puede fallar con tesis largas.
- Leer PDF escaneados y el análisis de cámara necesitan un modelo con visión
  (`REALSESSIONS_OCR_MODEL`). Si Groq lista uno en Models, ponlo con `groq:`
  delante; si no, esas dos funciones quedan apagadas. Los PDF con texto
  funcionan igual.

## 4. Web en Cloudflare Workers

1. El dominio `getmockio.com` debe estar en Cloudflare (Añadir sitio → cambiar los
   nameservers donde lo compraste). Borra los registros DNS viejos de `www` y del
   dominio raíz que apuntaban a Render.
2. Desde la raíz del repo:

   ```bash
   cd web && npm ci && npm run build && cd ..
   ```

   ```bash
   npx wrangler login
   ```

   ```bash
   npx wrangler secret put PROXY_SECRET
   ```

   (pega el mismo valor que `REALSESSIONS_PROXY_SECRET`)

3. En `wrangler.jsonc` pon tu URL en `"BACKEND_URL"` y despliega:

   ```bash
   npx wrangler deploy
   ```

   Wrangler conecta `www.getmockio.com` y `getmockio.com` al Worker y crea el
   certificado. El dominio sin `www` redirige a `www`.

Límite gratis: 100 000 peticiones al día. Los archivos estáticos no cuentan.

## 5. Comprobar

- `https://www.getmockio.com` carga la app.
- `https://www.getmockio.com/api/voice/config` responde JSON.
- Inicia sesión, haz un ensayo de voz y revisa que aparezca en «Mis sesiones».
- En el admin, «Costos de IA» muestra el ensayo.

## 6. El panel de admin

`mockio-admin` puede quedarse en Render (es gratis) apuntando a Neon: cambia su
`DATABASE_URL`. Si usa el rol `mockio_admin`, créalo en Neon y vuelve a darle
permisos, incluido `GRANT SELECT ON ai_usage TO mockio_admin;`.

## Actualizar después

- Cambios del backend: repite el `gcloud run deploy` del paso 3 (las variables se conservan).
- Cambios de la web: repite el build y `npx wrangler deploy` del paso 4.
