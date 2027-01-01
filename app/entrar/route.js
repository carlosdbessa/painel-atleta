import { CORES, TEMA } from '@/lib/cores';
import { emFalta } from '@/lib/env';
import { grupoDe, paraContas } from '@/lib/grupos';
import { paginaDeErro } from '@/lib/erro';
import { COOKIE, DIAS, nova, passwordCerta } from '@/lib/sessao';

const pagina = (erro) => new Response(`<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><title>Painel do atleta</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${TEMA}
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icone-180.png"><link rel="icon" href="/icone-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Atleta"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><style>${CORES}
body{margin:0;min-height:100dvh;box-sizing:border-box;display:grid;place-content:center;background:var(--f);color:var(--t);font:17px/1.5 system-ui,sans-serif;padding:24px}
h1{font-size:36px;line-height:1.05;margin:0 0 20px}label{display:block;margin-bottom:6px}
input,button{font:inherit;width:100%;min-height:48px;padding:10px 14px;border:0;border-radius:14px;box-sizing:border-box}
input{background:var(--c);color:var(--t)}button{margin-top:12px;background:var(--b);color:var(--bt);cursor:pointer}:focus-visible{outline:3px solid var(--foco);outline-offset:2px}
</style></head><body><form method="post"><h1>Painel do atleta</h1><label for="p">Password</label>
<input id="p" name="password" type="password" autocomplete="current-password" required autofocus><button>Entrar</button>
${erro ? '<p role="alert">Password errada.</p>' : ''}<p style="margin-top:22px"><a href="/conta" style="color:inherit">Sou treinador ou atleta</a></p></form></body></html>`,
  { status: erro ? 401 : 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

const biscoito = (v, s) =>
  `${COOKIE}=${v}; Path=/; Max-Age=${s}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' && !process.env.SEM_HTTPS ? '; Secure' : ''}`;

export async function GET(req) {
  if (grupoDe(req)) return paraContas();
  if (emFalta().length) return paginaDeErro(new Error('Configuração incompleta.'));
  if (new URL(req.url).searchParams.has('sair'))
    return new Response(null, { status: 303, headers: { Location: '/entrar', 'Set-Cookie': biscoito('', 0) } });
  return pagina(false);
}
export async function POST(req) {
  if (grupoDe(req)) return paraContas();
  try {
    return await entrar(req);
  } catch (e) {
    return paginaDeErro(e);
  }
}
async function entrar(req) {
  const certa = passwordCerta((await req.formData()).get('password'));
  if (!certa) {
    await new Promise((r) => setTimeout(r, 1000));
    return pagina(true);
  }
  return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': biscoito(nova(), DIAS * 86400) } });
}
