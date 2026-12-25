// Variables fijas para que los tests sean reproducibles.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave_de_tests_powerup';

// Seguridad: los tests nunca deben usar una DATABASE_URL (por ejemplo la de producción
// definida en un .env local). dotenv no pisa variables ya definidas, aunque estén vacías.
process.env.DATABASE_URL = '';

// Los tests no usan reCAPTCHA ni envían correos reales, aunque el .env local tenga claves.
process.env.RECAPTCHA_SECRET_KEY = '';
process.env.EMAIL_TRANSPORT = 'memory';
