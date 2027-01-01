import { contaAtual } from '@/lib/contas';
import { lerPedido, ligar } from '@/lib/garminContas';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const ir = (u) => new Response(null, { status: 303, headers: { Location: u, 'Cache-Control': 'no-store' } });

/** A Garmin devolve sempre ao mesmo endereço. Se o pedido começou no endereço de um grupo, termina lá, onde está a sessão. */
export async function GET(req) {
  const u = new URL(req.url), p = lerPedido(u.searchParams.get('state')), codigo = u.searchParams.get('code');
  if (!p) return ir('/conta?garmin=erro');
  if (new URL(p.origem).host !== req.headers.get('host')) return ir(`${p.origem}/api/garmin/voltar${u.search}`);
  if (!codigo) return ir('/conta?garmin=nao');
  try {
    // Quem volta tem de ser quem pediu: impede que alguém ligue a sua Garmin à conta de outro.
    const c = await contaAtual();
    if (c?.tipo !== 'atleta' || c.id !== p.conta) return ir('/conta?garmin=erro');
    return ir('/conta?garmin=' + (await ligar(c.id, codigo, p.segredo)));
  } catch (e) {
    console.error(e);
    return ir('/conta?garmin=erro');
  }
}
