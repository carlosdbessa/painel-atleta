import { comSessao } from '@/lib/sessao';
import { lerTreino } from '@/lib/treino';

export const maxDuration = 60;

export async function GET(req) {
  if (!(await comSessao())) return Response.json({ erro: 'Sessão terminada.' }, { status: 401 });
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!/^\d{1,15}$/.test(id)) return Response.json({ erro: 'Treino inválido.' }, { status: 400 });
  try {
    const t = await lerTreino(Number(id));
    return t ? Response.json(t, { headers: { 'Cache-Control': 'private, no-store' } }) : Response.json({ erro: 'Treino não encontrado.' }, { status: 404 });
  } catch (e) {
    console.error(e);
    return Response.json({ erro: e.message }, { status: 502 });
  }
}
