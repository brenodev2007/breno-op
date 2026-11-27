-- RPG Fichas · parte 5 (branch grid-3d): tabuleiro de batalha 3D por campanha
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.
-- Pode rodar quantas vezes precisar: tudo aqui é "criar se não existir / substituir".

create table if not exists tabuleiros (
  campanha_id uuid primary key references campanhas on delete cascade,
  dados jsonb not null default '{}',
  atualizado_em timestamptz default now()
);
alter table tabuleiros enable row level security;
drop policy if exists "tabuleiro: membros veem" on tabuleiros;
drop policy if exists "tabuleiro: mestre cria" on tabuleiros;
drop policy if exists "tabuleiro: mestre edita" on tabuleiros;
drop policy if exists "tabuleiro: mestre apaga" on tabuleiros;
create policy "tabuleiro: membros veem" on tabuleiros for select using (sou_membro(campanha_id));
create policy "tabuleiro: mestre cria" on tabuleiros for insert with check (sou_mestre(campanha_id));
create policy "tabuleiro: mestre edita" on tabuleiros for update using (sou_mestre(campanha_id));
create policy "tabuleiro: mestre apaga" on tabuleiros for delete using (sou_mestre(campanha_id));
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'tabuleiros') then
    alter publication supabase_realtime add table tabuleiros;
  end if;
end $$;

-- Jogador move só o próprio boneco (o mestre move qualquer um)
create or replace function mover_token(c uuid, t text, nx int, nz int) returns void
language plpgsql security definer as $$
declare d jsonb; i int; tok jsonb;
begin
  if not sou_membro(c) then raise exception 'Você não está nesta campanha'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or tok->>'dono' = auth.uid()::text) then raise exception 'Esse boneco não é seu'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'x'], to_jsonb(nx));
      d := jsonb_set(d, array['tokens', i::text, 'z'], to_jsonb(nz));
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

-- Mapas 3D (.glb) no mesmo bucket de imagens, até 50 MB
update storage.buckets
  set file_size_limit = 52428800,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'model/gltf-binary', 'application/octet-stream']
  where id = 'imagens';

-- Jogador coloca o PRÓPRIO personagem no tabuleiro (se ainda não estiver)
create or replace function entrar_tabuleiro(c uuid, p uuid) returns void
language plpgsql security definer as $$
declare d jsonb; f record; n int; pvmax int; pvatual int;
begin
  if not sou_membro(c) then raise exception 'Você não está nesta campanha'; end if;
  select id, dono_id, dados into f from personagens where id = p and campanha_id = c;
  if f.id is null or f.dono_id <> auth.uid() then raise exception 'Essa ficha não é sua ou não está nesta campanha'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then d := '{"cols":20,"rows":14,"mapa":null,"tokens":[]}'::jsonb; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(d->'tokens', '[]'::jsonb)) t where t->>'ref' = p::text) then return; end if;
  n := coalesce(jsonb_array_length(d->'tokens'), 0);
  pvmax := coalesce(nullif(f.dados->>'pv', '')::int, 0);
  pvatual := coalesce(nullif(f.dados->'estado'->>'pv', '')::int, pvmax);
  d := jsonb_set(d, '{tokens}', coalesce(d->'tokens', '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'id', 'tk' || substr(md5(random()::text), 1, 10), 'ref', p, 'dono', auth.uid(),
    'nome', coalesce(nullif(f.dados->>'nome', ''), 'PJ'), 'tipo', 'pj',
    'cor', (array['#2f5d7c','#3f6b51','#6b4f8a','#a8752f','#2e6f6b'])[1 + n % 5],
    'altura', 1, 'pele', n % 5, 'pv', pvatual, 'pvMax', pvmax,
    'x', 1 + (n % 6), 'z', 1, 'olhar', 0)));
  insert into tabuleiros (campanha_id, dados) values (c, d)
    on conflict (campanha_id) do update set dados = excluded.dados, atualizado_em = now();
end $$;

-- Aparência do boneco: imagem (token recortado) ou modelo 3D. Dono do boneco ou mestre.
create or replace function visual_token(c uuid, t text, img text, mdl text) returns void
language plpgsql security definer as $$
declare d jsonb; i int; tok jsonb;
begin
  if not sou_membro(c) then raise exception 'Você não está nesta campanha'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if d is null then raise exception 'Tabuleiro não existe'; end if;
  for i in 0 .. coalesce(jsonb_array_length(d->'tokens'), 0) - 1 loop
    tok := d->'tokens'->i;
    if tok->>'id' = t then
      if not (sou_mestre(c) or tok->>'dono' = auth.uid()::text) then raise exception 'Esse boneco não é seu'; end if;
      d := jsonb_set(d, array['tokens', i::text, 'imagem'], coalesce(to_jsonb(img), 'null'::jsonb));
      d := jsonb_set(d, array['tokens', i::text, 'modelo'], coalesce(to_jsonb(mdl), 'null'::jsonb));
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

-- Biblioteca de NPCs do mestre (reutilizáveis em qualquer campanha)
create table if not exists biblioteca (
  dono_id uuid primary key references auth.users on delete cascade,
  dados jsonb not null default '[]',
  atualizado_em timestamptz default now()
);
alter table biblioteca enable row level security;
drop policy if exists "biblioteca: só o dono" on biblioteca;
create policy "biblioteca: só o dono" on biblioteca for all using (dono_id = auth.uid()) with check (dono_id = auth.uid());
