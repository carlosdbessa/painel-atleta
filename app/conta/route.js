import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { contaAtual, fecharSessao } from '@/lib/contas';
import { dadosAtleta, dadosTreinador } from '@/lib/equipa';
import { pagina } from '@/lib/paginas';
import { paginaDeErro } from '@/lib/erro';
import { comIcones, grupoDe } from '@/lib/grupos';

export const dynamic = 'force-dynamic';

const entrar = (g) => pagina(g?.nome ?? 'Entrar', `<h1>${g?.nome ?? 'Entrar'}</h1><p>${g ? 'Entra com a tua conta.' : 'Para treinadores e atletas.'}</p><form data-acao="entrar"><label>Email<input name="email" type="email" autocomplete="username" required autofocus></label>
<label>Password<input name="password" type="password" autocomplete="current-password" required></label><button>Entrar</button><p id="m" role="alert"></p></form>
<p style="margin-top:22px">As contas são criadas por convite. Se te esqueceste da password, pede um link novo ao teu treinador.</p>`, 200, 'pt-PT', g);

/** A mesma morada serve para todos: cada um vê o seu painel conforme a conta. */
export async function GET(req) {
  try {
    if (new URL(req.url).searchParams.has('sair'))
      return new Response(null, { status: 303, headers: { Location: '/conta', 'Set-Cookie': fecharSessao() } });
    const c = await contaAtual();
    const g = grupoDe(req);
    if (!c) return entrar(g);
    const treinador = c.tipo === 'treinador';
    const html = await readFile(path.join(process.cwd(), 'conteudo', treinador ? 'treinador.html' : 'atleta.html'), 'utf8');
    const dados = JSON.stringify({ ...(await (treinador ? dadosTreinador(c) : dadosAtleta(c))), grupo: g?.nome ?? null }).replace(/</g, '\\u003c');
    const marca = g ? comIcones(html, g).replace('<header class="topo"><p id="tit" class="vd"', () => `<header class="topo"><img src="${g.pasta}/emblema.png" alt="${g.nome}" width="48" height="48" style="margin-right:10px"><p id="tit" class="vd" style="margin-right:auto"`).replace(/<title>[^<]*/, `<title>${g.nome}`).replace(/(apple-mobile-web-app-title" content=")[^"]*/, `$1${g.curto}`) : html;
    return new Response(marca.replace('/*INICIAL*/null', () => dados), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' },
    });
  } catch (e) {
    return paginaDeErro(e);
  }
}
