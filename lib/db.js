import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

let cliente;
export function db() {
  return (cliente ??= createClient(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
}
export async function ok(consulta) {
  const { data, error } = await consulta;
  if (error) throw new Error('Supabase: ' + error.message);
  return data;
}
export async function lerTudo(tabela, ordem, desde) {
  const o = [];
  for (let i = 0; ; i += 1000) {
    const p = await ok(db().from(tabela).select('*').gte('data', desde).order(ordem).range(i, i + 999));
    o.push(...p);
    if (p.length < 1000) return o;
  }
}
export async function lerEstado(chaves) {
  const r = await ok(db().from('painel_estado').select('chave,valor').in('chave', chaves));
  return Object.fromEntries(r.map((x) => [x.chave, x.valor]));
}
export const gravarEstado = (chave, valor) =>
  ok(db().from('painel_estado').upsert({ chave, valor, atualizado: new Date().toISOString() }));
