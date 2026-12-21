// Loads the API key from .env.local or .env into this process only; the value is never printed.
export function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    try { process.loadEnvFile(f); } catch {}
  }
  const key = process.env.AI_PROVIDER === "gemini" ? "GEMINI_API_KEY" : "OPENROUTER_API_KEY";
  if (!process.env[key]) throw new Error(`${key} is not set in .env.local or .env`);
}
