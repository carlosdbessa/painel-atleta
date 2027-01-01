import { Decoder, Stream } from '@garmin/fitsdk';
import { unzipSync } from 'fflate';

const GRAUS = 180 / 2 ** 31;

/** Lê o ZIP da Garmin e devolve os ritmos por quilómetro e o percurso. */
export function analisar(zip) {
  const ficheiros = unzipSync(zip, { filter: (f) => f.name.toLowerCase().endsWith('.fit') });
  const fit = Object.values(ficheiros)[0];
  if (!fit) throw new Error('Este treino não tem ficheiro do relógio.');
  const leitor = new Decoder(Stream.fromByteArray(fit));
  if (!leitor.isFIT()) throw new Error('O ficheiro deste treino não é válido.');
  const { messages } = leitor.read({ applyScaleAndOffset: true, expandComponents: true, convertTypesToStrings: true, convertDateTimesToDates: true });
  return { ...resumir(messages.recordMesgs ?? [], messages.eventMesgs ?? []), sensor: sensorFC(messages) };
}

/** De onde veio a FC: 'banda' se houve um sensor externo ligado, 'pulso' se foi só o do relógio. */
export function sensorFC({ deviceInfoMesgs = [], recordMesgs = [] }) {
  if (!recordMesgs.some((r) => r.heartRate)) return null;
  const externo = deviceInfoMesgs.some((d) => d.antplusDeviceType === 'heartRate' || d.bleDeviceType === 'heartRate'
    || (d.sourceType !== 'local' && d.deviceType === 120));
  if (externo) return 'banda';
  return deviceInfoMesgs.some((d) => d.localDeviceType === 'whr') ? 'pulso' : null;
}

/** Intervalos em que o relógio esteve parado. */
function pausas(eventos) {
  const o = [];
  let ini = null;
  for (const e of eventos) {
    if (e.event !== 'timer') continue;
    const t = e.timestamp.getTime() / 1000;
    if (String(e.eventType).startsWith('stop')) ini ??= t;
    else if (e.eventType === 'start' && ini !== null) { o.push([ini, t]); ini = null; }
  }
  return o;
}

export function resumir(registos, eventos) {
  const par = pausas(eventos);
  const emMovimento = (a, b) => b - a - par.reduce((s, [i, f]) => s + Math.max(0, Math.min(b, f) - Math.max(a, i)), 0);
  const km = [], rota = [];
  let ant = null, seg = 0, somaFC = 0, tFC = 0, prox = 1000;
  const fechar = (metros) => {
    km.push({ m: Math.round(metros), s: Math.round(seg * 10) / 10, fc: tFC ? Math.round(somaFC / tFC) : null });
    seg = somaFC = tFC = 0;
  };
  for (const r of registos) {
    if (!r.timestamp) continue;
    if (r.positionLat != null && r.positionLong != null)
      rota.push([r.positionLat * GRAUS, r.positionLong * GRAUS, r.distance ?? ant?.d ?? 0]);
    if (r.distance == null) continue;
    const x = { t: r.timestamp.getTime() / 1000, d: r.distance };
    if (ant && x.t > ant.t) {
      const dt = Math.max(0, emMovimento(ant.t, x.t)), dd = x.d - ant.d;
      let feito = 0;
      const juntar = (q) => { seg += q; if (r.heartRate) { somaFC += r.heartRate * q; tFC += q; } };
      while (dd > 0 && x.d >= prox) {
        const ate = dt * (prox - ant.d) / dd;
        juntar(ate - feito);
        feito = ate;
        fechar(1000);
        prox += 1000;
      }
      juntar(dt - feito);
    }
    if (!ant || x.d >= ant.d) ant = x;
  }
  const resto = ant ? ant.d - (prox - 1000) : 0;
  if (resto >= 100) fechar(resto);

  // Até 600 pontos chegam para desenhar o percurso.
  const passo = Math.max(1, Math.ceil(rota.length / 600));
  const pontos = rota.filter((_, i) => i % passo === 0 || i === rota.length - 1)
    .map(([a, b, d]) => [+a.toFixed(5), +b.toFixed(5), Math.round(d)]);
  return { km, rota: pontos.length > 1 ? pontos : [] };
}

const semZip = (b) => b[0] === 0x50 && b[1] === 0x4b ? Object.values(unzipSync(b, { filter: (f) => f.name.toLowerCase().endsWith('.fit') && f.originalSize < 3e7 }))[0] : b;

/** Resumo de um ficheiro FIT, ou do ZIP que o Garmin Connect exporta, para o atleta não escrever à mão. */
export function resumoDoFicheiro(bytes) {
  const fit = semZip(bytes);
  const leitor = fit && new Decoder(Stream.fromByteArray(fit));
  if (!leitor?.isFIT()) throw new Error('Escolhe um ficheiro .fit ou o .zip exportado do Garmin Connect.');
  const { messages } = leitor.read({ applyScaleAndOffset: true, convertTypesToStrings: true, convertDateTimesToDates: true });
  const s = messages.sessionMesgs?.[0];
  if (!s?.totalDistance || !s.totalTimerTime || !s.startTime) throw new Error('Este ficheiro não tem distância e tempo.');
  if (s.sport !== 'running') throw new Error('Este ficheiro não é de uma corrida.');
  const voltas = (messages.lapMesgs ?? []).filter((v) => v.totalTimerTime)
    .map((v) => ({ m: Math.round(v.totalDistance ?? 0), s: Math.round(v.totalTimerTime * 10) / 10, fc: v.avgHeartRate ?? null })).slice(0, 200);
  const { km } = resumir(messages.recordMesgs ?? [], messages.eventMesgs ?? []);
  return { detalhe: { voltas, km: km.slice(0, 200), sensor: sensorFC(messages) }, dia: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(s.startTime),
    inicio: Math.round(s.startTime.getTime() / 1000), km: Math.round(s.totalDistance) / 1000, segundos: Math.round(s.totalTimerTime), fc: s.avgHeartRate ?? null };
}
