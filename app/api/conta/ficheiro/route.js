import { contaAtual } from '@/lib/contas';
import { resumoDoFicheiro } from '@/lib/fit';

/** Lê um ficheiro do relógio e devolve o resumo. Não guarda nada: o atleta confirma antes. */
export async function POST(req) {
  const c = await contaAtual().catch(() => null);
  if (c?.tipo !== 'atleta') return Response.json({ erro: 'Sessão terminada.' }, { status: 401 });
  if (Number(req.headers.get('content-length')) > 4e6) return Response.json({ erro: 'O ficheiro é demasiado grande.' }, { status: 413 });
  try {
    const b = new Uint8Array(await req.arrayBuffer());
    if (!b.length || b.length > 4e6) throw new Error('O ficheiro está vazio ou é demasiado grande.');
    return Response.json(resumoDoFicheiro(b));
  } catch (e) {
    return Response.json({ erro: /ficheiro/.test(e.message) ? e.message : 'Não consegui ler este ficheiro.' }, { status: 400 });
  }
}
