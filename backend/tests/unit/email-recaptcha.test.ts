import { afterEach, describe, expect, it, vi } from 'vitest';
import { getEmailTransport, passwordResetEmail, sendEmail, verificationEmail } from '../../src/services/email.service';
import { isRecaptchaEnabled, verificarRecaptcha } from '../../src/middlewares/recaptcha.middleware';
import { generateLinkToken, generateNumericCode, hashToken } from '../../src/services/userToken.service';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('transporte de correo', () => {
  it('por defecto: memory en tests, console en desarrollo y resend en producción', () => {
    expect(getEmailTransport({ NODE_ENV: 'test' })).toBe('memory');
    expect(getEmailTransport({ NODE_ENV: 'development' })).toBe('console');
    expect(getEmailTransport({ NODE_ENV: 'production' })).toBe('resend');
    expect(getEmailTransport({ NODE_ENV: 'production', EMAIL_TRANSPORT: 'console' })).toBe('console');
  });

  it('con Resend envía el correo a la API con la clave', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await sendEmail(verificationEmail('ana@test.com', 'Ana', '123456', 15), {
      EMAIL_TRANSPORT: 'resend',
      RESEND_API_KEY: 're_clave',
      EMAIL_FROM: 'PowerUp <no-reply@powerup.app>'
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.headers.Authorization).toBe('Bearer re_clave');
    expect(JSON.parse(options.body)).toMatchObject({ from: 'PowerUp <no-reply@powerup.app>', to: ['ana@test.com'] });
  });

  it('sin RESEND_API_KEY no intenta enviar', async () => {
    await expect(
      sendEmail(verificationEmail('ana@test.com', 'Ana', '123456', 15), { EMAIL_TRANSPORT: 'resend' })
    ).rejects.toThrow(/RESEND_API_KEY/);
  });

  it('las plantillas incluyen el código y el link', () => {
    expect(verificationEmail('a@test.com', 'Ana', '042931', 15).text).toContain('042931');
    expect(passwordResetEmail('a@test.com', 'Ana', 'https://x/restablecer?token=abc', 30).html).toContain(
      'https://x/restablecer?token=abc'
    );
  });
});

describe('códigos y tokens', () => {
  it('el código tiene siempre 6 dígitos y el token 64 caracteres hexadecimales', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generateNumericCode()).toMatch(/^\d{6}$/);
    }
    expect(generateLinkToken()).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken('123456')).toHaveLength(64);
  });
});

describe('reCAPTCHA', () => {
  function run(body: Record<string, unknown>) {
    const next = vi.fn();
    return verificarRecaptcha({ body, ip: '1.2.3.4' } as never, {} as never, next).then(() => next);
  }

  it('se omite sin clave fuera de producción y es obligatorio en producción', () => {
    expect(isRecaptchaEnabled({ NODE_ENV: 'development' })).toBe(false);
    expect(isRecaptchaEnabled({ NODE_ENV: 'test', RECAPTCHA_SECRET_KEY: 'x' })).toBe(true);
    expect(isRecaptchaEnabled({ NODE_ENV: 'production' })).toBe(true);
  });

  it('rechaza un pedido sin token', async () => {
    vi.stubEnv('RECAPTCHA_SECRET_KEY', 'secreto');

    const next = await run({});

    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 400, code: 'RECAPTCHA_INVALID' });
  });

  it('valida el token contra Google', async () => {
    vi.stubEnv('RECAPTCHA_SECRET_KEY', 'secreto');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true }) });
    vi.stubGlobal('fetch', fetchMock);

    const next = await run({ recaptchaToken: 'token-del-widget' });

    expect(next).toHaveBeenCalledWith();
    const params = fetchMock.mock.calls[0][1].body as URLSearchParams;
    expect(params.get('secret')).toBe('secreto');
    expect(params.get('response')).toBe('token-del-widget');
  });

  it('rechaza un token que Google no acepta', async () => {
    vi.stubEnv('RECAPTCHA_SECRET_KEY', 'secreto');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: false }) }));

    const next = await run({ recaptchaToken: 'vencido' });

    expect(next.mock.calls[0][0]).toMatchObject({ code: 'RECAPTCHA_INVALID' });
  });
});
