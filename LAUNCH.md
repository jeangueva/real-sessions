# Checklist de lanzamiento

Lo que hay que configurar y comprobar para que Mockio funcione con usuarios
reales. Mockio es 100% gratuito: no vende planes ni packs, y el apoyo es
voluntario, por Ko-fi. Todo se configura en **Railway → proyecto
`diligent-vitality` → servicio `real-sessions` → Variables**. Qué hace cada
variable está en [DEPLOY.md](DEPLOY.md); sus pasos para crear el servicio en
Render no aplican aquí.

Después de cambiar variables, Railway te pide aplicar los cambios (*Deploy*) y
vuelve a desplegar. En **Deployments → el último → Deploy Logs**, la línea de
arranque dice qué quedó activo:

```
Mockio API on http://localhost:8787 (sessions: redis, progress: postgres,
rate limits: redis, email: resend, voice: deepgram, web: served)
```

Si ahí dice `email: console` o `voice: browser`, falta la variable
correspondiente.

---

## 1. Imprescindible

Sin esto, el producto no funciona.

- [ ] **`OPENROUTER_API_KEY`** — el jurado, el entrevistador y los
  informes.
  - Dónde: [openrouter.ai](https://openrouter.ai) → Keys. Carga saldo:
    cada ensayo consume crédito.
  - Comprobar: un ensayo responde con la primera pregunta del jurado.
- [ ] **`REALSESSIONS_SITE_URL`** — tu dominio, con `https://` y sin `/`
  al final (por ejemplo `https://getmockio.com`).
  - De aquí salen los enlaces de los correos, los informes compartidos y
    las invitaciones a la sustentación grupal.
  - Va en los dos servicios, `real-sessions` y `mockio-admin`: sin ella, los
    correos que envía ese servicio enlazan a `localhost`.
  - Comprobar: el arranque de cada uno no avisa que falta.
- [ ] **`RESEND_API_KEY`** y **`EMAIL_FROM`** — los correos de cuenta.
  - Dónde: [resend.com](https://resend.com) → Domains: agrega tu dominio y
    copia los registros DNS hasta que diga *Verified*. Luego API Keys.
  - `EMAIL_FROM` debe ser de ese dominio, por ejemplo
    `Mockio <hola@getmockio.com>`.
  - El dominio debe tener **un solo** registro SPF. Si hay dos TXT que
    empiezan con `v=spf1`, los dos quedan sin efecto y los correos pueden caer
    en spam. En Namecheap → Advanced DNS, déjalos en uno, con host `@`:
    `v=spf1 include:send.getmockio.com include:spf.efwd.registrar-servers.com ~all`
  - Comprobar: al crear una cuenta llega el correo de verificación (revisa
    también spam).
- [ ] **`REALSESSIONS_LIFECYCLE_EMAIL=1`** — los correos programados: la
  cuenta regresiva a la fecha de sustentación, el calentamiento del día D y
  el recordatorio por inactividad.
  - Agrégala a mano en Variables: sin ella esos correos nunca salen. Desde
    ese momento les llegan a usuarios reales.
  - Ponla solo en `real-sessions`, nunca en tu `.env` local: tu laptop
    apunta a la misma base y le escribiría a clientes reales.
  - Comprobar: con una fecha de sustentación guardada, a las 07:00 (hora de
    Lima) llega el correo de la cuenta regresiva.
- [ ] **`REALSESSIONS_SUPPORT_URL=https://ko-fi.com/mockio`** — el botón
  "Abrir página de apoyo" del panel de apoyo voluntario.
  - Va en los dos servicios, `real-sessions` y `mockio-admin`.
  - En Ko-fi: PayPal conectado (Settings → Payments) y, para aportes
    mensuales, un nivel en Memberships sin beneficios dentro de Mockio:
    apoyar nunca desbloquea nada.
  - Sin ella, el panel dice que el enlace no está configurado y no muestra
    botón. Todo lo demás sigue funcionando.
  - Comprobar: el botón abre ko-fi.com/mockio (ver la prueba de humo).
- [ ] **`DEEPGRAM_API_KEY`** — la voz natural del jurado y la
  transcripción en vivo.
  - Dónde: [console.deepgram.com](https://console.deepgram.com) → API Keys.
  - Sin ella se usa la voz del navegador: suena robótica y en Firefox no
    hay reconocimiento de voz.
  - Comprobar: el arranque dice `voice: deepgram`.
- [ ] **Razón social en los Términos** — en
  `web/src/legal/content.ts`, `OPERATOR.entity` todavía dice "Mockio".
  Debe ser el nombre legal (empresa o persona natural), idealmente con
  RUC.

- [x] **Dominio** — `getmockio.com` y `www.getmockio.com` abren con su propio
  certificado.
  - Dónde: Railway → servicio → Settings → Networking → Custom Domain. Cada
    uno necesita en Namecheap los registros que Railway indica.

## 2. Recomendable

Cada una se apaga sola si falta, sin romper nada.

- [ ] **Mercado Pago y Paddle, solo si hay suscripciones antiguas** — ya no
  se vende nada, pero quien pagó antes de que Mockio fuera gratuito debe
  poder ver y cancelar su suscripción desde Ajustes, y los webhooks deben
  seguir registrando renovaciones y cancelaciones.
  - Si nunca hubo suscriptores, no hace falta ninguna de estas variables.
  - Mercado Pago: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_PUBLIC_KEY`,
    `MERCADOPAGO_MODE=live` y `MERCADOPAGO_WEBHOOK_SECRET`; webhook en
    `https://TU-DOMINIO/api/billing/webhook`.
  - Paddle: `PADDLE_ENV`, `PADDLE_API_KEY`, `PADDLE_CLIENT_TOKEN`,
    `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_MONTHLY`, `PADDLE_PRICE_YEARLY`;
    webhook en `https://TU-DOMINIO/api/billing/paddle/webhook`.
  - Comprobar: con una cuenta que tenga suscripción, Ajustes → Facturación
    la muestra y el botón "Cancel existing subscription" funciona.
- [ ] **`GOOGLE_CLIENT_ID`** — el botón "Continuar con Google".
  - Dónde: Google Cloud Console → APIs y servicios → Credenciales → ID de
    cliente OAuth (aplicación web).
  - En *Orígenes de JavaScript autorizados* va tu dominio.
- [ ] **`AZURE_SPEECH_KEY`** y **`AZURE_SPEECH_REGION`** — el acento de
  cada país en el jurado: un jurado peruano que suena peruano.
- [ ] **`GOOGLE_TTS_API_KEY`** — las voces en portugués de Brasil.
- [ ] **`B2B_INBOX`** — el correo donde llegan las solicitudes de
  universidades (si no, llegan a hello@getmockio.com).
- [ ] **`LTI_PRIVATE_KEY`** — obligatorio **antes** de conectar cualquier
  universidad; ver "Connecting a university" en DEPLOY.md.
- [ ] **Panel de administración** (`mockio-admin`): `ADMIN_EMAILS` (quién
  puede entrar), `ADMIN_DATABASE_URL`, `ADMIN_REDIS_URL` y las mismas
  `RESEND_API_KEY` / `EMAIL_FROM`.
- [ ] **`AFFILIATE_MIN_PAYOUT`** — el mínimo para pagar a afiliados
  (S/ 50 si no se pone). Debe ser el mismo valor en los dos servicios. Ya no
  se generan comisiones nuevas; solo aplica a las que quedaron de compras
  anteriores.
- [ ] **TURN** (`CALL_TURN_URL`, `CALL_TURN_USERNAME`,
  `CALL_TURN_CREDENTIAL`) — solo si en la prueba grupal las cámaras no se
  conectan. Servicios con plan gratuito: Metered, Twilio, Cloudflare.

## 3. Prueba de humo (unos 30 minutos)

Hazla en producción, con tu dominio, antes de anunciar.

- [ ] **Cuenta**: crea una con un correo real, confirma desde el correo y
  pide "olvidé mi contraseña" para ver que también llega.
- [ ] **Ensayo gratis**: sube una tesis en PDF, espera el diagnóstico y haz
  el ensayo express hasta ver el acta con la nota.
- [ ] **Apoyo**: en la landing y en Ajustes → Facturación, el panel "Apoyo
  voluntario" muestra el botón "Abrir página de apoyo".
  - El botón abre ko-fi.com/mockio.
  - Haz un aporte de US$1 y confirma que llega a tu PayPal.
  - Ninguna función cambia por haber apoyado.
- [ ] **Sustentación grupal**: con un compañero, cada uno en su
  dispositivo.
  - Desde Chrome en el celular del compañero: invita, entra, se ven y se
    escuchan.
  - Él responde una pregunta y, al terminar, ve su parte del informe.
- [ ] **Celular**: repite el ensayo gratis desde un celular, para revisar
  que todo cabe en pantalla.
- [ ] **Legal**: abre `/terms` y `/privacy` y revisa que no quede ningún
  aviso de borrador, y que el apoyo diga Ko-fi y PayPal.

## 4. Fuera del código

- [ ] Que un abogado peruano revise los Términos y la Privacidad. Temas:
  - Código de Protección y Defensa del Consumidor (INDECOPI).
  - Ley de Protección de Datos Personales (Ley 29733).
  - Inscripción de bancos de datos personales ante la autoridad.
- [ ] El correo `hello@getmockio.com` existe y alguien lo lee: es el de
  reembolsos y consultas que citan los Términos.
- [ ] Libro de reclamaciones virtual: exigido en Perú para quien vende en
  línea. Mockio ya no vende nada; que el abogado confirme si igual hace
  falta (por ejemplo, mientras haya suscripciones antiguas activas).
