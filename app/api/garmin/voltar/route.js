import { after } from 'next/server';
import { contaAtual } from '@/lib/contas';
import { lerPedido, ligar } from '@/lib/garminContas';
import { enviarPlano } from '@/lib/garminPlano';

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
    const r = await ligar(c.id, codigo, p.segredo);
    if (r !== 'outra') after(() => enviarPlano(c.id).catch((e) => console.error('Plano para a Garmin:', e.message)));
    return ir('/conta?garmin=' + r);
  } catch (e) {
    console.error(e);
    return ir('/conta?garmin=erro');
  }
}
