export const seguro = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Páginas simples (entrar, aceitar convite). Os formulários vão para /api/conta e mostram a resposta. */
export const CONTACTO = process.env.CONTACTO_EMAIL?.trim() || 'carlbessa1618@gmail.com';

export const pagina = (titulo, corpo, estado = 200, lingua = 'pt-PT') => new Response(`<!DOCTYPE html><html lang="${lingua}"><head><meta charset="utf-8"><title>${seguro(titulo)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#b23a26"><link rel="apple-touch-icon" href="/icone-180.png"><link rel="icon" href="/icone-192.png">
<style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#b23a26;color:#fff;font:17px/1.5 system-ui,sans-serif;padding:28px 20px}main{width:100%;max-width:420px}
h1{font-size:34px;line-height:1.08;margin:0 0 12px}h2{font-size:20px;margin:26px 0 6px}p{margin:0 0 14px}a{color:#fff}label{display:block;margin-top:14px}
input:not([type=checkbox]){font:inherit;width:100%;min-height:50px;padding:10px 14px;border:0;border-radius:14px;margin-top:4px;background:#fff;color:#1f1512}input[readonly]{background:#f3d8d1}
.cx{display:grid;grid-template-columns:26px 1fr;gap:12px;align-items:start}.cx input{width:24px;height:24px;margin:2px 0 0}
button{font:inherit;font-weight:600;width:100%;min-height:50px;margin-top:20px;border:0;border-radius:999px;background:#1f1512;color:#fff;cursor:pointer}button:disabled{opacity:.6}:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}#m{margin-top:14px;font-weight:600}</style></head>
<body><main>${corpo}</main><script>
const f=document.querySelector('form[data-acao]');if(f)f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button'),m=document.getElementById('m'),d=Object.fromEntries(new FormData(f));for(const c of f.querySelectorAll('[type=checkbox]'))d[c.name]=c.checked;b.disabled=true;m.textContent='';
try{const r=await fetch('/api/conta',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acao:f.dataset.acao,...d})}),j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.erro||'Algo falhou. Tenta outra vez.');location.replace('/conta')}catch(x){m.textContent=x.message;b.disabled=false}}
</script></body></html>`, { status: estado, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
