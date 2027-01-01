import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { comSessao } from '@/lib/sessao';
import { paginaDeErro } from '@/lib/erro';
import { carregar } from '@/lib/dados';
import { grupoDe, paraContas } from '@/lib/grupos';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (grupoDe(req)) return paraContas();
  try {
    return await abrir();
  } catch (e) {
    return paginaDeErro(e);
  }
}
async function abrir() {
  if (!(await comSessao())) return new Response(null, { status: 303, headers: { Location: '/entrar' } });
  const html = await readFile(path.join(process.cwd(), 'conteudo', 'painel.html'), 'utf8');
  const plano = JSON.parse(await readFile(path.join(process.cwd(), 'conteudo', 'plano.json'), 'utf8'));
  const dados = JSON.stringify({ ...(await carregar()), plano }).replace(/</g, '\\u003c');
  return new Response(html.replace('/*INICIAL*/null', () => dados), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}
