import { pagina, seguro } from '@/lib/paginas';

export const dynamic = 'force-dynamic';

export function GET() {
  const mail = process.env.CONTACTO_EMAIL?.trim();
  return pagina('Os teus dados', `<h1>Os teus dados</h1><p>Esta app está em fase de testes. O responsável é Carlos Bessa${mail ? `: <a href="mailto:${seguro(mail)}">${seguro(mail)}</a>` : ''}.</p>
<h2>O que guardamos</h2><p>Nome, email, password cifrada, objetivo, prova, plano de treino e os treinos que registas: distância, tempo, frequência cardíaca, esforço e notas. Quando importas um ficheiro do relógio, lemos o resumo e não guardamos o ficheiro nem o percurso.</p>
<h2>Quem vê</h2><p>Tu, o treinador que autorizaste e o responsável pela app, que gere a base de dados. Os dados não são vendidos nem usados para publicidade.</p>
<h2>Porque podemos</h2><p>Frequência cardíaca e esforço são dados de saúde. Só os tratamos com a autorização que dás ao criar a conta. Podes retirá-la no separador Conta, e o treinador deixa logo de ver.</p>
<h2>Onde estão e até quando</h2><p>Na Supabase (base de dados), na Vercel (alojamento) e, se o convite seguir por email, na Resend (envio). Ficam guardados até apagares a conta, no separador Conta: apaga tudo de imediato. As cópias de segurança destes serviços podem durar mais uns dias.</p>
<h2>Os teus direitos</h2><p>Podes ver, corrigir e apagar os teus dados na app, pedir uma cópia ao responsável e apresentar queixa à CNPD.</p><p><a href="/conta">Voltar</a></p>`);
}
