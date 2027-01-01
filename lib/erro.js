import { CORES, TEMA } from './cores.js';
import { emFalta } from './env.js';

const seguro = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Página legível em vez de uma resposta vazia, que o Safari descarrega como ficheiro. */
export function paginaDeErro(e) {
  console.error(e);
  const f = emFalta();
  const texto = f.length ? `Faltam variáveis no Vercel: ${f.join(', ')}.` : e.message;
  const dica = f.length || /^APP_PASSWORD/.test(e.message)
    ? 'Corrige em Settings > Environment Variables, para Production, e depois faz Redeploy.'
    : /painel_|schema cache/.test(e.message) ? 'Corre o supabase/schema.sql no SQL Editor do Supabase.'
    : /api key|jwt|invalid.*key/i.test(e.message) ? 'Confirma SUPABASE_URL e SUPABASE_SECRET_KEY no Vercel e faz Redeploy.'
    : 'Tenta outra vez. Se continuar, vê os Logs no Vercel.';
  return new Response(`<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><title>Painel do atleta</title>
<meta name="viewport" content="width=device-width,initial-scale=1">${TEMA}<style>${CORES}body{margin:0;min-height:100dvh;box-sizing:border-box;display:grid;place-content:center;background:var(--f);color:var(--t);font:17px/1.5 system-ui,sans-serif;padding:24px}
h1{font-size:32px;line-height:1.1;margin:0 0 12px}p{max-width:46ch;margin:0 0 10px;overflow-wrap:anywhere}a{color:inherit}</style></head>
<body><main><h1>A app não conseguiu abrir</h1><p>${seguro(texto)}</p><p>${dica}</p><p><a href="/">Tentar outra vez</a></p></main></body></html>`,
    { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
