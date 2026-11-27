-- RPG Fichas · parte 6: girar o boneco (para onde ele olha) e guardar isso para todos
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run. Pode rodar mais de uma vez.

-- Troca a versão antiga (só x/z) por uma que também guarda "olhar" (em radianos).
-- nolhar é opcional: sem ele, o boneco só anda e continua olhando para onde estava.
drop function if exists mover_token(uuid, text, int, int);
create or replace function mover_token(c uuid, t text, nx int, nz int, nolhar double precision default null) returns void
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
      if nolhar is not null then
        d := jsonb_set(d, array['tokens', i::text, 'olhar'], to_jsonb(nolhar));
      end if;
      update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
      return;
    end if;
  end loop;
  raise exception 'Boneco não encontrado';
end $$;

-- avisa a API do Supabase que a função mudou
notify pgrst, 'reload schema';
