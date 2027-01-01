import { createHash } from 'node:crypto';
import { db, ok } from './db.js';
import { hoje, somar } from './datas.js';
import { acessoDe, configurada } from './garminContas.js';

// Plano do treinador para o calendário do Garmin Connect, e daí para o relógio (Training API).
const CRIAR = process.env.GARMIN_CRIAR_TREINO_URL ?? 'https://apis.garmin.com/workoutportal/workout/v2';
const TREINO = process.env.GARMIN_TREINO_URL ?? 'https://apis.garmin.com/training-api/workout/v2';
const MARCAR = process.env.GARMIN_MARCAR_URL ?? 'https://apis.garmin.com/training-api/schedule';
const DIAS = 7, FOLGA = 5; // segundos por km, para cada lado do ritmo pedido
const T = (n) => db().from('painel_' + n);

const nr = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const mmss = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const ms = (ritmo) => Math.round(1e6 / ritmo) / 1000; // segundos por km para metros por segundo
function medida(v, u) {
  if (u === 'm' || u === 'km') return { durationType: 'DISTANCE', durationValue: Math.round(u === 'km' ? v * 1000 : v), durationValueType: 'METER' };
  return { durationType: 'TIME', durationValue: Math.round(u === 'min' ? v * 60 : v) };
}
const passo = (intensity, v, u, ritmos, description = null) => ({ type: 'WorkoutStep', stepOrder: 0, intensity, description, ...medida(v, u),
  ...(ritmos ? { targetType: 'PACE', targetValueLow: ms(ritmos[1]), targetValueHigh: ms(ritmos[0]) } : { targetType: 'OPEN' }) });

/** Converte um treino do plano num treino da Garmin. Devolve null nos dias sem corrida. */
export function treinoGarmin(p) {
  if (!p || p.tipo === 'descanso' || (!p.s && !(p.km > 0))) return null;
  const S = [], s = p.s;
  if (s) {
    if (s.aq?.v) S.push(passo('WARMUP', s.aq.v, s.aq.u, null, 'Aquecimento'));
    if (s.d1) S.push(passo('REST', s.d1, 'min', null, 'Descanso'));
    s.b.forEach((b, i) => {
      const faz = passo('INTERVAL', b.q, b.u, b.p ? [b.p - FOLGA, b.p + FOLGA] : null, `${nr(b.q)} ${b.u}${b.p ? ` a ${mmss(b.p)}` : ''}`), ultimo = i === s.b.length - 1;
      const pausa = b.r ? [passo('RECOVERY', b.r, 'min', null, 'Pausa')] : [];
      const n = Math.round(b.n);
      // A última pausa não conta: a seguir vem o descanso ou o relaxamento. Entre blocos diferentes, a pausa fica.
      if (n > 1) S.push({ type: 'WorkoutRepeatStep', stepOrder: 0, repeatType: 'REPEAT_UNTIL_STEPS_CMPLT', repeatValue: n, skipLastRestStep: ultimo && pausa.length > 0, steps: [faz, ...pausa] });
      else S.push(faz, ...(ultimo ? [] : pausa));
    });
    if (s.d2) S.push(passo('REST', s.d2, 'min', null, 'Descanso'));
    if (s.rl?.v) S.push(passo('COOLDOWN', s.rl.v, s.rl.u, null, 'Relaxamento'));
  } else S.push(passo('ACTIVE', p.km, 'km', p.a && p.b ? [Math.min(p.a, p.b), Math.max(p.a, p.b)] : null, p.t.slice(0, 500)));
  let ordem = 0;
  for (const x of S) {
    x.stepOrder = ++ordem;
    for (const y of x.steps ?? []) y.stepOrder = ++ordem;
  }
  const nome = (p.s || /\d\s*km/i.test(p.t) ? p.t : `${nr(p.km)} km. ${p.t}`).slice(0, 80);
  return { workoutName: nome, description: p.t.slice(0, 1000), sport: 'RUNNING', workoutProvider: 'Running C Bessa', workoutSourceId: 'Running C Bessa', isSessionTransitionEnabled: false,
    segments: [{ segmentOrder: 1, sport: 'RUNNING', steps: S }] };
}

