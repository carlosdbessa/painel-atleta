-- Contas de treinador e atleta. Cola no SQL Editor do Supabase e corre. Podes repetir sem perder dados.
-- Só cria tabelas com o prefixo painel_: não toca em mais nenhuma, nem usa as contas (auth) do projeto.
create table if not exists public.painel_contas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('treinador', 'atleta')),
  nome text not null,
  email text not null unique,
  hash text not null,
  versao int not null default 1,        -- sobe quando a password muda, para terminar as sessões
  treinador_id uuid references public.painel_contas (id) on delete set null,
  objetivo text,
  prova text,
  prova_data date,
  ritmos jsonb,                          -- { f0, f1, li } em segundos por km
  autorizou timestamptz,                 -- quando o atleta aceitou partilhar os treinos
  criado timestamptz not null default now()
);
create index if not exists painel_contas_treinador on public.painel_contas (treinador_id);
create table if not exists public.painel_convites (
  id text primary key,                   -- resumo do código: o código só existe no link
  tipo text not null check (tipo in ('treinador', 'atleta', 'repor')),
  nome text not null,
  email text not null,
  treinador_id uuid references public.painel_contas (id) on delete cascade,
  conta_id uuid references public.painel_contas (id) on delete cascade,
  expira timestamptz not null,
  usado timestamptz
);
create table if not exists public.painel_planos (
  atleta_id uuid not null references public.painel_contas (id) on delete cascade,
  dia date not null,
  treino jsonb not null,
  primary key (atleta_id, dia)
);
create table if not exists public.painel_feitos (
  atleta_id uuid not null references public.painel_contas (id) on delete cascade,
  dia date not null,
  km real not null,
  segundos int not null,
  fc smallint,
  esforco smallint,
  nota text,
  primary key (atleta_id, dia)
);
-- Voltas e quilómetros lidos do ficheiro do relógio, sem o percurso.
alter table public.painel_feitos add column if not exists detalhe jsonb;
create table if not exists public.painel_tentativas (
  id bigint generated always as identity primary key,
  chave text not null,
  em timestamptz not null default now()
);
create index if not exists painel_tentativas_chave on public.painel_tentativas (chave, em);
-- Sem políticas: só o servidor, com a chave secreta, lê e escreve.
alter table public.painel_contas enable row level security;
alter table public.painel_convites enable row level security;
alter table public.painel_planos enable row level security;
alter table public.painel_feitos enable row level security;
alter table public.painel_tentativas enable row level security;
revoke all on public.painel_contas, public.painel_convites, public.painel_planos, public.painel_feitos, public.painel_tentativas from anon, authenticated;
grant select, insert, update, delete on public.painel_contas, public.painel_convites, public.painel_planos, public.painel_feitos, public.painel_tentativas to service_role;
