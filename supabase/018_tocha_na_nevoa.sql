-- Tocha e lampião evaporam a névoa por padrão: só não evapora se o mestre desligar (luzNaNevoa = false; o antigo fogLanterna é ignorado).
-- Antes, mapa sem o campo era tratado como desligado, e a névoa nunca abria para os jogadores.
create or replace function revelar_nevoa(c uuid, t text, casas jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb; tok jsonb; alc int;
begin
  if not na_sessao(c) then raise exception 'Você não está nesta sessão'; end if;
  if jsonb_typeof(casas) <> 'array' or jsonb_array_length(casas) > 60 then raise exception 'Lista inválida'; end if;
  select dados into d from tabuleiros where campanha_id = c for update;
  if coalesce((d->>'luzNaNevoa')::boolean, true) is not true then raise exception 'O mestre desligou a luz na névoa'; end if;
  select x into tok from jsonb_array_elements(d->'tokens') x where x->>'id' = t;
  if tok is null then raise exception 'Boneco não encontrado'; end if;
  if not (sou_mestre(c) or coalesce(tok->>'dono' = auth.uid()::text, false)) then raise exception 'Esse boneco não é seu'; end if;
  if coalesce((tok->'lanterna'->>'ligada')::boolean, false) is not true then raise exception 'A lanterna está apagada'; end if;
  alc := 4; -- o calor não passa de ~3 casas; 4 dá folga para quem acabou de andar
  d := jsonb_set(d, '{nevoa}', coalesce((
    select jsonb_agg(n) from jsonb_array_elements_text(coalesce(d->'nevoa', '[]'::jsonb)) n
    where not (casas ? n
      and abs(split_part(n, ',', 1)::int - (tok->>'x')::int) <= alc
      and abs(split_part(n, ',', 2)::int - (tok->>'z')::int) <= alc)), '[]'::jsonb));
  update tabuleiros set dados = d, atualizado_em = now() where campanha_id = c;
end $$;

notify pgrst, 'reload schema';
