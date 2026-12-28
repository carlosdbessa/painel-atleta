import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { env } from './env.js';

export const COOKIE = 'sessao';
export const DIAS = 90;
const resumo = (t) => createHash('sha256').update(t).digest();
export const iguais = (a, b) => timingSafeEqual(resumo(a), resumo(b));
// Mudar a password ou o segredo termina todas as sessões.
const assinar = (t) =>
  createHmac('sha256', env('CRON_SECRET') + '|' + env('APP_PASSWORD')).update('sessao:' + t).digest('hex');

export function passwordCerta(p) {
  const certa = env('APP_PASSWORD');
  if (certa.length < 12) throw new Error('APP_PASSWORD precisa de pelo menos 12 caracteres.');
  return iguais(String(p ?? ''), certa);
}
export function nova() {
  const ate = String(Date.now() + DIAS * 864e5);
  return ate + '.' + assinar(ate);
}
export async function comSessao() {
  const [ate, marca] = ((await cookies()).get(COOKIE)?.value ?? '').split('.');
  return !!marca && Number(ate) > Date.now() && iguais(marca, assinar(ate));
}
