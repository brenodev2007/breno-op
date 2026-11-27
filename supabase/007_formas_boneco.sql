-- RPG Fichas · parte 7: o jogador arrasta o próprio personagem para o tabuleiro e troca as formas (imagens) dele
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.

-- Entrar no tabuleiro numa casa escolhida (nx/nz) e já com as formas (imgs = array de links).
-- Sem os parâmetros novos funciona como antes.
drop function if exists entrar_tabuleiro(uuid, uuid);
create or replace function entrar_tabuleiro(c uuid, p uuid, nx int default null, nz int default null, imgs jsonb default null) returns void
language plpgsql security definer as $$
declare d jsonb; f record; n int; pvmax int; pvatual int; tok jsonb;
begin
  if not sou_membro(c) then raise exception 'Você não está nesta campanha'; end if;
  select id, dono_id, dados into f from personagens where id = p and campanha_id = c;
  if f.id is null or f.dono_id <> auth.uid() then raise exception 'Essa ficha não é sua ou não está nesta campanha'; end if;
  if imgs is not null and (jsonb_typeof(imgs) <> 'array' or jsonb_array_length(imgs) > 30) then raise exception 'Lista de imagens inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then d := '{"cols":20,"rows":14,"mapa":null,"tokens":[]}'::jsonb; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(d->'tokens', '[]'::jsonb)) t where t->>'ref' = p::text) then return; end if;
  n := coalesce(jsonb_array_length(d->'tokens'), 0);
  pvmax := coalesce(nullif(f.dados->>'pv', '')::int, 0);
  pvatual := coalesce(nullif(f.dados->'estado'->>'pv', '')::int, pvmax);
  tok := jsonb_build_object(
    'id', 'tk' || substr(md5(random()::text), 1, 10), 'ref', p, 'dono', auth.uid(),
    'nome', coalesce(nullif(f.dados->>'nome', ''), 'PJ'), 'tipo', 'pj',
    'cor', (array['#2f5d7c','#3f6b51','#6b4f8a','#a8752f','#2e6f6b'])[1 + n % 5],
    'altura', 1, 'pele', n % 5, 'pv', pvatual, 'pvMax', pvmax,
    'x', coalesce(nx, 1 + (n % 6)), 'z', coalesce(nz, 1), 'olhar', 0);
  if imgs is not null and jsonb_array_length(imgs) > 0 then
    tok := tok || jsonb_build_object('imagens', imgs, 'imagem', imgs->0);
  end if;
  d := jsonb_set(d, '{tokens}', coalesce(d->'tokens', '[]'::jsonb) || jsonb_build_array(tok));
  insert into tabuleiros (campanha_id, dados) values (c, d)
    on conflict (campanha_id) do update set dados = excluded.dados, atualizado_em = now();
end $$;

-- Formas do boneco: lista de imagens + a que está em uso. Dono do boneco ou mestre.
create or replace function imagens_token(c uuid, t text, imgs jsonb, img text) returns void
language plpgsql security definer as $$
declare d jsonb; i int; tok jsonb;
begin
  if not sou_membro(c) then raise exception 'Você não está nesta campanha'; end if;
  if jsonb_typeof(imgs) <> 'array' or jsonb_array_length(imgs) > 30 then raise exception 'Lista de imagens inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or tok->>'dono' = auth.uid()::text) then raise exception 'Esse boneco não é seu'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'imagens'], imgs);
      d := jsonb_set(d, array['tokens', i::text, 'imagem'], coalesce(to_jsonb(img), 'null'::jsonb));
      d := jsonb_set(d, array['tokens', i::text, 'modelo'], 'null'::jsonb);
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

notify pgrst, 'reload schema';
