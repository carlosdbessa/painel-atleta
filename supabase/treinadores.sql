-- Limites de cada treinador. Cola no SQL Editor do Supabase e corre. Podes repetir sem perder dados.
-- Vazio quer dizer sem limite: os treinadores que já existem ficam com atletas ilimitados e sem prazo.
alter table public.painel_contas add column if not exists max_atletas int;
alter table public.painel_contas add column if not exists valido_ate date;
alter table public.painel_convites add column if not exists teste boolean not null default false;
