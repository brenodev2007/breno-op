-- RPG Fichas · parte 12: ao sair (ou ser removido) da campanha, os bonecos do jogador saem do mapa
-- Rode no Supabase depois do 011: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.

create or replace function membro_saiu() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from campanhas where id = old.campanha_id) then return old; end if; -- a campanha inteira foi apagada
  update tabuleiros b set atualizado_em = now(), dados = jsonb_set(b.dados, '{tokens}', coalesce((
    select jsonb_agg(x order by o) from jsonb_array_elements(b.dados->'tokens') with ordinality a(x, o)
    where x->>'dono' is distinct from old.usuario_id::text), '[]'::jsonb))
  where b.campanha_id = old.campanha_id
    and exists (select 1 from jsonb_array_elements(coalesce(b.dados->'tokens', '[]'::jsonb)) x where x->>'dono' = old.usuario_id::text);
  -- a ficha continua com o jogador, só que fora da campanha
  update personagens set campanha_id = null, atualizado_em = now() where campanha_id = old.campanha_id and dono_id = old.usuario_id;
  return old;
end $$;
drop trigger if exists membros_saiu on membros;
create trigger membros_saiu after delete on membros for each row execute function membro_saiu();

notify pgrst, 'reload schema';
