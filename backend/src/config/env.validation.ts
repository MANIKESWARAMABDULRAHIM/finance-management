export function validateEnv(config: Record<string, unknown>) {
  const port = Number(config.PORT ?? 5000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('Environment validation error: PORT must be a valid TCP port number.');
  }

  const mongoUri = String(config.MONGODB_URI ?? '').trim();
  if (!mongoUri) {
    throw new Error(
      'Environment validation error: MONGODB_URI is missing. Configure it in backend/.env before starting the server.',
    );
  }

  const jwtSecret = String(config.JWT_SECRET ?? '').trim();
  if (!jwtSecret || jwtSecret.length < 16) {
    throw new Error(
      'Environment validation error: JWT_SECRET must be at least 16 characters long in backend/.env.',
    );
  }

  return {
    ...config,
    PORT: port,
    MONGODB_URI: mongoUri,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: String(config.JWT_EXPIRES_IN || '1d'),
    CLIENT_ORIGIN: String(config.CLIENT_ORIGIN || 'http://localhost:5173'),
  };
}
