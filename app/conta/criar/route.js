import { db, ok } from '@/lib/db';
import { lerConvite } from '@/lib/contas';
import { pagina, seguro } from '@/lib/paginas';
import { paginaDeErro } from '@/lib/erro';
import { grupoDe } from '@/lib/grupos';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const g = grupoDe(req);
    const codigo = new URL(req.url).searchParams.get('convite') ?? '', c = await lerConvite(codigo);
    if (!c) return pagina('Convite', '<h1>Este convite já não serve</h1><p>Foi usado, cancelado ou passou do prazo. Pede um novo a quem te convidou.</p><p><a href="/conta">Já tenho conta</a></p>', 404, 'pt-PT', g);
    const escondido = `<input type="hidden" name="convite" value="${seguro(codigo)}">`, mail = `<label>Email<input value="${seguro(c.email)}" autocomplete="username" readonly></label>`;
    if (c.tipo === 'repor') return pagina('Password nova', `<h1>Escolhe uma password nova</h1><form data-acao="repor">${escondido}${mail}<label>Password nova, 10 caracteres ou mais<input name="password" type="password" autocomplete="new-password" minlength="10" required autofocus></label><button>Guardar e entrar</button><p id="m" role="alert"></p></form>`, 200, 'pt-PT', g);
    const jaTem = (await ok(db().from('painel_contas').select('tipo').eq('email', c.email)))[0];
    const t = c.treinador_id ? (await ok(db().from('painel_contas').select('nome').eq('id', c.treinador_id)))[0] : null;
    const aceito = c.tipo === 'atleta' ? `<label class="cx"><input type="checkbox" name="autorizo" required><span>Autorizo ${seguro(t?.nome ?? 'o treinador')} a ver os treinos que eu registar, incluindo a frequência cardíaca, o esforço e as notas. Posso retirar esta autorização quando quiser.</span></label>` : '';
    const priv = '<p style="margin-top:16px">Ao continuares, aceitas a <a href="/privacidade" target="_blank" rel="noopener">forma como os teus dados são tratados</a>.</p>';
    if (jaTem) return pagina('Convite', `<h1>${seguro(t?.nome ?? 'Um treinador')} convidou-te</h1><p>Já tens conta com este email. Entra com a tua password para aceitares.</p><form data-acao="aceitar">${escondido}${mail}<label>Password<input name="password" type="password" autocomplete="current-password" required autofocus></label>${aceito}<button>Aceitar convite</button><p id="m" role="alert"></p></form>`, 200, 'pt-PT', g);
    return pagina('Criar conta', `${g ? `<p><b>${g.nome}</b></p>` : ''}<h1>${c.tipo === 'atleta' ? `${seguro(t?.nome ?? 'O teu treinador')} convidou-te` : 'Cria a tua conta de treinador'}</h1><p>${c.tipo === 'atleta' ? 'Cria a tua conta para veres o plano e registares os treinos.' : 'Depois convidas os teus atletas.'}</p>
<form data-acao="criar">${escondido}<label>Nome<input name="nome" value="${seguro(c.nome)}" maxlength="60" autocomplete="name" required></label>${mail}<label>Password, 10 caracteres ou mais<input name="password" type="password" autocomplete="new-password" minlength="10" required></label>${aceito}${priv}<button>Criar conta</button><p id="m" role="alert"></p></form>`, 200, 'pt-PT', g);
  } catch (e) {
    return paginaDeErro(e);
  }
}
