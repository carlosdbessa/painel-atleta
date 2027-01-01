/**
 * Endereços próprios de cada grupo de treino. A app e as contas são as mesmas: muda o nome que se vê.
 * Nestes endereços, o painel pessoal não existe: tudo leva às contas de treinador e atleta.
 */
const GRUPOS = { 'tceliterunning.carlosbessa.pt': { nome: 'TC Elite Running', curto: 'TC Elite' } };
export const grupoDe = (req) => GRUPOS[(req.headers.get('host') ?? '').toLowerCase().split(':')[0]] ?? null;
export const paraContas = () => new Response(null, { status: 303, headers: { Location: '/conta' } });
