-- RPG Fichas · parte 9: código único, aparência livre e lanternas que dissipam a fumaça
-- Rode no Supabase depois do 008: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.

-- 1) Um código só: o da mesa. Quem é membro entra quando o mestre abre uma sessão.
create or replace function na_sessao(c uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select sou_mestre(c) or (sou_membro(c) and sessao_aberta(c) is not null);
$$;
drop function if exists entrar_sessao(text, text);

-- 2) O jogador muda a aparência do PRÓPRIO boneco (imagem ou modelo 3D) sem pedir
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
      if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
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
      if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'imagens'], imgs);
      d := jsonb_set(d, array['tokens', i::text, 'imagem'], coalesce(to_jsonb(img), 'null'::jsonb));
      d := jsonb_set(d, array['tokens', i::text, 'modelo'], 'null'::jsonb);
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

-- 3) Lanterna do próprio boneco (tipo nulo = guardar)
create or replace function lanterna_token(c uuid, t text, tipo text, ligada boolean) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; i int; tok jsonb;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  if tipo is not null and tipo not in ('tocha', 'lampiao', 'lanterna') then raise exception 'Lanterna inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'lanterna'],
        case when tipo is null then 'null'::jsonb else jsonb_build_object('tipo', tipo, 'ligada', coalesce(ligada, false)) end);
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

-- 4) A luz dissipa a fumaça: só se o mestre permitiu (fogLanterna), com a lanterna acesa e dentro do alcance
create or replace function revelar_nevoa(c uuid, t text, casas jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; tok jsonb; alc int;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  if jsonb_typeof(casas) <> 'array' or jsonb_array_length(casas) > 60 then raise exception 'Lista inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if coalesce((d->>'fogLanterna')::boolean, false) is not true then raise exception 'O mestre não permitiu revelar a fumaça'; end if;
  select x into tok from jsonb_array_elements(d->'tokens') x where x->>'id' = t;
  if tok is null then raise exception 'Boneco não encontrado'; end if;
  if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
  if coalesce((tok->'lanterna'->>'ligada')::boolean, false) is not true then raise exception 'A lanterna está apagada'; end if;
  alc := case tok->'lanterna'->>'tipo' when 'tocha' then 5 when 'lampiao' then 6 else 10 end;
  d := jsonb_set(d, '{nevoa}', coalesce((
    select jsonb_agg(n) from jsonb_array_elements_text(coalesce(d->'nevoa', '[]'::jsonb)) n
    where not (casas ? n
      and abs(split_part(n, ',', 1)::int - (tok->>'x')::int) <= alc
      and abs(split_part(n, ',', 2)::int - (tok->>'z')::int) <= alc)), '[]'::jsonb));
  update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
end $$;

notify pgrst, 'reload schema';
