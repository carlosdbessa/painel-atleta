import { env } from './env.js';
import { blocos } from './datas.js';

// API pessoal da Garmin: só leitura e só os dados do dono da chave.
const base = () => process.env.GARMIN_BASE_URL || 'https://personal.connectapi.garmin.com';
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function pedido(caminho, auth, method = 'GET', ler = (r) => r.text()) {
  for (let t = 0; ; t++) {
    let r;
    try {
      r = await fetch(base() + caminho, {
        method, headers: { Authorization: auth }, cache: 'no-store', signal: AbortSignal.timeout(20000),
      });
    } catch {
      if (t < 2) { await dormir(1500); continue; }
      throw new Error('Sem ligação à Garmin.');
    }
    if (r.ok) return ler(r);
    if ([429, 502, 503, 504].includes(r.status) && t < 3) {
      const s = Number(r.headers.get('retry-after'));
      await dormir(Math.min(s > 0 ? s * 1000 : 2000 * 2 ** t, 15000));
      continue;
    }
    if (r.status === 401 || r.status === 403) throw new Error('A Garmin recusou a chave. Confirma se está certa e dentro da validade.');
    throw new Error(`A Garmin respondeu ${r.status} em ${caminho.split('?')[0]}.`);
  }
}

export async function ligar() {
  const token = (await pedido('/personalapitoken-service/personal-api/personal-api-key/token',
    'ApiKey ' + env('GARMIN_API_KEY'), 'POST')).trim().replace(/^"|"$/g, '');
  const get = async (c) => {
    await dormir(300);
    const t = await pedido(c, 'Bearer ' + token);
    return t.trim() ? JSON.parse(t) : null;
  };

  return {
    async ficheiro(id) {
      await dormir(300);
      const b = await pedido(`/download-service/files/activity/${id}`, 'Bearer ' + token, 'GET', (r) => r.arrayBuffer());
      if (!b.byteLength) throw new Error('A Garmin não devolveu o ficheiro deste treino.');
      return new Uint8Array(b);
    },
    async zonas() {
      const z = (await get('/biometric-service/heartRateZones/v2?generateDefaults=true')) ?? [];
      const x = z.find((y) => y.sport === 'RUNNING') ?? z.find((y) => y.sport === 'DEFAULT') ?? z[0];
      return x ? { max: x.maxHeartRateUsed ?? null, limiar: x.lactateThresholdHeartRateUsed ?? null, repouso: x.restingHeartRateUsed ?? null } : {};
    },
    async dias(ini, fim) {
      const m = new Map();
      const em = (d) => m.get(d) ?? m.set(d, { data: d, hrv: null, fc_repouso: null, sono: null }).get(d);
      for (const [a, b] of blocos(ini, fim, 90)) {
        const s = await get(`/usersummary-service/v2/dailysummaries?startDate=${a}&endDate=${b}`);
        for (const x of s?.data ?? []) if (x.heartRate?.restingValue) em(x.calendarDate).fc_repouso = x.heartRate.restingValue;
        const h = await get(`/hrv-service/hrv/daily/${a}/${b}`);
        for (const x of h?.hrvSummaries ?? []) if (x.lastNightAvg) em(x.calendarDate).hrv = x.lastNightAvg;
      }
      for (const [a, b] of blocos(ini, fim, 31)) {
        const s = await get(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${a}&endDate=${b}`);
        for (const x of s ?? []) if (x.sleepTimeSeconds) em(x.calendarDate).sono = x.sleepTimeSeconds / 3600;
      }
      return [...m.values()];
    },
    async atividades(ini, fim) {
      const o = [];
      for (let n = 0; ; n += 100) {
        const p = (await get(`/activitylist-service/activities/search/activities?start=${n}&limit=100&startDate=${ini}&endDate=${fim}`)) ?? [];
        o.push(...p);
        if (p.length < 100) break;
      }
      return o.filter((a) => a.activityId && a.startTimeLocal).map((a) => {
        const km = (a.distance ?? 0) / 1000, total = (a.duration ?? 0) / 60;
        let min = (a.movingDuration || a.duration || 0) / 60;
        const tipo = (a.activityType?.typeKey ?? '').toLowerCase(), corrida = tipo.includes('run');
        // Na passadeira o tempo em movimento pode vir curto e dar ritmos impossíveis.
        if (corrida && min < total && min < km * 2.75) min = total;
        return { id: a.activityId, data: a.startTimeLocal.slice(0, 10), inicio: a.startTimeLocal, nome: a.activityName ?? null,
          tipo, corrida, km, minutos: min, fc_media: a.averageHR ?? null };
      });
    },
  };
}
