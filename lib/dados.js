import { lerTudo, lerEstado } from './db.js';
import { hoje, somar } from './datas.js';

const trimp = (min, fc, rep, max) => {
  const r = Math.min(1, Math.max(0, (fc - rep) / (max - rep)));
  return min * r * 0.64 * Math.exp(1.92 * r);
};

/** Junta dias e treinos. A carga é o TRIMP de Banister: 1 hora no limiar = 100 pontos. */
export function montar(dias, ativ, fc, fim, sensores = {}) {
  const m = new Map(dias.map((x) => [x.data, { d: x.data, km: 0, min: 0, carga: 0, hrv: x.hrv, fc: x.fc_repouso, sono: x.sono }]));
  const vazio = (d) => ({ d, km: 0, min: 0, carga: 0, hrv: null, fc: null, sono: null });
  let semFC = 0;
  for (const a of ativ) {
    if (!m.has(a.data)) m.set(a.data, vazio(a.data));
    const x = m.get(a.data);
    if (a.corrida) {
      x.km += a.km; x.min += a.minutos;
      if (a.fc_media) { x.batidas = (x.batidas ?? 0) + a.fc_media * a.minutos; x.minFC = (x.minFC ?? 0) + a.minutos; }
      const s = sensores[a.id];
      if (s) x.sensor = x.sensor && x.sensor !== s ? 'banda e pulso' : s;
    }
    if (a.fc_media && fc.max) x.carga += 100 * trimp(a.minutos, a.fc_media, fc.repouso, fc.max) / trimp(60, fc.limiar, fc.repouso, fc.max);
    else { x.carga += a.minutos; semFC++; }
  }
  for (const x of m.values()) {
    if (x.minFC) x.bpm = Math.round(x.batidas / x.minFC);
    delete x.batidas; delete x.minFC;
  }
  const o = [];
  const ini = [...m.keys()].sort()[0];
  if (ini) for (let d = ini; d <= fim; d = somar(d, 1)) o.push(m.get(d) ?? vazio(d));
  return { dias: o, semFC };
}

export async function carregar() {
  const fim = hoje(), desde = somar(fim, -400);
  const [dias, ativ, e] = await Promise.all([
    lerTudo('painel_dias', 'data', desde), lerTudo('painel_atividades', 'id', desde), lerEstado(['pesos', 'fc', 'sync', 'plano', 'peso', 'sensores', 'dia:' + fim]),
  ]);
  const z = e.sync?.zonas ?? {}, r = dias.filter((x) => x.sono && x.fc_repouso).map((x) => x.fc_repouso).sort((a, b) => a - b);
  const repouso = r[r.length >> 1] ?? z.repouso ?? 50, max = e.fc?.max ?? z.max ?? null;
  const limiar = e.fc?.limiar ?? z.limiar ?? (max ? Math.round(repouso + 0.88 * (max - repouso)) : null);
  const fc = max && limiar > repouso && limiar < max ? { max, limiar, repouso } : { max: null, limiar: null, repouso };
  const treinos = ativ.filter((x) => x.corrida && x.km > 0).sort((a, b) => (a.inicio < b.inicio ? 1 : -1)).slice(0, 30)
    .map((x) => ({ id: x.id, d: x.data, nome: x.nome, km: x.km, min: x.minutos, fc: x.fc_media, sensor: e.sensores?.[x.id] ?? null }));
  return { hoje: fim, treinos, ...montar(dias, ativ, fc, fim, e.sensores), fc, pesos: e.pesos ?? null, trocas: e.plano ?? {}, peso: e.peso ?? {}, feitos: e['dia:' + fim] ?? {},
    sync: { em: e.sync?.em ?? null, erro: e.sync?.erro ?? null } };
}
