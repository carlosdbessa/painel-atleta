import { ligar } from './garmin.js';
import { db, ok, lerEstado, gravarEstado } from './db.js';
import { lerTreino } from './treino.js';
import { hoje, somar } from './datas.js';

const agora = () => new Date().toISOString();

export async function sincronizar() {
  const { sync = {} } = await lerEstado(['sync']);
  if (sync.a_correr && Date.now() - Date.parse(sync.a_correr) < 3 * 60e3) return { ocupado: true };
  await gravarEstado('sync', { ...sync, a_correr: agora() });
  try {
    const fim = hoje();
    // Na primeira vez, um ano. Depois, repete os últimos 7 dias, porque a Garmin ainda os corrige.
    const ini = sync.ate ? somar(sync.ate, -7) : somar(fim, -364);
    const g = await ligar();
    const zonas = await g.zonas();
    const dias = await g.dias(ini, fim);
    const ativ = await g.atividades(ini, fim);
    if (dias.length) await ok(db().from('painel_dias').upsert(dias.map((x) => ({ ...x, atualizado: agora() }))));
    if (ativ.length) await ok(db().from('painel_atividades').upsert(ativ.map((x) => ({ ...x, atualizado: agora() }))));
    // Treinos apagados na Garmin também saem daqui.
    const ids = new Set(ativ.map((x) => x.id));
    const velhas = (await ok(db().from('painel_atividades').select('id').gte('data', ini).lte('data', fim)))
      .map((x) => x.id).filter((id) => !ids.has(id));
    if (velhas.length) await ok(db().from('painel_atividades').delete().in('id', velhas));
    await gravarEstado('sync', { ate: fim, em: agora(), zonas });
    // Lê os ficheiros das corridas da última semana: deixa o mapa pronto e regista o sensor da FC.
    // Se um falhar, volta a tentar na próxima atualização.
    const { sensores = {} } = await lerEstado(['sensores']);
    const recentes = ativ.filter((x) => x.corrida && x.data >= somar(fim, -7) && !(x.id in sensores))
      .sort((a, b) => (a.inicio < b.inicio ? 1 : -1)).slice(0, 10);
    for (const x of recentes) {
      try {
        sensores[x.id] = (await lerTreino(x.id, g))?.sensor ?? null;
      } catch (e) {
        console.error('Treino', x.id, e);
      }
    }
    if (recentes.length) await gravarEstado('sensores', sensores);
    return { ok: true, dias: dias.length, atividades: ativ.length };
  } catch (e) {
    await gravarEstado('sync', { ...sync, a_correr: null, erro: e.message, erro_em: agora() });
    throw e;
  }
}
