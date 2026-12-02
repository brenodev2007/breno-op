-- RPG Fichas · parte 14: regras do Storage (envio de imagens, tokens e modelos 3D)
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.
--
-- Use quando aparecer "new row violates row-level security policy" ao enviar uma imagem ou um .glb.
-- Isso acontece em projeto novo ou migrado: o bucket vem, mas as regras de acesso do Storage não.

-- Bucket público para leitura (quem tem o link vê), até 50 MB por arquivo, imagens e modelos 3D
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('imagens', 'imagens', true, 52428800,
        array['image/jpeg', 'image/png', 'image/webp', 'model/gltf-binary', 'application/octet-stream'])
on conflict (id) do update set
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'model/gltf-binary', 'application/octet-stream'];

-- Cada usuário envia, troca e apaga só dentro da própria pasta: imagens/<id do usuário>/...
drop policy if exists "imagens: enviar na minha pasta" on storage.objects;
drop policy if exists "imagens: trocar na minha pasta" on storage.objects;
drop policy if exists "imagens: apagar da minha pasta" on storage.objects;
drop policy if exists "imagens: ler" on storage.objects;

create policy "imagens: enviar na minha pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "imagens: trocar na minha pasta" on storage.objects for update to authenticated
  using (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "imagens: apagar da minha pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'imagens' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "imagens: ler" on storage.objects for select
  using (bucket_id = 'imagens');
