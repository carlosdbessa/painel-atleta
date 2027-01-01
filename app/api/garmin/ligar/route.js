import { contaAtual } from '@/lib/contas';
import { configurada, pedidoDeLigacao } from '@/lib/garminContas';

export const dynamic = 'force-dynamic';
const ir = (u) => new Response(null, { status: 303, headers: { Location: u, 'Cache-Control': 'no-store' } });

/** Leva o atleta à página da Garmin, onde autoriza a partilha. */
export async function GET(req) {
  const c = await contaAtual().catch(() => null);
  if (c?.tipo !== 'atleta' || !configurada()) return ir('/conta');
  return ir(pedidoDeLigacao(c.id, `${req.headers.get('x-forwarded-proto') ?? 'https'}://${req.headers.get('host')}`));
}