class Recusa extends Error {
  constructor(aviso, mensagem) {
    super(mensagem);
    this.aviso = aviso;
  }
}
/** Um envio de cada vez por atleta: dois ao mesmo tempo deixariam treinos repetidos no calendário. */
async function vez(contaId) {
  for (let i = 0; i < 15; i++) {
    const agora = new Date();
    const r = await ok(T('garmin').update({ enviar_ate: new Date(+agora + 9e4).toISOString() }).eq('conta_id', contaId).lt('enviar_ate', agora.toISOString()).select('*'));
    if (r.length) return r[0];
    if (!(await ok(T('garmin').select('conta_id').eq('conta_id', contaId))).length) return null;
    await new Promise((f) => setTimeout(f, 2000));
  }
  return null;
}
async function acertar(l) {
  const c = l.conta_id, a = hoje(), b = somar(a, DIAS - 1);
  let acesso = await acessoDe(l);
  const chamar = async (url, method, corpo) => {
    const ir = () => fetch(url, { method, signal: AbortSignal.timeout(15000), headers: { Authorization: 'Bearer ' + acesso, Accept: 'application/json', ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo) });
    let r = await ir();
    if (r.status === 401) { acesso = await acessoDe(l, true); r = await ir(); }
    if (r.ok || (method === 'DELETE' && r.status === 404)) return r;
    const t = (await r.text().catch(() => '')).slice(0, 300);
    throw new Recusa([403, 412].includes(r.status) ? 'permissao' : r.status === 429 ? 'limite' : 'falhou', `Garmin: ${method} de um treino respondeu ${r.status}. ${t}`);
  };
  const [planos, feitos, enviados] = await Promise.all([
    ok(T('planos').select('dia,treino').eq('atleta_id', c).gte('dia', a).lte('dia', b)),
    ok(T('feitos').select('dia').eq('atleta_id', c).eq('dia', a)),
    ok(T('garmin_treinos').select('*').eq('conta_id', c).gte('dia', a)),
  ]);
  const antes = new Map(enviados.map((x) => [x.dia, x])), plano = new Map(planos.map((x) => [x.dia, x.treino]));
  const dias = new Set([...plano.keys(), ...antes.keys()]);
  // O treino de hoje, se já foi feito, fica como está.
  if (feitos.length) dias.delete(a);
  for (const dia of [...dias].sort()) {
    const t = treinoGarmin(plano.get(dia)), x = antes.get(dia);
    const impressao = t && createHash('sha256').update(JSON.stringify(t)).digest('hex').slice(0, 32);
    if (!t) {
      if (x) {
        await chamar(`${TREINO}/${x.treino_id}`, 'DELETE');
        await ok(T('garmin_treinos').delete().eq('conta_id', c).eq('dia', dia));
      }
      continue;
    }
    if (x?.impressao === impressao) continue;
    const id = String((await (await chamar(CRIAR, 'POST', t)).json()).workoutId ?? '');
    if (!/^\d{1,20}$/.test(id)) throw new Recusa('falhou', 'Garmin: não devolveu o número do treino.');
    try {
      await chamar(MARCAR, 'POST', { workoutId: Number(id), date: dia });
      await ok(T('garmin_treinos').upsert({ conta_id: c, dia, impressao, treino_id: id }));
    } catch (e) {
      // Sem dia marcado ou sem registo, o treino ficaria perdido ou repetido: sai. O anterior fica como estava.
      await chamar(`${TREINO}/${id}`, 'DELETE').catch(() => {});
      throw e;
    }
    // Só depois de o novo estar no dia é que o antigo sai.
    if (x) await chamar(`${TREINO}/${x.treino_id}`, 'DELETE').catch((e) => console.error(e.message));
  }
}
/** Acerta o calendário da Garmin com o plano dos próximos 7 dias. Devolve o aviso, ou null se correu bem. */
export async function enviarPlano(contaId) {
  if (!configurada()) return null;
  const l = await vez(contaId);
  if (!l) return null;
  let aviso = null;
  try {
    if (l.permissoes?.length && !l.permissoes.includes('WORKOUT_IMPORT')) aviso = 'permissao';
    else await acertar(l);
  } catch (e) {
    console.error('Plano para a Garmin:', e.message);
    aviso = e.aviso ?? 'falhou';
  }
  await ok(T('garmin').update({ enviar_ate: '2000-01-01T00:00:00Z', plano_aviso: aviso }).eq('conta_id', contaId));
  return aviso;
}
/** Todas as manhãs: entra mais um dia, e repete-se o que tenha falhado. */
export async function enviarTodos() {
  if (!configurada()) return;
  const r = await ok(T('garmin').select('conta_id').order('conta_id').limit(500));
  for (let i = 0; i < r.length; i += 5) await Promise.all(r.slice(i, i + 5).map((x) => enviarPlano(x.conta_id).catch((e) => console.error('Plano para a Garmin:', e.message))));
}
/** O que mostrar ao atleta. Null enquanto faltarem as tabelas do plano. */
export async function estadoPlano(contaId) {
  const [l, t] = await Promise.all([T('garmin').select('plano_aviso,permissoes').eq('conta_id', contaId), T('garmin_treinos').select('dia').eq('conta_id', contaId).gte('dia', hoje()).order('dia')]);
  if (l.error || t.error || !l.data[0]) return null;
  const p = l.data[0].permissoes;
  return { aviso: p?.length && !p.includes('WORKOUT_IMPORT') ? 'permissao' : l.data[0].plano_aviso === 'permissao' && p?.length ? 'falhou' : l.data[0].plano_aviso, dias: t.data.map((x) => x.dia) };
}
