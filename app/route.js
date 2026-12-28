import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { comSessao } from '@/lib/sessao';
import { carregar } from '@/lib/dados';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await comSessao())) return new Response(null, { status: 303, headers: { Location: '/entrar' } });
  const html = await readFile(path.join(process.cwd(), 'conteudo', 'painel.html'), 'utf8');
  const dados = JSON.stringify(await carregar()).replace(/</g, '\\u003c');
  return new Response(html.replace('/*INICIAL*/null', () => dados), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}
