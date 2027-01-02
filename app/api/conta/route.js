import { after } from 'next/server';
import { db, lerEstado, ok } from '@/lib/db';
import { comSessao } from '@/lib/sessao';
import { Aviso, abrirSessao, confere, contaAtual, criarConvite, emailLimpo, fecharSessao, gastarConvite, lerConvite, passwordNova, resumir, soltarConvite, texto, travao } from '@/lib/contas';
import { diaValido, limparDetalhe, limparFeito, limparRitmos, limparTreino } from '@/lib/equipa';
import { enviar } from '@/lib/email';
import { configurada, desligar, moradaReceber } from '@/lib/garminContas';
import { enviarPlano } from '@/lib/garminPlano';
import { exigirEntrada, exigirLugar, exigirPrazo, ocupacao, TESTE } from '@/lib/limites';
import { hoje, somar } from '@/lib/datas';

export const maxDuration = 120;
const T = (n) => db().from('painel_' + n);
const origem = (req) => `${req.headers.get('x-forwarded-proto') ?? 'https'}://${req.headers.get('host')}`;
const ID = /^[0-9a-f-]{36}$/;

async function sou(tipo) {
  const c = await contaAtual();
  if (!c || (tipo && c.tipo !== tipo)) throw new Aviso('Sessão terminada.', 401);
  return c;
}
/** Um treinador só chega aos atletas que o autorizaram. */
async function meuAtleta(id) {
  const c = await sou('treinador');
  const a = ID.test(String(id)) ? (await ok(T('contas').select('*').eq('id', id).eq('treinador_id', c.id)))[0] : null;
  if (!a) throw new Aviso('Este atleta não está na tua equipa.', 404);
  return a;
}
async function dono() {
  if (!(await comSessao())) throw new Aviso('Sessão terminada.', 401);
}
async function porEmail(email) {
  return (await ok(T('contas').select('*').eq('email', email)))[0];
}
const FALTA = 'Falta correr o supabase/treinadores.sql no Supabase.';
async function convidar(req, { nome, email, tipo, treinador, teste }) {
  const n = texto(nome, 60, 'Nome'), e = emailLimpo(email);
  if (!n) throw new Aviso('Escreve o nome.');
  const ja = await porEmail(e);
  if (ja && (tipo === 'treinador' || ja.tipo === 'treinador')) throw new Aviso('Já há uma conta com este email.');
  if (ja && ja.treinador_id === treinador.id) throw new Aviso('Este atleta já está na tua equipa.');
  if (treinador) await exigirLugar(treinador, e);
  // Um convite novo anula o anterior para o mesmo email.
  let q = T('convites').delete().eq('email', e).eq('tipo', tipo);
  if (treinador) {
    q = q.eq('treinador_id', treinador.id);
    const p = await ok(T('convites').select('id').eq('treinador_id', treinador.id).eq('tipo', 'atleta').gt('expira', new Date(Date.now() + 13 * 864e5).toISOString()).limit(40));
    if (p.length >= 40) throw new Aviso('Já enviaste muitos convites hoje. Continua amanhã.', 429);
  }
  await ok(q);
  const link = `${origem(req)}/conta/criar?convite=${await criarConvite({ tipo, nome: n, email: e, treinador_id: treinador?.id ?? null, ...(teste ? { teste: true } : {}) }, 14)}`;
  const enviado = await enviar({ para: e, link, botao: treinador ? 'Aceitar convite' : 'Criar conta', assunto: treinador ? `${treinador.nome} convidou-te para a equipa` : 'Cria a tua conta de treinador',
    linhas: [`Olá, ${n}.`, teste ? `Tens um convite para criares a tua conta de treinador e experimentares a app durante ${TESTE.dias} dias, com até ${TESTE.atletas} atletas.` : treinador ? `${treinador.nome} convidou-te para acompanhar os teus treinos. Cria a tua conta para veres o plano e registares o que corres.` : 'Tens um convite para criares a tua conta de treinador.', 'O convite é só para ti e dura 14 dias.'] });
  return { link, enviado, email: e, nome: n };
}
async function linkPassword(req, conta) {
  await ok(T('convites').delete().eq('conta_id', conta.id).eq('tipo', 'repor'));
  const link = `${origem(req)}/conta/criar?convite=${await criarConvite({ tipo: 'repor', nome: conta.nome, email: conta.email, conta_id: conta.id }, 2)}`;
  const enviado = await enviar({ para: conta.email, link, botao: 'Escolher password', assunto: 'Escolhe uma password nova', linhas: [`Olá, ${conta.nome}.`, 'Usa este link para escolheres uma password nova. Dura 2 dias.'] });
  // Se o email seguiu, quem pediu não vê o link: só o dono da conta o recebe.
  return { link: enviado ? null : link, enviado, email: conta.email, nome: conta.nome };
}
/** Fim da partilha: também anula links de password que o treinador tenha pedido. */
async function separar(id) {
  await ok(T('convites').delete().eq('conta_id', id).eq('tipo', 'repor'));
  await ok(T('contas').update({ treinador_id: null, autorizou: null }).eq('id', id));
}
const entrou = (c) => Response.json({ ok: true }, { headers: { 'Set-Cookie': abrirSessao(c) } });
async function convite(codigo, ...tipos) {
  const c = await lerConvite(codigo);
  if (!c || !tipos.includes(c.tipo)) throw new Aviso('Este convite já não serve. Pede um novo.');
  return c;
}

