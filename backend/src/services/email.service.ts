import { AppError } from '../utils/AppError';

/**
 * Envío de correos.
 *
 * EMAIL_TRANSPORT elige cómo se envían:
 *   resend  -> API de Resend (producción). Requiere RESEND_API_KEY y EMAIL_FROM.
 *   console -> se imprimen en la consola del backend (desarrollo local).
 *   memory  -> se guardan en memoria (tests y e2e: GET /api/test/last-email).
 * Si no se define: memory en tests, resend en producción y console en desarrollo.
 */
export type EmailTransport = 'resend' | 'console' | 'memory';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

type Env = Record<string, string | undefined>;

const RESEND_URL = 'https://api.resend.com/emails';
const sentEmails: EmailMessage[] = [];

export function getEmailTransport(env: Env = process.env): EmailTransport {
  const configured = env.EMAIL_TRANSPORT?.trim().toLowerCase();

  if (configured === 'resend' || configured === 'console' || configured === 'memory') {
    return configured;
  }

  if (env.NODE_ENV === 'test') return 'memory';
  if (env.NODE_ENV === 'production') return 'resend';
  return 'console';
}

async function sendWithResend(message: EmailMessage, env: Env): Promise<void> {
  const apiKey = env.RESEND_API_KEY?.trim();

  if (!apiKey) {
    throw new AppError('El envío de correos no está configurado (falta RESEND_API_KEY)', 500);
  }

  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.EMAIL_FROM?.trim() || 'PowerUp <onboarding@resend.dev>',
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html
    })
  });

  if (!response.ok) {
    console.error('Resend respondió', response.status, await response.text());
    throw new AppError('No se pudo enviar el correo. Probá nuevamente en unos minutos.', 502);
  }
}

export async function sendEmail(message: EmailMessage, env: Env = process.env): Promise<void> {
  const transport = getEmailTransport(env);

  if (transport === 'memory') {
    sentEmails.push(message);
    return;
  }

  if (transport === 'console') {
    console.log(`\n=== Correo para ${message.to}: ${message.subject} ===\n${message.text}\n`);
    return;
  }

  await sendWithResend(message, env);
}

/** Último correo enviado a una dirección (solo transporte memory). */
export function getLastEmailTo(to: string): EmailMessage | undefined {
  return [...sentEmails].reverse().find((message) => message.to === to.toLowerCase());
}

export function clearSentEmails(): void {
  sentEmails.length = 0;
}

// --- Plantillas ------------------------------------------------------------

function layout(title: string, body: string): string {
  return `<!doctype html><html lang="es"><body style="font-family:Arial,sans-serif;color:#1f2937">
<h2 style="color:#2563eb">PowerUp</h2><h3>${title}</h3>${body}
<p style="color:#6b7280;font-size:12px">Si no fuiste vos, ignorá este correo.</p></body></html>`;
}

export function verificationEmail(to: string, nombre: string, codigo: string, minutes: number): EmailMessage {
  return {
    to,
    subject: `Tu código de verificación de PowerUp: ${codigo}`,
    text: `Hola ${nombre}:\n\nTu código para verificar la cuenta es ${codigo}.\nVence en ${minutes} minutos.`,
    html: layout(
      'Verificá tu cuenta',
      `<p>Hola ${nombre}:</p><p>Tu código para verificar la cuenta es</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">${codigo}</p><p>Vence en ${minutes} minutos.</p>`
    )
  };
}

export function passwordResetEmail(to: string, nombre: string, link: string, minutes: number): EmailMessage {
  return {
    to,
    subject: 'Restablecé tu contraseña de PowerUp',
    text: `Hola ${nombre}:\n\nPara elegir una contraseña nueva entrá a:\n${link}\n\nEl link vence en ${minutes} minutos y sirve una sola vez.`,
    html: layout(
      'Restablecé tu contraseña',
      `<p>Hola ${nombre}:</p><p>Para elegir una contraseña nueva hacé clic en el botón.</p>
<p><a href="${link}" style="background:#2563eb;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Restablecer contraseña</a></p>
<p>El link vence en ${minutes} minutos y sirve una sola vez.</p>`
    )
  };
}
