# Mockio para empresas: a dónde van los datos

Las prácticas de un call center pueden traer datos de sus clientes. Esto es lo
que el código ya limita y lo que hay que activar en la consola de cada
proveedor antes de recibir datos de una empresa.

| Proveedor | Para qué | Qué hace el código | Qué falta activar a mano |
|---|---|---|---|
| OpenRouter | Modelo de lenguaje (entrevistador, evaluador, coach) | Solo usa endpoints que no guardan ni entrenan con lo que se les manda (`data_collection: "deny"`). Con `REALSESSIONS_OPENROUTER_PRIVACY=zdr` usa solo los de retención cero. | En la configuración de privacidad de OpenRouter, desactivar el registro de prompts. Probar `zdr` en staging: si un modelo no tiene endpoints de retención cero, la llamada falla. |
| Deepgram | Transcripción (Nova-3) y voz Aura-2 | Cada conexión va con `mip_opt_out=true`: el audio queda fuera de su programa de mejora de modelos. | Confirmar en la consola de Deepgram que el proyecto no guarda el audio, y pedir su acuerdo de tratamiento de datos (DPA). |
| DeepInfra | Voz Kokoro | Solo manda la frase que se va a decir, sin datos de la persona. | Confirmar en su política que no guarda las entradas, y pedir su DPA. |
| Groq | Modelo de lenguaje (entrevistador, evaluador, coach, tesis) y transcripción con Whisper. En producción desde diciembre de 2026 | Nada específico: depende de la configuración de la cuenta. | *Zero Data Retention* activada el 29 de diciembre de 2026 (console.groq.com → Settings → Data Controls). La Política de Privacidad y el aviso para empleados lo afirman: si se desactiva, o se usa una clave de otra organización de Groq, hay que corregirlos. Falta pedir su DPA. |
| Google (WaveNet) | Voz de respaldo | Solo manda la frase que se va a decir. | Ninguno para la voz. No usar el plan gratis de Gemini con datos de empresas. |

Variables nuevas para la línea de empresas:

- `DEEPINFRA_API_KEY`: activa Kokoro como primera voz.
- `REALSESSIONS_KOKORO_LANGUAGES`: idiomas en los que habla Kokoro (por defecto `es,pt,it,fr,en`). Se quita uno si no pasa la prueba a ciegas, y ese idioma pasa a WaveNet.
- `REALSESSIONS_OPENROUTER_PRIVACY`: `deny` (por defecto), `zdr` u `off`.
- `REALSESSIONS_STT_MULTILINGUAL=1`: transcribe con el modo multilingüe de Nova-3.
