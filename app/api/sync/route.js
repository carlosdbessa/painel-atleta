import { comSessao, iguais } from '@/lib/sessao';
import { env } from '@/lib/env';
import { sincronizar } from '@/lib/sync';
import { after } from 'next/server';
import { renovarTodas } from '@/lib/garminContas';
import { enviarTodos } from '@/lib/garminPlano';

export const maxDuration = 120;

async function correr() {
  try {
    return Response.json(await sincronizar());
  } catch (e) {
    console.error(e);
    return Response.json({ erro: e.message }, { status: 502 });
  }
}
// Chamado pelo Vercel todas as manhãs.
export async function GET(req) {
  if (!iguais(req.headers.get('authorization') ?? '', 'Bearer ' + env('CRON_SECRET')))
    return Response.json({ erro: 'Sem acesso.' }, { status: 401 });
  await renovarTodas().catch((e) => console.error('Garmin dos atletas:', e.message));
  after(() => enviarTodos().catch((e) => console.error('Plano para a Garmin:', e.message)));
  return correr();
}
// Chamado pelo painel.
export async function POST() {
  if (!(await comSessao())) return Response.json({ erro: 'Sessão terminada.' }, { status: 401 });
  return correr();
}
