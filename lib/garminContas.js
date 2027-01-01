import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { db, gravarEstado, ok } from './db.js';
import { env } from './env.js';
import { resumir, resumoDoFicheiro } from './fit.js';

// Ligação dos atletas à Garmin (programa Connect Developer). Não tem nada a ver com a chave pessoal do painel do dono.
const AUTORIZAR = process.env.GARMIN_AUTORIZAR_URL ?? 'https://connect.garmin.com/oauth2Confirm';
const TOKENS = process.env.GARMIN_TOKEN_URL ?? 'https://diauth.garmin.com/di-oauth2-service/oauth/token';
const API = process.env.GARMIN_API_URL ?? 'https://apis.garmin.com/partner-gateway/rest';
/** Tem de ser igual ao "OAuth redirect URL" do portal da Garmin. */
export const VOLTAR = process.env.GARMIN_VOLTAR_URL ?? 'https://running.carlosbessa.pt/api/garmin/voltar';
const T = (n) => db().from('painel_' + n);

export const configurada = () => !!(process.env.GARMIN_CLIENT_ID?.trim() && process.env.GARMIN_CLIENT_SECRET?.trim());

// Cifra: os tokens e o estado do pedido nunca ficam legíveis na base de dados nem no endereço.
const chaveDe = (uso) => createHash('sha256').update(`${env('CRON_SECRET')}|garmin|${uso}`).digest();
export function cifrar(obj, uso) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', chaveDe(uso), iv);
  const t = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), t]).toString('base64url');
}
export function decifrar(texto, uso) {
  try {
    const b = Buffer.from(String(texto ?? ''), 'base64url'), d = createDecipheriv('aes-256-gcm', chaveDe(uso), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch {
    return null;
  }
}

/** Parte secreta do endereço para onde a Garmin envia os treinos. */
export const chaveReceber = () => createHmac('sha256', env('CRON_SECRET')).update('garmin|receber').digest('hex').slice(0, 40);
export const moradaReceber = () => `${new URL(VOLTAR).origin}/api/garmin/receber/${chaveReceber()}`;
/** Devolve 'ok', 'cliente' (endereço certo, mas sem o Client ID desta app) ou 'nao'. */
export function veioDaGarmin(chave, cliente) {
  const igual = (a, b) => timingSafeEqual(createHash('sha256').update(String(a ?? '')).digest(), createHash('sha256').update(b).digest());
  return !igual(chave, chaveReceber()) ? 'nao' : igual(String(cliente ?? '').trim(), env('GARMIN_CLIENT_ID')) ? 'ok' : 'cliente';
}

// Autorização (OAuth 2.0 com PKCE)
export function pedidoDeLigacao(conta, origem) {
  const segredo = randomBytes(48).toString('base64url');
  const u = new URL(AUTORIZAR);
  u.search = new URLSearchParams({
    response_type: 'code', client_id: env('GARMIN_CLIENT_ID'), code_challenge: createHash('sha256').update(segredo).digest('base64url'),
    code_challenge_method: 'S256', redirect_uri: VOLTAR, state: cifrar({ conta, origem, segredo, ate: Date.now() + 15 * 6e4 }, 'pedido'),
  });
  return u.href;
}
export function lerPedido(state) {
  const p = decifrar(state, 'pedido');
  return p && p.ate > Date.now() ? p : null;
}
async function pedirTokens(campos) {
  const id = env('GARMIN_CLIENT_ID'), segredo = env('GARMIN_CLIENT_SECRET');
  const pedir = (headers, extra) => fetch(TOKENS, { method: 'POST', signal: AbortSignal.timeout(15000), body: new URLSearchParams({ ...extra, ...campos }),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers } });
  // A documentação mostra as chaves no corpo e também no cabeçalho: se a primeira forma não for aceite, tenta a outra.
  let r = await pedir({}, { client_id: id, client_secret: segredo });
  if (r.status === 401) r = await pedir({ Authorization: 'Basic ' + Buffer.from(`${id}:${segredo}`).toString('base64') }, {});
  if (!r.ok) throw Object.assign(new Error(`Garmin: o pedido de autorização respondeu ${r.status}.`), { estado: r.status });
  const j = await r.json();
  if (!j.access_token || !j.refresh_token) throw new Error('Garmin: resposta sem autorização.');
  return { tokens: cifrar({ a: j.access_token, r: j.refresh_token }, 'tokens'), expira: new Date(Date.now() + (Number(j.expires_in) - 600) * 1000).toISOString(), acesso: j.access_token };
}
async function api(caminho, acesso, method = 'GET') {
  return fetch(API + caminho, { method, signal: AbortSignal.timeout(15000), headers: { Authorization: 'Bearer ' + acesso } });
}
const listaDe = (p) => (Array.isArray(p) ? p : Array.isArray(p?.permissions) ? p.permissions : []).map(String).slice(0, 20);

/** Troca o código pela autorização e guarda a ligação. Devolve 'ok', 'outra' ou 'semtreinos'. */
export async function ligar(contaId, codigo, segredo) {
  const t = await pedirTokens({ grant_type: 'authorization_code', code: codigo, code_verifier: segredo, redirect_uri: VOLTAR });
  const r = await api('/user/id', t.acesso);
  const garmin_id = r.ok ? String((await r.json()).userId ?? '') : '';
  if (!garmin_id) throw new Error(`Garmin: não devolveu o utilizador (${r.status}).`);
  const outra = await ok(T('garmin').select('conta_id').eq('garmin_id', garmin_id).neq('conta_id', contaId));
  if (outra.length) return 'outra';
  const p = await api('/user/permissions', t.acesso).catch(() => null);
  const permissoes = p?.ok ? listaDe(await p.json().catch(() => null)) : [];
  // Outra conta Garmin: a ligação anterior e o registo do que lá foi marcado já não servem.
  await ok(T('garmin').delete().eq('conta_id', contaId).neq('garmin_id', garmin_id));
  await ok(T('garmin').upsert({ conta_id: contaId, garmin_id, tokens: t.tokens, expira: t.expira, permissoes, ligado: new Date().toISOString() }));
  return permissoes.length && !permissoes.includes('ACTIVITY_EXPORT') ? 'semtreinos' : 'ok';
}
async function renovar(l) {
  const t = await pedirTokens({ grant_type: 'refresh_token', refresh_token: decifrar(l.tokens, 'tokens')?.r ?? '' });
  await ok(T('garmin').update({ tokens: t.tokens, expira: t.expira }).eq('conta_id', l.conta_id));
  Object.assign(l, { tokens: t.tokens, expira: t.expira });
  return t.acesso;
}
/** Autorização pronta a usar. Com `nova`, pede outra mesmo que a guardada pareça válida. */
export async function acessoDe(l, nova) {
  return (!nova && Date.parse(l.expira) > Date.now() && decifrar(l.tokens, 'tokens')?.a) || renovar(l);
}
/** A autorização de renovar dura cerca de 90 dias: renova uma vez por mês, para se poder desligar sempre. */
export async function renovarTodas() {
  if (!configurada()) return;
  const r = await ok(T('garmin').select('*').lt('expira', new Date(Date.now() - 30 * 864e5).toISOString()).limit(50));
  for (const l of r) await renovar(l).catch((e) => console.error('Renovar Garmin:', e.message));
}
/** Retira a autorização na Garmin e esquece a ligação. Os treinos já recebidos ficam. */
export async function desligar(contaId) {
  const l = (await ok(T('garmin').select('*').eq('conta_id', contaId)))[0];
  if (!l) return;
  let acesso = Date.parse(l.expira) > Date.now() ? decifrar(l.tokens, 'tokens')?.a : null;
  try {
    acesso ??= await renovar(l);
  } catch (e) {
    // 400, 401 ou 403: a Garmin já não reconhece esta autorização, por isso não há nada para retirar lá.
    if (![400, 401, 403].includes(e.estado)) throw e;
  }
  if (acesso) {
    const r = await api('/user/registration', acesso, 'DELETE');
    if (!r.ok && ![401, 403].includes(r.status)) throw new Error(`Garmin: desligar respondeu ${r.status}.`);
  }
  await ok(T('garmin_corridas').delete().eq('conta_id', contaId));
  await ok(T('garmin').delete().eq('conta_id', contaId));
}

// Treinos recebidos
const n = (v) => { const x = v == null || v === '' ? NaN : Number(v); return Number.isFinite(x) ? x : null; };
/** Voltas e quilómetros a partir das amostras. O percurso não é lido. */
export function detalheDasAmostras(amostras, voltas) {
  const A = (Array.isArray(amostras) ? amostras : []).map((x) => ({ t: n(x?.startTimeInSeconds), d: n(x?.totalDistanceInMeters), r: n(x?.timerDurationInSeconds), fc: n(x?.heartRate) }))
    .filter((x) => x.t !== null && x.d !== null).sort((a, b) => a.t - b.t);
  if (A.length < 2) return null;
  // Sem tempo de cronómetro em todas as amostras, usa-se a hora.
  const crono = A.every((x) => x.r !== null);
  for (const x of A) x.s = crono ? x.r : x.t - A[0].t;
  const { km } = resumir(A.map((x) => ({ timestamp: new Date(x.s * 1000), distance: x.d, heartRate: x.fc })), []);
  const em = (t) => {
    if (t <= A[0].t) return { s: crono ? 0 : A[0].s, d: 0 };
    const i = A.findIndex((x) => x.t >= t);
    if (i < 0) return A.at(-1);
    const a = A[i - 1], b = A[i], q = (t - a.t) / Math.max(1, b.t - a.t);
    return { s: a.s + (b.s - a.s) * q, d: a.d + (b.d - a.d) * q };
  };
  const ini = [...new Set((Array.isArray(voltas) ? voltas : []).map((v) => n(v?.startTimeInSeconds)).filter((v) => v !== null))].sort((a, b) => a - b);
  const V = ini.map((t, i) => {
    const fim = ini[i + 1] ?? A.at(-1).t, a = em(t), b = i + 1 < ini.length ? em(fim) : A.at(-1);
    let soma = 0, peso = 0;
    for (let j = 1; j < A.length; j++) if (A[j].t > t && A[j].t <= fim && A[j].fc) { const p = Math.max(0, A[j].s - A[j - 1].s); soma += A[j].fc * p; peso += p; }
    return { m: Math.round(b.d - a.d), s: Math.round((b.s - a.s) * 10) / 10, fc: peso ? Math.round(soma / peso) : null };
  }).filter((v) => v.s > 0 && v.m >= 0);
  return { voltas: V.slice(0, 200), km: km.slice(0, 200) };
}
/** Converte um aviso da Garmin (resumo ou detalhe) numa corrida. Devolve null se não for uma corrida com distância. */
export function corridaDe(x) {
  const s = x?.summary ?? x, tipo = String(s?.activityType ?? x?.activityType ?? '');
  const inicio = n(s?.startTimeInSeconds), metros = n(s?.distanceInMeters), segundos = n(s?.durationInSeconds);
  const id = String(x?.activityId ?? s?.activityId ?? '') || String(x?.summaryId ?? s?.summaryId ?? '').replace(/-(detail|file)$/, '');
  if (!/RUN/i.test(tipo) || s.isParent || !id || id.length > 80 || !inicio || !metros || !segundos) return null;
  const ritmo = segundos / (metros / 1000);
  if (metros < 100 || metros > 3e5 || segundos < 60 || segundos > 172800 || ritmo < 120 || ritmo > 1800) return null;
  const fc = n(s.averageHeartRateInBeatsPerMinute), ap = String(s.deviceName ?? '').replace(/[^\p{L}\p{N} .+-]/gu, '').trim().slice(0, 60);
  return { atividade: id, inicio, dia: new Date((inicio + (n(s.startTimeOffsetInSeconds) ?? 0)) * 1000).toISOString().slice(0, 10),
    km: Math.round(metros) / 1000, segundos: Math.round(segundos), fc: fc >= 40 && fc <= 240 ? Math.round(fc) : null, aparelho: ap || null,
    detalhe: x.samples ? detalheDasAmostras(x.samples, x.laps) : null };
}
/** Junta as corridas de um dia: aquecimento, séries e relaxamento gravados à parte contam como um só treino. */
export function juntarDia(corridas) {
  const C = [...corridas].sort((a, b) => a.inicio - b.inicio), soma = (k) => C.reduce((a, x) => a + x[k], 0);
  const F = C.filter((x) => x.fc), tF = F.reduce((a, x) => a + x.segundos, 0), D = C.filter((x) => x.detalhe);
  const S = [...new Set(C.filter((x) => x.fc).map((x) => x.detalhe?.sensor).filter(Boolean))];
  const ap = [...new Set(C.map((x) => x.aparelho).filter(Boolean))];
  return { km: Math.round(soma('km') * 1000) / 1000, segundos: soma('segundos'), fc: tF ? Math.round(F.reduce((a, x) => a + x.fc * x.segundos, 0) / tF) : null,
    detalhe: { fonte: ap.length === 1 ? 'Garmin ' + ap[0].replace(/^garmin\s+/i, '') : 'Garmin', voltas: D.flatMap((x) => x.detalhe.voltas).slice(0, 200), km: D.flatMap((x) => x.detalhe.km).slice(0, 200), sensor: S.length > 1 ? 'banda e pulso' : S[0] ?? null } };
}
async function guardarCorrida(conta_id, c) {
  const doDia = await ok(T('garmin_corridas').select('*').eq('conta_id', conta_id).eq('dia', c.dia));
  const antes = doDia.find((x) => x.atividade === c.atividade);
  // A Garmin repete avisos. Sem novidade, não se mexe no que o atleta possa ter corrigido ou apagado.
  if (antes && ['km', 'segundos', 'fc'].every((k) => antes[k] === c[k]) && (!c.detalhe || JSON.stringify(antes.detalhe?.voltas) === JSON.stringify(c.detalhe.voltas))
    && (!c.detalhe?.sensor || c.detalhe.sensor === antes.detalhe?.sensor)) return;
  const { inicio, aparelho, detalhe, ...resto } = c;
  const nova = { conta_id, ...resto, inicio, aparelho: aparelho ?? antes?.aparelho ?? null, detalhe: detalhe ?? antes?.detalhe ?? null };
  // A origem da FC vem do ficheiro; os outros avisos não a trazem nem a apagam.
  const sensor = detalhe?.sensor ?? antes?.detalhe?.sensor;
  if (sensor && nova.detalhe) nova.detalhe = { ...nova.detalhe, sensor };
  const dia = juntarDia([...doDia.filter((x) => x.atividade !== c.atividade), nova]);
  if (!dia.detalhe.voltas.length && !dia.detalhe.km.length) {
    // Só chegou o resumo: se o atleta já tinha juntado o ficheiro, os tempos por volta e por km ficam.
    const f = (await ok(T('feitos').select('detalhe').eq('atleta_id', conta_id).eq('dia', c.dia)))[0]?.detalhe;
    if (f) dia.detalhe = { ...dia.detalhe, voltas: f.voltas ?? [], km: f.km ?? [], sensor: dia.detalhe.sensor ?? f.sensor ?? null };
  }
  // Primeiro o treino do dia: se falhar, a Garmin volta a enviar e repete-se tudo. O esforço e a nota do atleta ficam.
  await ok(T('feitos').upsert({ atleta_id: conta_id, dia: c.dia, ...dia }));
  await ok(T('garmin_corridas').upsert(nova));
}
const FICHEIROS = process.env.GARMIN_FICHEIROS_URL ?? 'https://apis.garmin.com/';
/** Lê o ficheiro original da atividade para saber se a FC veio da banda ou do pulso. O ficheiro não fica guardado. */
async function lerFicheiro(l, x) {
  const url = String(x?.callbackURL ?? ''), atividade = String(x?.activityId ?? '') || String(x?.summaryId ?? '').replace(/-file$/, '');
  if (!url.startsWith(FICHEIROS) || !/^[\w-]{1,80}$/.test(atividade) || x.manual === true || (x.fileType && x.fileType !== 'FIT') || (x.activityType && !/RUN/i.test(x.activityType))) return false;
  const antes = (await ok(T('garmin_corridas').select('*').eq('conta_id', l.conta_id).eq('atividade', atividade)))[0];
  if (antes?.detalhe?.sensor) return false;
  const pedir = async (nova) => fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000), headers: { Authorization: 'Bearer ' + (await acessoDe(l, nova)) } });
  let r = await pedir(false);
  if (r.status === 401) r = await pedir(true);
  // Um endereço já usado ou fora de prazo não volta a servir. Os outros erros são para a Garmin repetir.
  if (r.status >= 400 && r.status < 500 && r.status !== 429) { console.error('Ficheiro da Garmin:', r.status); return false; }
  if (!r.ok) throw new Error(`Garmin: o ficheiro respondeu ${r.status}.`);
  const b = new Uint8Array(await r.arrayBuffer());
  let f;
  try {
    if (b.length > 2e7) throw new Error('ficheiro demasiado grande.');
    f = resumoDoFicheiro(b);
  } catch (e) {
    console.error('Ficheiro da Garmin:', e.message);
    return false;
  }
  if (antes) {
    if (!f.detalhe.sensor) return false;
    const { conta_id, ...c } = antes;
    await guardarCorrida(conta_id, { ...c, detalhe: { voltas: [], km: [], ...c.detalhe, sensor: f.detalhe.sensor } });
  } else {
    // O ficheiro chegou antes do resumo: serve ele para criar a corrida.
    const c = corridaDe({ activityId: atividade, activityType: 'RUNNING', deviceName: x.deviceName, startTimeInSeconds: x.startTimeInSeconds ?? f.inicio, startTimeOffsetInSeconds: x.startTimeOffsetInSeconds ?? 0,
      distanceInMeters: f.km * 1000, durationInSeconds: f.segundos, averageHeartRateInBeatsPerMinute: f.fc });
    if (!c) return false;
    if (x.startTimeOffsetInSeconds == null) c.dia = f.dia;
    await guardarCorrida(l.conta_id, { ...c, detalhe: f.detalhe });
  }
  return true;
}
/** Guarda só contagens do último aviso, para se saber se a Garmin está a enviar. Nunca impede a receção. */
export const anotarAviso = (x) => gravarEstado('garmin_aviso', { em: new Date().toISOString(), ...x }).catch((e) => console.error(e.message));
export async function receber(corpo) {
  const lista = (k) => (Array.isArray(corpo?.[k]) ? corpo[k] : []);
  const treinos = [...lista('activities'), ...lista('manuallyUpdatedActivities'), ...lista('activityDetails')];
  const ficheiros = lista('activityFiles'), saidas = lista('deregistrations'), permissoes = lista('userPermissionsChange');
  const ids = [...new Set([...treinos, ...ficheiros, ...saidas, ...permissoes].map((x) => String(x?.userId ?? '')).filter((x) => /^[\w-]{1,100}$/.test(x)))];
  const nota = { tipos: Object.entries(corpo ?? {}).filter(([, v]) => Array.isArray(v)).slice(0, 8).map(([k, v]) => `${k.slice(0, 40)}: ${v.length}`), conhecidos: 0, corridas: 0, ficheiros: 0 };
  if (!ids.length) return nota;
  // Só interessam os utilizadores que ligaram a conta nesta app.
  const contas = new Map((await ok(T('garmin').select('conta_id,garmin_id').in('garmin_id', ids))).map((x) => [x.garmin_id, x.conta_id]));
  nota.conhecidos = contas.size;
  for (const x of treinos) {
    const conta = contas.get(String(x?.userId)), c = conta && corridaDe(x);
    if (c) { await guardarCorrida(conta, c); nota.corridas++; }
  }
  for (const x of ficheiros) {
    if (!contas.has(String(x?.userId))) continue;
    const l = (await ok(T('garmin').select('*').eq('garmin_id', String(x.userId))))[0];
    if (l && (await lerFicheiro(l, x))) nota.ficheiros++;
  }
  for (const x of permissoes) if (contas.has(String(x?.userId))) await ok(T('garmin').update({ permissoes: listaDe(x) }).eq('garmin_id', String(x.userId)));
  for (const x of saidas) if (contas.has(String(x?.userId))) await ok(T('garmin').delete().eq('garmin_id', String(x.userId)));
  return nota;
}
/** Estado para mostrar ao atleta. Devolve null enquanto a ligação não estiver disponível. */
export async function estadoDe(contaId) {
  if (!configurada()) return null;
  const { data, error } = await T('garmin').select('ligado,permissoes').eq('conta_id', contaId);
  if (error) return null;
  const l = data[0];
  return { ligado: l?.ligado ?? null, treinos: !l || !l.permissoes?.length || l.permissoes.includes('ACTIVITY_EXPORT') };
}
