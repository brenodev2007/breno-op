-- RPG Fichas · parte 8: sessões com código e permissões do jogador na mesa
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.
-- ATENÇÃO: depois disto, o jogador só vê o tabuleiro com uma sessão ABERTA e o código dela.
-- Requer as partes 1 a 7.

create table if not exists sessoes_mesa (
  campanha_id uuid not null references campanhas on delete cascade,
  id text not null,
  numero int not null default 1,
  titulo text not null default '',
  codigo text not null default substr(md5(gen_random_uuid()::text), 1, 6),
  aberta boolean not null default false,
  primary key (campanha_id, id)
);
create unique index if not exists sessoes_mesa_uma_aberta on sessoes_mesa (campanha_id) where aberta;

create table if not exists sessao_presentes (
  campanha_id uuid not null,
  sessao_id text not null,
  usuario_id uuid not null references auth.users on delete cascade,
  primary key (campanha_id, sessao_id, usuario_id),
  foreign key (campanha_id, sessao_id) references sessoes_mesa (campanha_id, id) on delete cascade
);

create table if not exists pedidos_mesa (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null,
  sessao_id text not null,
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null default 'Jogador' check (length(nome) <= 80),
  tipo text not null check (tipo in ('boneco', 'aparencia', 'ping')),
  token text check (length(token) <= 60),
  alvo text check (length(alvo) <= 80),
  estado text not null default 'pendente' check (estado in ('pendente', 'aceito', 'negado')),
  criado_em timestamptz not null default now(),
  foreign key (campanha_id, sessao_id) references sessoes_mesa (campanha_id, id) on delete cascade
);

alter table sessoes_mesa enable row level security;
alter table sessao_presentes enable row level security; -- sem políticas: só as funções abaixo mexem
alter table pedidos_mesa enable row level security;

create or replace function sessao_aberta(c uuid) returns text
language sql security definer stable set search_path = public as $$
  select id from sessoes_mesa where campanha_id = c and aberta limit 1;
$$;

create or replace function na_sessao(c uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select sou_mestre(c) or (sou_membro(c) and exists (
    select 1 from sessao_presentes p
    where p.campanha_id = c and p.usuario_id = auth.uid() and p.sessao_id = sessao_aberta(c)));
$$;

create or replace function tem_permissao(c uuid, tp text, tk text default null) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from pedidos_mesa
    where campanha_id = c and usuario_id = auth.uid() and sessao_id = sessao_aberta(c)
      and estado = 'aceito' and tipo = tp and (tp <> 'boneco' or token = tk));
$$;

drop policy if exists "sessões: só o mestre" on sessoes_mesa;
create policy "sessões: só o mestre" on sessoes_mesa for all
  using (sou_mestre(campanha_id)) with check (sou_mestre(campanha_id));

drop policy if exists "pedidos: ver" on pedidos_mesa;
drop policy if exists "pedidos: pedir" on pedidos_mesa;
drop policy if exists "pedidos: mestre responde" on pedidos_mesa;
drop policy if exists "pedidos: mestre apaga" on pedidos_mesa;
create policy "pedidos: ver" on pedidos_mesa for select
  using (usuario_id = auth.uid() or sou_mestre(campanha_id));
create policy "pedidos: pedir" on pedidos_mesa for insert
  with check (usuario_id = auth.uid() and estado = 'pendente' and na_sessao(campanha_id) and sessao_id = sessao_aberta(campanha_id));
create policy "pedidos: mestre responde" on pedidos_mesa for update
  using (sou_mestre(campanha_id)) with check (sou_mestre(campanha_id));
create policy "pedidos: mestre apaga" on pedidos_mesa for delete
  using (sou_mestre(campanha_id));

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pedidos_mesa') then
    alter publication supabase_realtime add table pedidos_mesa;
  end if;
end $$;

-- o tabuleiro só aparece para quem está na sessão aberta
drop policy if exists "tabuleiro: membros veem" on tabuleiros;
create policy "tabuleiro: membros veem" on tabuleiros for select using (na_sessao(campanha_id));

