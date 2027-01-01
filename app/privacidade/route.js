import { CONTACTO, pagina } from '@/lib/paginas';

export const dynamic = 'force-static';

export function GET() {
  return pagina('Os teus dados', `<p><a href="/privacy">English</a></p><h1>Os teus dados</h1><p>running.carlosbessa.pt é uma app de treino em fase de testes. O responsável pelos dados é Carlos Bessa, Porto, Portugal: <a href="mailto:${CONTACTO}">${CONTACTO}</a>.</p>
<h2>O que guardamos</h2><p>Nome, email, password cifrada, objetivo, prova, plano de treino e os treinos que registas: distância, tempo, frequência cardíaca, esforço e notas. Quando importas um ficheiro do relógio, guardamos os tempos por quilómetro e por volta, mas não o ficheiro nem o percurso.</p>
<h2>Garmin</h2><p>Ligar a Garmin é opcional e faz-se na página da própria Garmin, com a tua autorização. Depois disso, recebemos as tuas corridas novas: data, distância, tempo, frequência cardíaca, voltas e modelo do relógio. O percurso não fica guardado. Se o autorizares, também pomos no teu calendário do Garmin Connect os treinos que o treinador marcou para os próximos 7 dias. Para já, não recolhemos sono nem outros dados de saúde da Garmin. Os dados servem apenas para te mostrar o treino, a ti e ao teu treinador. A tua password da Garmin nunca passa por nós, e as chaves de acesso que a Garmin nos dá ficam cifradas. Podes desligar quando quiseres no separador Conta: deixamos logo de receber dados e retiramos o nosso acesso na Garmin. Os treinos já recebidos ficam na tua conta até os apagares.</p>
<h2>Quem vê</h2><p>Tu, o treinador que autorizaste e o responsável pela app, que gere a base de dados. Os dados não são vendidos, não são usados para publicidade e não são enviados a serviços de inteligência artificial.</p>
<h2>Porque podemos</h2><p>Frequência cardíaca, sono e esforço são dados de saúde. Só os tratamos com a autorização que dás. Podes retirá-la no separador Conta, e o treinador deixa logo de ver.</p>
<h2>Onde estão e até quando</h2><p>Na Supabase (base de dados, na Irlanda), na Vercel (alojamento) e, se o convite seguir por email, na Resend (envio). Alguns destes serviços são empresas dos Estados Unidos. Os dados ficam guardados até apagares a conta, no separador Conta: apaga tudo de imediato. As cópias de segurança destes serviços podem durar mais uns dias.</p>
<h2>Os teus direitos</h2><p>Podes ver, corrigir e apagar os teus dados na app, pedir uma cópia por email e apresentar queixa à CNPD.</p><p>Atualizado a 01/01/2027. <a href="/conta">Entrar</a></p>`);
}
