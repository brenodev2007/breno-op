-- RPG Fichas · parte 11: tirar e pôr o próprio personagem, deitar, permissão entre jogadores e código mais tolerante
-- Rode no Supabase depois do 010: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.

-- versões antigas, com regras mais fracas, não podem ficar para trás
drop function if exists mover_token(uuid, text, int, int);
drop function if exists entrar_tabuleiro(uuid, uuid);

-- 1) Entrar com o código: aceita maiúsculas, espaços e confusões de leitura (o código só tem 0-9 e a-f)
create or replace function entrar_campanha(cod text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid; k text := translate(regexp_replace(lower(coalesce(cod, '')), '[^a-z0-9]', '', 'g'), 'oil', '011');
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para usar o código'; end if;
  select id into cid from campanhas where codigo = lower(trim(cod));
  if cid is null then select id into cid from campanhas where codigo = k; end if;
  if cid is null then raise exception 'Código inválido'; end if;
  insert into membros (campanha_id, usuario_id, papel) values (cid, auth.uid(), 'jogador') on conflict do nothing;
  return cid;
end $$;

-- 2) Permissão para mover um boneco: se ele é de outro jogador, quem responde é esse jogador (o mestre, só pelos NPCs)
alter table pedidos_mesa add column if not exists dono uuid;
alter table pedidos_mesa add column if not exists respondido_por uuid;

create or replace function dono_do_token(c uuid, t text) returns uuid
language sql security definer stable set search_path = public as $$
  select nullif(x->>'dono', '')::uuid from tabuleiros b, jsonb_array_elements(coalesce(b.dados->'tokens', '[]'::jsonb)) x
  where b.campanha_id = c and x->>'id' = t limit 1;
$$;
revoke execute on function dono_do_token(uuid, text) from public, anon, authenticated;

create or replace function pedido_preparar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.dono := case when new.tipo = 'boneco' then dono_do_token(new.campanha_id, new.token) end;
    new.respondido_por := null;
  else -- responder só muda o estado
    new.id := old.id; new.campanha_id := old.campanha_id; new.sessao_id := old.sessao_id; new.usuario_id := old.usuario_id;
    new.nome := old.nome; new.tipo := old.tipo; new.token := old.token; new.alvo := old.alvo; new.dono := old.dono; new.criado_em := old.criado_em;
    new.respondido_por := auth.uid();
  end if;
  return new;
end $$;
drop trigger if exists pedidos_preparar on pedidos_mesa;
create trigger pedidos_preparar before insert or update on pedidos_mesa for each row execute function pedido_preparar();

drop policy if exists "pedidos: ver" on pedidos_mesa;
create policy "pedidos: ver" on pedidos_mesa for select
  using (usuario_id = auth.uid() or dono = auth.uid() or sou_mestre(campanha_id));
drop policy if exists "pedidos: mestre responde" on pedidos_mesa;
drop policy if exists "pedidos: responder" on pedidos_mesa;
create policy "pedidos: responder" on pedidos_mesa for update
  using ((dono = auth.uid() and sou_membro(campanha_id)) or (dono is null and sou_mestre(campanha_id)))
  with check ((dono = auth.uid() and sou_membro(campanha_id)) or (dono is null and sou_mestre(campanha_id)));

create or replace function tem_permissao(c uuid, tp text, tk text default null) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from pedidos_mesa p
    where p.campanha_id = c and p.usuario_id = auth.uid() and p.sessao_id = sessao_aberta(c)
      and p.estado = 'aceito' and p.tipo = tp
      and (tp <> 'boneco' or (p.token = tk and (dono_do_token(c, tk) is null or p.respondido_por = dono_do_token(c, tk)))));
$$;

-- 3) O jogador tira o PRÓPRIO personagem do mapa (e volta com entrar_tabuleiro)
create or replace function sair_tabuleiro(c uuid, t text) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  select x into tok from jsonb_array_elements(coalesce(d->'tokens', '[]'::jsonb)) x where x->>'id' = t;
  if tok is null then return; end if;
  if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
  d := jsonb_set(d, '{tokens}', coalesce((
    select jsonb_agg(x order by o) from jsonb_array_elements(d->'tokens') with ordinality a(x, o) where x->>'id' <> t), '[]'::jsonb));
  update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
end $$;

-- 4) Deitar ou levantar o próprio boneco
create or replace function deitar_token(c uuid, t text, deitado boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; i int; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
      update tabuleiros set dados = jsonb_set(d, array['tokens', i::text, 'deitado'], to_jsonb(coalesce(deitado, false))), atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

notify pgrst, 'reload schema';
