-- Envio do plano para o relógio. Corre depois do garmin.sql. Podes repetir sem perder dados.
alter table public.painel_garmin add column if not exists enviar_ate timestamptz not null default '2000-01-01';
alter table public.painel_garmin add column if not exists plano_aviso text;
create table if not exists public.painel_garmin_treinos (
  conta_id uuid not null references public.painel_garmin (conta_id) on delete cascade,
  dia date not null,
  impressao text not null,
  treino_id text not null,
  primary key (conta_id, dia)
);
alter table public.painel_garmin_treinos enable row level security;
revoke all on public.painel_garmin_treinos from anon, authenticated;
grant select, insert, update, delete on public.painel_garmin_treinos to service_role;
