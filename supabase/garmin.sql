-- Ligação dos atletas à Garmin. Cola no SQL Editor do Supabase e corre. Podes repetir sem perder dados.
alter table public.painel_feitos add column if not exists detalhe jsonb;
create table if not exists public.painel_garmin (
  conta_id uuid primary key references public.painel_contas (id) on delete cascade,
  garmin_id text not null unique,
  tokens text not null,                  -- cifrados: só a app os lê
  expira timestamptz not null,
  permissoes jsonb not null default '[]',
  ligado timestamptz not null default now()
);
create table if not exists public.painel_garmin_corridas (
  conta_id uuid not null references public.painel_contas (id) on delete cascade,
  atividade text not null,
  inicio bigint not null,
  dia date not null,
  km double precision not null,
  segundos int not null,
  fc smallint,
  aparelho text,
  detalhe jsonb,
  primary key (conta_id, atividade)
);
create index if not exists painel_garmin_corridas_dia on public.painel_garmin_corridas (conta_id, dia);
alter table public.painel_garmin enable row level security;
alter table public.painel_garmin_corridas enable row level security;
revoke all on public.painel_garmin, public.painel_garmin_corridas from anon, authenticated;
grant select, insert, update, delete on public.painel_garmin, public.painel_garmin_corridas to service_role;
