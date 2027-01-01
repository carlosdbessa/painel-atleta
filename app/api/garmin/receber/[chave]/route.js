import { gunzipSync } from 'node:zlib';
import { anotarAviso, configurada, receber, veioDaGarmin } from '@/lib/garminContas';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const GET = () => new Response('ok');
/** A Garmin envia para aqui os treinos de quem ligou a conta. */
export async function POST(req, { params }) {
  const { chave } = await params;
  const quem = configurada() ? veioDaGarmin(chave, req.headers.get('garmin-client-id')) : 'nao';
  if (quem !== 'ok') {
    if (quem === 'cliente') await anotarAviso({ erro: 'cliente' });
    return new Response('Sem acesso.', { status: 403 });
  }
  let corpo;
  try {
    let b = Buffer.from(await req.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b, { maxOutputLength: 6e7 });
    corpo = JSON.parse(b.toString('utf8'));
  } catch {
    // Repetir não ajudaria: responde 200 para a Garmin não insistir.
    console.error('Garmin: aviso ilegível.');
    await anotarAviso({ erro: 'ilegivel' });
    return new Response('ok');
  }
  try {
    await anotarAviso(await receber(corpo));
    return new Response('ok');
  } catch (e) {
    // Com 500, a Garmin volta a tentar mais tarde e o treino não se perde.
    console.error(e);
    await anotarAviso({ erro: 'guardar' });
    return new Response('Falhou.', { status: 500 });
  }
}
