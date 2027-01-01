/**
 * Endereços próprios de cada grupo de treino. A app e as contas são as mesmas: mudam o nome e o emblema.
 * Nestes endereços, o painel pessoal não existe: tudo leva às contas de treinador e atleta.
 */
const GRUPOS = { 'tceliterunning.carlosbessa.pt': { nome: 'TC Elite Running', curto: 'TC Elite', pasta: '/grupos/tceliterunning' } };
export const grupoDe = (req) => GRUPOS[(req.headers.get('host') ?? '').toLowerCase().split(':')[0]] ?? null;
export const paraContas = () => new Response(null, { status: 303, headers: { Location: '/conta' } });
/** Emblema por cima do título, nas páginas de entrada e de convite. */
export const emblema = (g) => g?.pasta ? `<img src="${g.pasta}/emblema.png" alt="" width="120" height="120" style="display:block;margin:0 0 20px">` : '';
/** Troca os ícones da app (separador e ecrã principal) pelos do grupo. */
export const comIcones = (html, g) => g?.pasta ? html.replace(/"\/(icone-\d+\.png)"/g, `"${g.pasta}/$1"`) : html;