-- Mestre abre uma sessão (fecha a anterior) e recebe o código.
-- novo = troca o código e tira quem já tinha entrado.
create or replace function abrir_sessao(c uuid, sid text, num int, tit text, novo boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare cod text;
begin
  if not sou_mestre(c) then raise exception 'Só o mestre pode fazer isso'; end if;
  update sessoes_mesa set aberta = false where campanha_id = c and aberta and id <> sid;
  insert into sessoes_mesa (campanha_id, id, numero, titulo, aberta) values (c, sid, num, coalesce(tit, ''), true)
    on conflict (campanha_id, id) do update set aberta = true, numero = excluded.numero, titulo = excluded.titulo;
  if novo then
    delete from sessao_presentes where campanha_id = c and sessao_id = sid;
    update sessoes_mesa set codigo = substr(md5(gen_random_uuid()::text), 1, 6) where campanha_id = c and id = sid;
  end if;
  select codigo into cod from sessoes_mesa where campanha_id = c and id = sid;
  return cod;
end $$;

-- Jogador entra com os dois códigos: o da mesa e o da sessão aberta
create or replace function entrar_sessao(cod_mesa text, cod_sessao text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid; sid text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
  select k.id, s.id into cid, sid
    from campanhas k join sessoes_mesa s on s.campanha_id = k.id
    where k.codigo = lower(trim(cod_mesa)) and s.codigo = lower(trim(cod_sessao)) and s.aberta;
  if cid is null then raise exception 'Código da mesa ou da sessão inválido, ou a sessão ainda não foi aberta'; end if;
  insert into membros (campanha_id, usuario_id, papel) values (cid, auth.uid(), 'jogador') on conflict do nothing;
  insert into sessao_presentes (campanha_id, sessao_id, usuario_id) values (cid, sid, auth.uid()) on conflict do nothing;
  return cid;
end $$;

-- O que o jogador pode saber da sessão (nunca o código)
create or replace function minha_sessao(c uuid) returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare s record;
begin
  if not sou_membro(c) then return jsonb_build_object('dentro', false); end if;
  select id, numero, titulo into s from sessoes_mesa where campanha_id = c and aberta;
  return jsonb_build_object('dentro', na_sessao(c), 'id', s.id, 'numero', s.numero, 'titulo', s.titulo);
end $$;

-- ---- ações do jogador: exigem estar na sessão (e permissão para o que não é o próprio boneco) ----
create or replace function mover_token(c uuid, t text, nx int, nz int, nolhar double precision default null) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; i int; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  if nx < 0 or nz < 0 or nx >= coalesce((d->>'cols')::int, 40) or nz >= coalesce((d->>'rows')::int, 28) then raise exception 'Fora do mapa'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      -- coalesce: NPC não tem dono (null) e não pode passar como permitido
      if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false) or tem_permissao(c, 'boneco', t)) then raise exception 'Esse boneco não é seu'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'x'], to_jsonb(nx));
      d := jsonb_set(d, array['tokens', i::text, 'z'], to_jsonb(nz));
      if nolhar is not null then d := jsonb_set(d, array['tokens', i::text, 'olhar'], to_jsonb(nolhar)); end if;
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

create or replace function visual_token(c uuid, t text, img text, mdl text) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; i int; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or (coalesce(tok->>'dono' = auth.uid()::text, false) and tem_permissao(c, 'aparencia'))) then raise exception 'Peça permissão ao mestre para mudar a aparência'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'imagem'], coalesce(to_jsonb(img), 'null'::jsonb));
      d := jsonb_set(d, array['tokens', i::text, 'modelo'], coalesce(to_jsonb(mdl), 'null'::jsonb));
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

create or replace function imagens_token(c uuid, t text, imgs jsonb, img text) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; i int; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  if jsonb_typeof(imgs) <> 'array' or jsonb_array_length(imgs) > 30 then raise exception 'Lista de imagens inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or (coalesce(tok->>'dono' = auth.uid()::text, false) and tem_permissao(c, 'aparencia'))) then raise exception 'Peça permissão ao mestre para mudar a aparência'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'imagens'], imgs);
      d := jsonb_set(d, array['tokens', i::text, 'imagem'], coalesce(to_jsonb(img), 'null'::jsonb));
      d := jsonb_set(d, array['tokens', i::text, 'modelo'], 'null'::jsonb);
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

create or replace function entrar_tabuleiro(c uuid, p uuid, nx int default null, nz int default null, imgs jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; f record; n int; pvmax int; pvatual int; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  select id, dono_id, dados into f from personagens where id = p and campanha_id = c;
  if f.id is null or f.dono_id <> auth.uid() then raise exception 'Essa ficha não é sua ou não está nesta campanha'; end if;
  if imgs is not null and (jsonb_typeof(imgs) <> 'array' or jsonb_array_length(imgs) > 30) then raise exception 'Lista de imagens inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then d := '{"cols":40,"rows":28,"vMapa":2,"mapa":null,"tokens":[]}'::jsonb; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(d->'tokens', '[]'::jsonb)) t where t->>'ref' = p::text) then return; end if;
  n := coalesce(jsonb_array_length(d->'tokens'), 0);
  pvmax := coalesce(nullif(f.dados->>'pv', '')::int, 0);
  pvatual := coalesce(nullif(f.dados->'estado'->>'pv', '')::int, pvmax);
  tok := jsonb_build_object(
    'id', 'tk' || substr(md5(random()::text), 1, 10), 'ref', p, 'dono', auth.uid(),
    'nome', coalesce(nullif(f.dados->>'nome', ''), 'PJ'), 'tipo', 'pj',
    'cor', (array['#2f5d7c','#3f6b51','#6b4f8a','#a8752f','#2e6f6b'])[1 + n % 5],
    'altura', 1, 'pele', n % 5, 'pv', pvatual, 'pvMax', pvmax,
    'x', greatest(0, least(coalesce(nx, 1 + (n % 6)), coalesce((d->>'cols')::int, 40) - 1)),
    'z', greatest(0, least(coalesce(nz, 1), coalesce((d->>'rows')::int, 28) - 1)), 'olhar', 0);
  if imgs is not null and jsonb_array_length(imgs) > 0 then
    tok := tok || jsonb_build_object('imagens', imgs, 'imagem', imgs->0);
  end if;
  d := jsonb_set(d, '{tokens}', coalesce(d->'tokens', '[]'::jsonb) || jsonb_build_array(tok));
  insert into tabuleiros (campanha_id, dados) values (c, d)
    on conflict (campanha_id) do update set dados = excluded.dados, atualizado_em = now();
end $$;

notify pgrst, 'reload schema';
