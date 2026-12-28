import { comSessao } from '@/lib/sessao';
import { gravarEstado } from '@/lib/db';

const PESOS = ['hrv', 'fc', 'sono', 'div', 'tsb', 'rac'], TAREFAS = ['treino', 'mob', 'agua', 'notas', 'cama'];
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;

function validar(chave, v) {
  if (!v || typeof v !== 'object') return null;
  if (chave === 'pesos') return PESOS.every((k) => num(v[k], 0, 50)) ? Object.fromEntries(PESOS.map((k) => [k, v[k]])) : null;
  if (chave === 'fc') {
    const max = v.max ?? null, limiar = v.limiar ?? null;
    if ((max !== null && !num(max, 120, 230)) || (limiar !== null && !num(limiar, 90, 225)) || (max && limiar && limiar >= max)) return null;
    return { max, limiar };
  }
  if (/^dia:\d{4}-\d\d-\d\d$/.test(chave)) return Object.fromEntries(TAREFAS.map((k) => [k, v[k] === true]));
  return null;
}

export async function PUT(req) {
  if (!(await comSessao())) return Response.json({ erro: 'Sessão terminada.' }, { status: 401 });
  const { chave, valor } = await req.json().catch(() => ({}));
  const limpo = validar(String(chave), valor);
  if (!limpo) return Response.json({ erro: 'Valor inválido.' }, { status: 400 });
  try {
    await gravarEstado(chave, limpo);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ erro: 'Não foi possível guardar.' }, { status: 502 });
  }
}
