-- Cola no SQL Editor do Supabase e corre uma vez.
-- O prefixo painel_ permite usar um projeto que já tenha outra app: não toca em mais nenhuma tabela.
create table if not exists public.painel_dias (
  data date primary key,
  hrv smallint,
  fc_repouso smallint,
  sono real,                         -- horas
  atualizado timestamptz not null default now()
);
create table if not exists public.painel_atividades (
  id bigint primary key,
  data date not null,
  inicio text not null,              -- hora local
  nome text,
  tipo text,
  corrida boolean not null default false,
  km real not null default 0,
  minutos real not null default 0,
  fc_media real,
  atualizado timestamptz not null default now()
);
create index if not exists painel_atividades_data on public.painel_atividades (data);
create table if not exists public.painel_estado (
  chave text primary key,
  valor jsonb not null,
  atualizado timestamptz not null default now()
);
-- Sem políticas: só o servidor, com a chave secreta, lê e escreve.
alter table public.painel_dias enable row level security;
alter table public.painel_atividades enable row level security;
alter table public.painel_estado enable row level security;
revoke all on public.painel_dias, public.painel_atividades, public.painel_estado from anon, authenticated;
grant select, insert, update, delete on public.painel_dias, public.painel_atividades, public.painel_estado to service_role;