const ACOES = {
  // Sem sessão
  async entrar(b, req) {
    const e = emailLimpo(b.email);
    await travao(req, e);
    const c = await porEmail(e);
    if (!(await confere(b.password, c?.hash))) throw new Aviso('Email ou password errados.', 401);
    return entrou(c);
  },
  async criar(b) {
    const v = await convite(b.convite, 'treinador', 'atleta'), nome = texto(b.nome, 60, 'Nome'), hash = await resumir(passwordNova(b.password));
    if (!nome) throw new Aviso('Escreve o teu nome.');
    if (v.tipo === 'atleta' && b.autorizo !== true) throw new Aviso('Para continuares, tens de autorizar o treinador a ver os teus treinos.');
    if (await porEmail(v.email)) throw new Aviso('Já há uma conta com este email. Abre o convite outra vez.');
    if (v.tipo === 'atleta') await exigirEntrada(v.treinador_id);
    await gastarConvite(v.id);
    try {
      return entrou((await ok(T('contas').insert({ tipo: v.tipo, nome, email: v.email, hash, treinador_id: v.treinador_id, autorizou: v.tipo === 'atleta' ? new Date().toISOString() : null,
        // O teste conta a partir do dia em que a conta é criada.
        ...(v.tipo === 'treinador' && v.teste ? { max_atletas: TESTE.atletas, valido_ate: somar(hoje(), TESTE.dias) } : {}) }).select('*')))[0]);
    } catch (e) {
      await soltarConvite(v.id);
      throw e;
    }
  },
  async aceitar(b, req) {
    const v = await convite(b.convite, 'atleta');
    await travao(req, v.email);
    const c = await porEmail(v.email);
    if (!(await confere(b.password, c?.hash)) || c.tipo !== 'atleta') throw new Aviso('Password errada.', 401);
    if (b.autorizo !== true) throw new Aviso('Para continuares, tens de autorizar o treinador a ver os teus treinos.');
    if (c.treinador_id !== v.treinador_id) await exigirEntrada(v.treinador_id);
    await gastarConvite(v.id);
    await ok(T('contas').update({ treinador_id: v.treinador_id, autorizou: new Date().toISOString() }).eq('id', c.id));
    return entrou(c);
  },
  async repor(b) {
    const v = await convite(b.convite, 'repor'), hash = await resumir(passwordNova(b.password));
    const c = (await ok(T('contas').select('*').eq('id', v.conta_id)))[0];
    if (!c) throw new Aviso('Esta conta já não existe.');
    await gastarConvite(v.id);
    await ok(T('contas').update({ hash, versao: c.versao + 1 }).eq('id', c.id));
    return entrou({ ...c, versao: c.versao + 1 });
  },
  // Dono da app, com a sessão do painel pessoal
  async treinadores() {
    await dono();
    const L = await ok(T('contas').select('*').eq('tipo', 'treinador').order('nome')), o = await ocupacao(L.map((x) => x.id));
    return { limites: !L.length || 'max_atletas' in L[0], hoje: hoje(), lista: L.map((x) => ({ id: x.id, nome: x.nome, email: x.email, atletas: o.get(x.id).atletas, convites: o.get(x.id).convites, max: x.max_atletas ?? null, ate: x.valido_ate ?? null })) };
  },
  async limitesTreinador(b) {
    await dono();
    const max = b.max == null || b.max === '' ? null : Number(b.max), ate = b.ate || null;
    if (max !== null && !(Number.isInteger(max) && max >= 1 && max <= 1000)) throw new Aviso('O máximo de atletas vai de 1 a 1000. Vazio é sem limite.');
    if (ate && !diaValido(ate)) throw new Aviso('Data inválida.');
    if (!ID.test(String(b.id))) throw new Aviso('Treinador não encontrado.', 404);
    const { data, error } = await T('contas').update({ max_atletas: max, valido_ate: ate }).eq('id', b.id).eq('tipo', 'treinador').select('id');
    if (error) throw /max_atletas|valido_ate/.test(error.message) ? new Aviso(FALTA) : new Error('Supabase: ' + error.message);
    if (!data.length) throw new Aviso('Treinador não encontrado.', 404);
  },
  async garminDono() {
    await dono();
    if (!configurada()) return { garmin: 'chaves' };
    const { data, error } = await T('garmin').select('conta_id');
    return error ? { garmin: 'tabelas' } : { garmin: 'ok', morada: moradaReceber(), ligados: data.length, aviso: (await lerEstado(['garmin_aviso'])).garmin_aviso ?? null };
  },
  async convidarTreinador(b, req) {
    await dono();
    const teste = b.plano !== 'oferta';
    try {
      return await convidar(req, { nome: b.nome, email: b.email, tipo: 'treinador', treinador: null, teste });
    } catch (e) {
      throw teste && /'teste'|"teste"/.test(e.message) ? new Aviso(FALTA) : e;
    }
  },
  async passwordTreinador(b, req) {
    await dono();
    const c = ID.test(String(b.id)) ? (await ok(T('contas').select('*').eq('id', b.id).eq('tipo', 'treinador')))[0] : null;
    if (!c) throw new Aviso('Treinador não encontrado.', 404);
    return linkPassword(req, c);
  },
  // Treinador
  async convidar(b, req) {
    return convidar(req, { nome: b.nome, email: b.email, tipo: 'atleta', treinador: await sou('treinador') });
  },
  async cancelarConvite(b) {
    const c = await sou('treinador');
    await ok(T('convites').delete().eq('id', String(b.id)).eq('treinador_id', c.id));
  },
  async plano(b) {
    exigirPrazo(await sou('treinador'));
    const a = await meuAtleta(b.atleta), x = Object.entries(b.dias ?? {}), h = hoje();
    if (!x.length || x.length > 100 || !x.every(([d]) => diaValido(d) && d >= somar(h, -63) && d <= somar(h, 370))) throw new Aviso('Dias inválidos.');
    const por = x.filter(([, t]) => t).map(([dia, t]) => ({ atleta_id: a.id, dia, treino: limparTreino(t) })), tirar = x.filter(([, t]) => !t).map(([d]) => d);
    if (por.length) await ok(T('planos').upsert(por));
    if (tirar.length) await ok(T('planos').delete().eq('atleta_id', a.id).in('dia', tirar));
    // O treinador não fica à espera: o plano segue para o relógio depois da resposta.
    if (x.some(([d]) => d >= h && d < somar(h, 7))) after(() => enviarPlano(a.id).catch((e) => console.error('Plano para a Garmin:', e.message)));
  },
  async atleta(b) {
    const a = await meuAtleta(b.atleta), m = {};
    if ('ritmos' in b) m.ritmos = limparRitmos(b.ritmos);
    if ('objetivo' in b) m.objetivo = texto(b.objetivo, 100, 'Objetivo') || null;
    if ('prova' in b) {
      if (b.provaData && !diaValido(b.provaData)) throw new Aviso('Data inválida.');
      m.prova = texto(b.prova, 80, 'Prova') || null;
      m.prova_data = b.provaData || null;
    }
    if (Object.keys(m).length) await ok(T('contas').update(m).eq('id', a.id));
  },
  async passwordAtleta(b, req) {
    return linkPassword(req, await meuAtleta(b.atleta));
  },
  async retirar(b) {
    const a = await meuAtleta(b.atleta);
    await separar(a.id);
  },
  // Atleta
  async registar(b) {
    const c = await sou('atleta'), h = hoje();
    if (!diaValido(String(b.dia)) || b.dia > h || b.dia < somar(h, -63)) throw new Aviso('Só podes registar treinos dos últimos dois meses.');
    const linha = { atleta_id: c.id, dia: b.dia, ...limparFeito(b) }, detalhe = limparDetalhe(b.detalhe);
    // Sem ficheiro novo, o detalhe já guardado fica como está.
    const r = await T('feitos').upsert(detalhe ? { ...linha, detalhe } : linha);
    if (r.error && detalhe && /detalhe/.test(r.error.message)) {
      console.error('Falta a coluna detalhe: corre o supabase/contas.sql.');
      await ok(T('feitos').upsert(linha));
    } else if (r.error) throw new Error('Supabase: ' + r.error.message);
  },
  async apagarTreino(b) {
    const c = await sou('atleta');
    if (diaValido(String(b.dia))) await ok(T('feitos').delete().eq('atleta_id', c.id).eq('dia', b.dia));
  },
  async enviarPlano() {
    const c = await sou('atleta');
    return { aviso: await enviarPlano(c.id) };
  },
  async desligarGarmin() {
    const c = await sou('atleta');
    try {
      await desligar(c.id);
    } catch (e) {
      console.error(e);
      throw new Aviso('A Garmin não respondeu. Tenta outra vez daqui a pouco.', 502);
    }
  },
  async deixarTreinador() {
    const c = await sou('atleta');
    await separar(c.id);
  },
  // Treinador: treinos guardados para voltar a usar
  async guardarTreino(b) {
    const c = await sou('treinador'), treino = limparTreino(b.treino), ja = await ok(T('biblioteca').select('id').eq('treinador_id', c.id).limit(200));
    if (ja.length >= 100) throw new Aviso('Já tens 100 treinos guardados. Apaga algum primeiro.');
    const r = await ok(T('biblioteca').insert({ treinador_id: c.id, treino, ritmos: b.ritmos ? limparRitmos(b.ritmos) : null }).select('id,treino,ritmos'));
    return { item: r[0] };
  },
  async tirarTreino(b) {
    const c = await sou('treinador');
    if (ID.test(String(b.id))) await ok(T('biblioteca').delete().eq('id', b.id).eq('treinador_id', c.id));
  },
  // Conversa sobre um treino, entre o atleta e o treinador que ele autorizou
  async comentar(b) {
    const c = await sou(), a = c.tipo === 'treinador' ? await meuAtleta(b.atleta) : c, h = hoje(), t = texto(b.texto, 500, 'Mensagem');
    if (!a.treinador_id) throw new Aviso('Ainda não tens treinador.');
    if (!t) throw new Aviso('Escreve a mensagem.');
    if (!diaValido(String(b.dia)) || b.dia > h || b.dia < somar(h, -63)) throw new Aviso('Só dá para comentar treinos dos últimos dois meses.');
    const ja = await ok(T('comentarios').select('id').eq('atleta_id', a.id).eq('dia', b.dia).limit(60));
    if (ja.length >= 50) throw new Aviso('Este treino já tem muitas mensagens.');
    const r = await ok(T('comentarios').insert({ atleta_id: a.id, treinador_id: a.treinador_id, dia: b.dia, de: c.tipo, texto: t }).select('id,de,texto,lido,em'));
    return { item: r[0] };
  },
  async lido(b) {
    const c = await sou(), a = c.tipo === 'treinador' ? await meuAtleta(b.atleta) : c;
    if (!diaValido(String(b.dia))) throw new Aviso('Dia inválido.');
    let q = T('comentarios').update({ lido: true }).eq('atleta_id', a.id).eq('dia', b.dia).eq('de', c.tipo === 'treinador' ? 'atleta' : 'treinador');
    if (c.tipo === 'treinador') q = q.eq('treinador_id', c.id);
    await ok(q);
  },
  async apagarComentario(b) {
    const c = await sou();
    if (!/^\d{1,15}$/.test(String(b.id))) throw new Aviso('Mensagem não encontrada.', 404);
    await ok(T('comentarios').delete().eq('id', b.id).eq('de', c.tipo).eq(c.tipo === 'treinador' ? 'treinador_id' : 'atleta_id', c.id));
  },
  // Todos
  async mudarPassword(b, req) {
    const c = await sou();
    await travao(req, c.email);
    if (!(await confere(b.atual, c.hash))) throw new Aviso('A password atual está errada.');
    await ok(T('contas').update({ hash: await resumir(passwordNova(b.nova)), versao: c.versao + 1 }).eq('id', c.id));
    return entrou({ ...c, versao: c.versao + 1 });
  },
  async apagarConta(b, req) {
    const c = await sou();
    await travao(req, c.email);
    if (!(await confere(b.password, c.hash))) throw new Aviso('Password errada.');
    // A conta apaga-se mesmo que a Garmin não responda.
    if (configurada()) await desligar(c.id).catch((e) => console.error('Desligar Garmin:', e.message));
    await ok(T('convites').delete().eq('email', c.email));
    await ok(T('contas').delete().eq('id', c.id));
    return Response.json({ ok: true }, { headers: { 'Set-Cookie': fecharSessao() } });
  },
};

export async function POST(req) {
  try {
    // Só aceita pedidos feitos pelas páginas da própria app.
    const o = req.headers.get('origin');
    if (!o || new URL(o).host !== req.headers.get('host') || !req.headers.get('content-type')?.startsWith('application/json')) throw new Aviso('Pedido recusado.', 403);
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== 'object' || !Object.hasOwn(ACOES, b.acao)) throw new Aviso('Pedido inválido.');
    const r = await ACOES[b.acao](b, req);
    return r instanceof Response ? r : Response.json({ ok: true, ...r }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof Aviso) return Response.json({ erro: e.message }, { status: e.estado });
    console.error(e);
    return Response.json({ erro: /painel_|schema cache/.test(e.message) ? 'Falta criar as tabelas: corre o supabase/contas.sql.' : 'Algo falhou. Tenta outra vez.' }, { status: 502 });
  }
}
