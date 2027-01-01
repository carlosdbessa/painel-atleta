import { db, ok } from './db.js';
import { hoje, somar } from './datas.js';
import { Aviso, texto } from './contas.js';
import { CONTACTO } from './paginas.js';
import { cruzar } from './series.js';
import { estadoDe } from './garminContas.js';
import { estadoPlano } from './garminPlano.js';

const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
export const diaValido = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && somar(d, 0) === d;
const parte = (x) => (x && num(x.v, 0, 300) && ['min', 'km'].includes(x.u) ? { v: x.v, u: x.u } : null);

/** Aceita só os campos conhecidos de um treino, dentro de limites. */
export function limparTreino(p) {
  if (!p || !['facil', 'qualidade', 'ritmo', 'longo', 'descanso'].includes(p.tipo) || !num(p.km, 0, 200)) throw new Aviso('Treino inválido.');
  const o = { tipo: p.tipo, km: p.km, t: texto(p.t, 300, 'Treino') || 'Treino' };
  if (num(p.a, 120, 900) && num(p.b, 120, 900)) Object.assign(o, { a: p.a, b: p.b });
  if (p.s) {
    const b = p.s.b;
    if (!Array.isArray(b) || !b.length || b.length > 12) throw new Aviso('Séries inválidas.');
    o.s = { aq: parte(p.s.aq), d1: num(p.s.d1, 0, 60) ? p.s.d1 : 0, d2: num(p.s.d2, 0, 60) ? p.s.d2 : 0, rl: parte(p.s.rl),
      b: b.map((x) => {
        if (!num(x?.n, 1, 100) || !num(x.q, 0.1, 50000) || !['m', 'km', 'min', 's'].includes(x.u)) throw new Aviso('Séries inválidas.');
        return { n: x.n, q: x.q, u: x.u, p: num(x.p, 120, 900) ? x.p : null, r: num(x.r, 0, 60) ? x.r : 0 };
      }) };
  }
  return o;
}
export function limparRitmos(r) {
  if (!r || !['f0', 'f1', 'li'].every((k) => num(r[k], 120, 900)) || r.f0 > r.f1) throw new Aviso('Ritmos inválidos.');
  return { f0: r.f0, f1: r.f1, li: r.li };
}
export function limparFeito(x) {
  if (!num(x?.km, 0.1, 300) || !num(x.segundos, 60, 172800)) throw new Aviso('Confirma a distância e o tempo.');
  const r = x.segundos / x.km;
  if (r < 120 || r > 1800) throw new Aviso('O ritmo não parece certo. Confirma a distância e o tempo.');
  return { km: Math.round(x.km * 1000) / 1000, segundos: Math.round(x.segundos), fc: num(x.fc, 40, 240) ? Math.round(x.fc) : null,
    esforco: num(x.esforco, 1, 10) ? Math.round(x.esforco) : null, nota: texto(x.nota, 500, 'Nota') || null };
}
const trocos = (l) => (Array.isArray(l) ? l : []).slice(0, 200).filter((x) => num(x?.m, 0, 1e5) && num(x.s, 0.1, 86400))
  .map((x) => ({ m: Math.round(x.m), s: Math.round(x.s * 10) / 10, fc: num(x.fc, 40, 240) ? Math.round(x.fc) : null }));
const SENSORES = ['banda', 'pulso', 'banda e pulso'];
export function limparDetalhe(d) {
  if (!d || typeof d !== 'object') return null;
  const o = { voltas: trocos(d.voltas), km: trocos(d.km) };
  if (SENSORES.includes(d.sensor)) o.sensor = d.sensor;
  return o.voltas.length || o.km.length ? o : null;
}
async function ler(tabela, ids, a, b) {
  const o = [];
  for (let i = 0; ids.length; i += 1000) {
    const p = await ok(db().from(tabela).select('*').in('atleta_id', ids).gte('dia', a).lte('dia', b).order('atleta_id').order('dia').range(i, i + 999));
    o.push(...p);
    if (p.length < 1000) break;
  }
  return o;
}
const publico = (c) => ({ id: c.id, n: c.nome, ob: c.objetivo ?? '', prova: c.prova ?? '', provaData: c.prova_data, ritmos: c.ritmos, plano: {}, feitos: {} });
async function juntar(contas) {
  const h = hoje(), m = new Map(contas.map((c) => [c.id, publico(c)])), ids = [...m.keys()];
  const [pl, fe] = await Promise.all([ler('painel_planos', ids, somar(h, -63), somar(h, 370)), ler('painel_feitos', ids, somar(h, -63), h)]);
  for (const x of pl) m.get(x.atleta_id).plano[x.dia] = x.treino;
  for (const x of fe) {
    const a = m.get(x.atleta_id);
    a.feitos[x.dia] = { km: x.km, s: x.segundos / x.km, seg: x.segundos, fc: x.fc, esf: x.esforco, nota: x.nota,
      reps: cruzar(a.plano[x.dia]?.s, x.detalhe?.voltas), kms: x.detalhe?.km?.length ? x.detalhe.km : null, fonte: x.detalhe?.fonte ?? null, sensor: x.fc ? x.detalhe?.sensor ?? null : null };
  }
  return [...m.values()];
}
export async function dadosTreinador(c) {
  const contas = await ok(db().from('painel_contas').select('*').eq('treinador_id', c.id).order('nome'));
  const convites = await ok(db().from('painel_convites').select('id,nome,email,expira').eq('treinador_id', c.id).eq('tipo', 'atleta').is('usado', null).gt('expira', new Date().toISOString()));
  return { hoje: hoje(), nome: c.nome, email: c.email, atletas: await juntar(contas), convites, max: c.max_atletas ?? null, ate: c.valido_ate ?? null, contacto: CONTACTO };
}
export async function dadosAtleta(c) {
  const g = c.tipo === 'atleta' ? await estadoDe(c.id) : null;
  if (g?.ligado) g.plano = await estadoPlano(c.id);
  const t = c.treinador_id ? (await ok(db().from('painel_contas').select('nome').eq('id', c.treinador_id)))[0] : null;
  return { hoje: hoje(), nome: c.nome, email: c.email, treinador: t?.nome ?? null, garmin: g, eu: (await juntar([c]))[0] };
}
