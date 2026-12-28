-- Cola no SQL Editor do Supabase e corre uma vez.
create table if not exists public.dias (
  data date primary key,
  hrv smallint,
  fc_repouso smallint,
  sono real,                         -- horas
  atualizado timestamptz not null default now()
);
create table if not exists public.atividades (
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
create index if not exists atividades_data on public.atividades (data);
create table if not exists public.estado (
  chave text primary key,
  valor jsonb not null,
  atualizado timestamptz not null default now()
);
-- Sem políticas: só o servidor, com a chave secreta, lê e escreve.
alter table public.dias enable row level security;
alter table public.atividades enable row level security;
alter table public.estado enable row level security;
grant select, insert, update, delete on public.dias, public.atividades, public.estado to service_role;
