-- RPG Fichas · parte 5 (branch grid-3d): tabuleiro de batalha 3D por campanha
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.

create table if not exists tabuleiros (
  campanha_id uuid primary key references campanhas on delete cascade,
  dados jsonb not null default '{}',
  atualizado_em timestamptz default now()
);
alter table tabuleiros enable row level security;
create policy "tabuleiro: membros veem" on tabuleiros for select using (sou_membro(campanha_id));
create policy "tabuleiro: mestre cria" on tabuleiros for insert with check (sou_mestre(campanha_id));
create policy "tabuleiro: mestre edita" on tabuleiros for update using (sou_mestre(campanha_id));
create policy "tabuleiro: mestre apaga" on tabuleiros for delete using (sou_mestre(campanha_id));
alter publication supabase_realtime add table tabuleiros;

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
