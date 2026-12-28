import { db, ok, lerEstado, gravarEstado } from './db.js';
import { ligar } from './garmin.js';
import { analisar } from './fit.js';

const chave = (id) => 'treino:2:' + id;

/** Ritmos e percurso de uma corrida. A primeira vez vem da Garmin, depois fica guardado. */
export async function lerTreino(id, garmin) {
  const c = chave(id), guardado = (await lerEstado([c]))[c];
  if (guardado) return guardado;
  const t = await ok(db().from('painel_atividades').select('id,corrida').eq('id', id));
  if (!t[0]?.corrida) return null;
  const v = analisar(await (garmin ?? (await ligar())).ficheiro(id));
  await gravarEstado(c, v);
  return v;
}
