import { Aviso } from './contas.js';
import { db, ok } from './db.js';
import { hoje } from './datas.js';
import { CONTACTO } from './paginas.js';

// Limites de um treinador. Sem valor em max_atletas ou valido_ate, não há limite.
export const TESTE = { dias: 15, atletas: 5 };
const T = (n) => db().from('painel_' + n);
export const terminou = (t) => !!t?.valido_ate && t.valido_ate < hoje();

/** Atletas na equipa e convites ainda por responder, por treinador. */
export async function ocupacao(ids) {
  const o = new Map(ids.map((id) => [id, { atletas: 0, convites: 0, emails: new Set() }]));
  if (!ids.length) return o;
  const [a, c] = await Promise.all([
    ok(T('contas').select('email,treinador_id').in('treinador_id', ids)),
    ok(T('convites').select('email,treinador_id').in('treinador_id', ids).eq('tipo', 'atleta').is('usado', null).gt('expira', new Date().toISOString())),
  ]);
  for (const x of a) { const y = o.get(x.treinador_id); y.atletas++; y.emails.add(x.email); }
  for (const x of c) { const y = o.get(x.treinador_id); if (!y.emails.has(x.email)) { y.convites++; y.emails.add(x.email); } }
  return o;
}
export function exigirPrazo(t) {
  if (terminou(t)) throw new Aviso(`O teu período terminou. Para continuares a marcar treinos e a convidar atletas, escreve para ${CONTACTO}.`, 403);
}
/** Antes de convidar: os convites por responder também contam, para não prometer lugares a mais. */
export async function exigirLugar(t, email) {
  exigirPrazo(t);
  if (t.max_atletas == null) return;
  const o = (await ocupacao([t.id])).get(t.id);
  if (!o.emails.has(email) && o.atletas + o.convites >= t.max_atletas) throw new Aviso(`Chegaste ao máximo de ${t.max_atletas} atletas, a contar com os convites por responder. Para teres mais, escreve para ${CONTACTO}.`, 403);
}
/** Ao aceitar um convite: o limite pode ter mudado entretanto. */
export async function exigirEntrada(treinadorId) {
  const t = (await ok(T('contas').select('*').eq('id', treinadorId)))[0];
  if (!t) throw new Aviso('Este convite já não serve. Pede um novo.');
  if (terminou(t) || (t.max_atletas != null && (await ocupacao([t.id])).get(t.id).atletas >= t.max_atletas))
    throw new Aviso('O teu treinador não pode receber mais atletas agora. Fala com ele.', 403);
}
