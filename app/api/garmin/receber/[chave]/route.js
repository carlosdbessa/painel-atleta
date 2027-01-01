import { gunzipSync } from 'node:zlib';
import { configurada, receber, veioDaGarmin } from '@/lib/garminContas';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export const GET = () => new Response('ok');
/** A Garmin envia para aqui os treinos de quem ligou a conta. */
export async function POST(req, { params }) {
  const { chave } = await params;
  if (!configurada() || !veioDaGarmin(chave, req.headers.get('garmin-client-id'))) return new Response('Sem acesso.', { status: 403 });
  let corpo;
  try {
    let b = Buffer.from(await req.arrayBuffer());
    if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b, { maxOutputLength: 6e7 });
    corpo = JSON.parse(b.toString('utf8'));
  } catch {
    // Repetir não ajudaria: responde 200 para a Garmin não insistir.
    console.error('Garmin: aviso ilegível.');
    return new Response('ok');
  }
  try {
    await receber(corpo);
    return new Response('ok');
  } catch (e) {
    // Com 500, a Garmin volta a tentar mais tarde e o treino não se perde.
    console.error(e);
    return new Response('Falhou.', { status: 500 });
  }
}
