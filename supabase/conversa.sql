-- Conversa sobre cada treino e treinos guardados do treinador. Cola no SQL Editor do Supabase e corre. Podes repetir sem perder dados.
create table if not exists public.painel_comentarios (
  id bigint generated always as identity primary key,
  atleta_id uuid not null references public.painel_contas (id) on delete cascade,
  treinador_id uuid references public.painel_contas (id) on delete set null,
  dia date not null,
  de text not null check (de in ('treinador', 'atleta')),
  texto text not null,
  lido boolean not null default false,
  em timestamptz not null default now()
);
create index if not exists painel_comentarios_dia on public.painel_comentarios (atleta_id, dia);
create table if not exists public.painel_biblioteca (
  id uuid primary key default gen_random_uuid(),
  treinador_id uuid not null references public.painel_contas (id) on delete cascade,
  treino jsonb not null,
  ritmos jsonb,                          -- ritmos do atleta para quem foi escrito, para adaptar a outro
  criado timestamptz not null default now()
);
create index if not exists painel_biblioteca_treinador on public.painel_biblioteca (treinador_id);
alter table public.painel_comentarios enable row level security;
alter table public.painel_biblioteca enable row level security;
revoke all on public.painel_comentarios, public.painel_biblioteca from anon, authenticated;
grant select, insert, update, delete on public.painel_comentarios, public.painel_biblioteca to service_role;
