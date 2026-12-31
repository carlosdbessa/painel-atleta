import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { db, ok } from './db.js';
import { env } from './env.js';

/** Erro cuja mensagem pode ser mostrada a quem está a usar a app. */
export class Aviso extends Error {
  constructor(texto, estado = 400) { super(texto); this.estado = estado; }
}
const cifra = promisify(scrypt);
export async function resumir(password) {
  const sal = randomBytes(16);
  return `s1$${sal.toString('hex')}$${(await cifra(password, sal, 32)).toString('hex')}`;
}
const FALSO = 's1$' + '00'.repeat(16) + '$' + '00'.repeat(32);
/** Demora o mesmo quer a conta exista quer não, para não revelar que emails estão registados. */
export async function confere(password, hash) {
  const [, sal, certo] = (hash ?? FALSO).split('$');
  const r = await cifra(String(password ?? ''), Buffer.from(sal, 'hex'), 32);
  return timingSafeEqual(r, Buffer.from(certo, 'hex')) && !!hash;
}
export function passwordNova(p) {
  if (typeof p !== 'string' || p.length < 10 || p.length > 200) throw new Aviso('A password precisa de pelo menos 10 caracteres.');
  return p;
}
export function emailLimpo(e) {
  const x = String(e ?? '').trim().toLowerCase();
  if (x.length > 200 || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(x)) throw new Aviso('Este email não parece válido.');
  return x;
}
export function texto(t, max, nome) {
  const x = String(t ?? '').replace(/\s+/g, ' ').trim();
  if (x.length > max) throw new Aviso(`${nome}: no máximo ${max} caracteres.`);
  return x;
}

// Sessões: separadas da sessão do painel pessoal.
export const COOKIE = 'conta';
const DIAS = 60;
const assinar = (t) => createHmac('sha256', env('CRON_SECRET') + '|contas').update(t).digest('hex');
const biscoito = (v, s) =>
  `${COOKIE}=${v}; Path=/; Max-Age=${s}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' && !process.env.SEM_HTTPS ? '; Secure' : ''}`;
export function abrirSessao(c) {
  const t = `${c.id}.${c.versao}.${Date.now() + DIAS * 864e5}`;
  return biscoito(`${t}.${assinar(t)}`, DIAS * 86400);
}
export const fecharSessao = () => biscoito('', 0);
export async function contaAtual() {
  const v = (await cookies()).get(COOKIE)?.value ?? '';
  const i = v.lastIndexOf('.'), t = v.slice(0, i), marca = v.slice(i + 1);
  if (i < 0 || !/^[0-9a-f]{64}$/.test(marca) || !timingSafeEqual(Buffer.from(marca), Buffer.from(assinar(t)))) return null;
  const [id, versao, ate] = t.split('.');
  if (Number(ate) < Date.now()) return null;
  const c = (await ok(db().from('painel_contas').select('*').eq('id', id)))[0];
  return c && c.versao === Number(versao) ? c : null;
}

/** No máximo 10 tentativas por email e 40 por ligação, em 15 minutos. */
export async function travao(req, email) {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'sem';
  const desde = new Date(Date.now() - 9e5).toISOString();
  const chaves = [['e:' + assinar('e' + email), 10], ['i:' + assinar('i' + ip), 40]];
  await ok(db().from('painel_tentativas').delete().lt('em', new Date(Date.now() - 864e5).toISOString()));
  await ok(db().from('painel_tentativas').insert(chaves.map(([chave]) => ({ chave }))));
  for (const [chave, max] of chaves) {
    const r = await ok(db().from('painel_tentativas').select('id').eq('chave', chave).gte('em', desde).limit(max + 1));
    if (r.length > max) throw new Aviso('Demasiadas tentativas. Espera 15 minutos.', 429);
  }
}

// Convites: na base de dados fica só o resumo do código, por isso o link só se vê uma vez.
const resumoDe = (codigo) => createHash('sha256').update(String(codigo ?? '')).digest('hex');
export async function criarConvite(dados, dias) {
  const codigo = randomBytes(24).toString('base64url');
  await ok(db().from('painel_convites').insert({ id: resumoDe(codigo), ...dados, expira: new Date(Date.now() + dias * 864e5).toISOString() }));
  return codigo;
}
export async function lerConvite(codigo) {
  const c = (await ok(db().from('painel_convites').select('*').eq('id', resumoDe(codigo))))[0];
  return c && !c.usado && Date.parse(c.expira) > Date.now() ? c : null;
}
/** Marca como usado de uma só vez: dois pedidos ao mesmo tempo não conseguem usar o mesmo convite. */
export async function gastarConvite(id) {
  const r = await ok(db().from('painel_convites').update({ usado: new Date().toISOString() }).eq('id', id).is('usado', null).select('id'));
  if (!r.length) throw new Aviso('Este convite já foi usado.');
}
export const soltarConvite = (id) => ok(db().from('painel_convites').update({ usado: null }).eq('id', id));
