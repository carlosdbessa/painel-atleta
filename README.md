# Painel do atleta

Next.js no Vercel, base de dados no Supabase, dados da API pessoal da Garmin (só leitura, só os teus).

## Pôr no ar

1. **Supabase**: cria um projeto novo (região UE) ou usa um que já tenhas. As tabelas começam por `painel_` e não mexem nas outras. Em SQL Editor, cola e corre `supabase/schema.sql`.
   Em Settings > API Keys, copia o URL do projeto e uma chave secreta (`sb_secret_...`).
2. **GitHub**: cria um repositório **privado** `painel-atleta` e, nesta pasta:

   ```bash
   git init && git add . && git commit -m "Painel do atleta"
   git branch -M main
   git remote add origin https://github.com/O_TEU_UTILIZADOR/painel-atleta.git
   git push -u origin main
   ```

3. **Vercel**: Add New > Project, importa o repositório e preenche as variáveis antes do primeiro deploy:

   | Variável | Valor |
   | --- | --- |
   | `GARMIN_API_KEY` | a chave criada em connect.garmin.com/app/settings/personalApiToken |
   | `SUPABASE_URL` | o URL do projeto |
   | `SUPABASE_SECRET_KEY` | a chave secreta |
   | `APP_PASSWORD` | a password do painel, com 12 caracteres ou mais |
   | `CRON_SECRET` | texto aleatório: `openssl rand -hex 32` |

4. Abre o endereço do Vercel e entra. A primeira vez vai buscar um ano de dados.

## Instalar no telemóvel

- **iPhone**: abre o endereço no Safari, Partilhar > Adicionar ao ecrã principal. Entra outra vez com a password na primeira abertura.
- **Android**: no Chrome, menu > Adicionar ao ecrã principal.
- **Mac**: no Safari, Ficheiro > Adicionar à Dock.

## Como funciona

- Atualiza todas as manhãs (`vercel.json`, 7h UTC) e sempre que abres o painel com dados de há mais de 30 minutos.
- Cada atualização repete os últimos 7 dias, porque a Garmin ainda os pode corrigir.
- A carga é calculada ao abrir. Se mudares a FC máxima, todo o histórico é recalculado.
- O mapa e os ritmos de cada corrida ficam guardados na primeira vez que a abres.
- A origem da FC (banda ou pulso) vem do mesmo ficheiro e é registada para as corridas novas.
- O fundo do mapa vem do OpenStreetMap, que vê a zona pedida e o teu IP, mas não o percurso.
- As tabelas têm RLS sem políticas: só o servidor lhes acede.
- A chave da Garmin dura no máximo um ano. Quando expirar, troca `GARMIN_API_KEY` no Vercel e faz Redeploy.

## Correr no Mac

```bash
cp .env.example .env.local   # preenche os valores
npm install
npm run dev
```

## Onde mexer

- `public/`: ícones e manifesto da app instalada
- `conteudo/painel.html`: o aspeto e o cálculo da prontidão
- `ferramentas/gerar_plano.py`: o plano de treino. Muda-o lá e corre o ficheiro para refazer `conteudo/plano.json`
- Objetivo de peso: `P0` e `P1` em `conteudo/painel.html`
- `lib/garmin.js`: o que se lê da Garmin
- `lib/fit.js`: os ritmos por quilómetro e o percurso, lidos do ficheiro do relógio
- `lib/dados.js`: o cálculo da carga
- `lib/sync.js`: a atualização

## Painel do treinador (demonstração)

`/treinador` mostra como seria a versão para treinadores, atrás da mesma password. Os atletas são inventados e as alterações ficam só no aparelho (localStorage). Não lê a base de dados nem a Garmin.

## Contas de treinador e atleta

1. No SQL Editor do Supabase, corre uma vez o `supabase/contas.sql`.
2. No teu painel, em Definições, cria o convite de um treinador. O treinador convida os atletas por email.
3. Entram todos em `/conta`. Não há registo aberto: só com convite (14 dias, uma utilização).

Variáveis opcionais no Vercel (sem elas, a app mostra o link do convite para enviares à mão):

- `RESEND_API_KEY` e `EMAIL_DE` (ex.: `Treino <treino@carlosbessa.pt>`): enviam os convites por email. O domínio tem de estar verificado no Resend.
- `CONTACTO_EMAIL`: muda o contacto que aparece em `/privacidade`, `/privacy` e `/about` (por omissão, o que está em `lib/paginas.js`).

As contas não têm ligação à tua Garmin nem ao painel pessoal. Os atletas registam os treinos à mão, com o ficheiro .fit/.zip do relógio, ou ligam a conta Garmin.

### Limites dos treinadores

Corre o `supabase/treinadores.sql`. No teu painel, em Definições > Contas de treinador, escolhes o acesso ao convidar (teste de 15 dias com 5 atletas, ou oferta sem limites) e mudas depois o máximo e o prazo. Vazio é sem limite. Quando o prazo acaba, o treinador continua a ver tudo, mas não marca treinos nem convida. As regras estão em `lib/limites.js`.

### Conversa e treinos guardados

Corre o `supabase/conversa.sql`. Sem ele, a app funciona na mesma, mas sem a conversa sobre cada treino e sem os treinos guardados do treinador.

### Garmin dos atletas

1. Corre o `supabase/garmin.sql` no SQL Editor.
2. No Vercel, cria `GARMIN_CLIENT_ID` e `GARMIN_CLIENT_SECRET` (tipo Secret), com as chaves do portal da Garmin, e publica de novo.
3. No teu painel, em Definições > Garmin dos atletas, copia o endereço secreto e cola-o nas ferramentas da Garmin, em Activities, Activity Details, Activity Files, Deregistrations e User Permissions.

4. Para o plano seguir para o relógio, corre também o `supabase/garmin-plano.sql`. Seguem os próximos 7 dias, quando o treinador muda o plano e todas as manhãs (`lib/garminPlano.js`).

O código da ligação está em `lib/garminContas.js`. Os tokens ficam cifrados com uma chave que depende do `CRON_SECRET`: se o mudares, os atletas têm de voltar a ligar e o endereço secreto muda.
