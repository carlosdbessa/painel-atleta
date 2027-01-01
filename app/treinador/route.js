import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { comSessao } from '@/lib/sessao';
import { paginaDeErro } from '@/lib/erro';
import { grupoDe, paraContas } from '@/lib/grupos';

export const dynamic = 'force-dynamic';

/** Demonstração do painel do treinador. Os atletas são inventados: não lê a base de dados nem a Garmin. */
export async function GET(req) {
  if (grupoDe(req)) return paraContas();
  try {
    if (!(await comSessao())) return new Response(null, { status: 303, headers: { Location: '/entrar' } });
    const html = await readFile(path.join(process.cwd(), 'conteudo', 'treinador.html'), 'utf8');
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    return paginaDeErro(e);
  }
}
