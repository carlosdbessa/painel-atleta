export function env(nome) {
  const v = process.env[nome]?.trim();
  if (!v) throw new Error(`Falta a variável ${nome}.`);
  return v;
}
const TODAS = ['GARMIN_API_KEY', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'APP_PASSWORD', 'CRON_SECRET'];
export const emFalta = () => TODAS.filter((n) => !process.env[n]?.trim());
