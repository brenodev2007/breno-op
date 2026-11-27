-- RPG Fichas · parte 2: imagens, galeria compartilhada e ajustes para o modo mestre
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.

-- 1) Bucket de imagens (retratos e galeria). Público para leitura: qualquer um com o link vê a imagem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- cada usuário só envia/apaga dentro da própria pasta: imagens/<id do usuário>/...
create policy "imagens: enviar na minha pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "imagens: apagar da minha pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "imagens: ler" on storage.objects for select using (bucket_id = 'imagens');

-- 2) Galeria compartilhada da campanha
create table if not exists galeria (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references campanhas on delete cascade,
  autor_id uuid not null references auth.users,
  dados jsonb not null,
  atualizado_em timestamptz default now()
);
alter table galeria enable row level security;
create policy "galeria: membros veem" on galeria for select using (sou_membro(campanha_id));
create policy "galeria: membros enviam" on galeria for insert with check (autor_id = auth.uid() and sou_membro(campanha_id));
create policy "galeria: autor ou mestre edita" on galeria for update using (autor_id = auth.uid() or sou_mestre(campanha_id));
create policy "galeria: autor ou mestre apaga" on galeria for delete using (autor_id = auth.uid() or sou_mestre(campanha_id));
alter publication supabase_realtime add table galeria;

-- 3) Só o mestre adiciona membros diretamente (jogadores entram pelo código, via entrar_campanha)
drop policy if exists "entrar" on membros;
create policy "mestre adiciona" on membros for insert with check (usuario_id = auth.uid() and sou_mestre(campanha_id));

-- 4) Ficha só pode ir para uma campanha da qual o dono participa
drop policy if exists "criar minha ficha" on personagens;
create policy "criar minha ficha" on personagens for insert
  with check (dono_id = auth.uid() and (campanha_id is null or sou_membro(campanha_id)));

-- 5) Mestre pode gerar um novo código de convite
create or replace function novo_codigo(c uuid) returns text
language plpgsql security definer as $$
declare cod text := substr(md5(random()::text), 1, 6);
begin
  if not sou_mestre(c) then raise exception 'Só o mestre pode fazer isso'; end if;
  update campanhas set codigo = cod where id = c;
  return cod;
end $$;
