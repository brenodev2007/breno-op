-- RPG Fichas · parte 4: cada jogador só acessa as PRÓPRIAS fichas
-- Antes, qualquer membro da campanha conseguia ler as fichas dos colegas pela API.
-- Agora: ler/editar = só o dono ou o mestre daquela campanha; apagar = só o dono.
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.

drop policy if exists "ver fichas da campanha" on personagens;
drop policy if exists "editar: dono ou mestre" on personagens;
drop policy if exists "apagar: dono ou mestre" on personagens;
drop policy if exists "criar minha ficha" on personagens;

create policy "ver: dono ou mestre" on personagens for select
  using (dono_id = auth.uid() or (campanha_id is not null and sou_mestre(campanha_id)));

create policy "criar: só a minha" on personagens for insert
  with check (dono_id = auth.uid() and (campanha_id is null or sou_membro(campanha_id)));

-- o dono edita a própria ficha; o mestre só ajusta fichas da campanha dele (ex.: PV/PD na Mesa)
create policy "editar: dono ou mestre" on personagens for update
  using (dono_id = auth.uid() or (campanha_id is not null and sou_mestre(campanha_id)))
  with check (
    (dono_id = auth.uid() and (campanha_id is null or sou_membro(campanha_id)))
    or (campanha_id is not null and sou_mestre(campanha_id))
  );

-- só o dono apaga
create policy "apagar: só o dono" on personagens for delete
  using (dono_id = auth.uid());

-- ninguém troca o dono de uma ficha
create or replace function manter_dono() returns trigger language plpgsql as $$
begin
  if new.dono_id <> old.dono_id then raise exception 'Não é permitido trocar o dono da ficha'; end if;
  return new;
end $$;
drop trigger if exists personagens_manter_dono on personagens;
create trigger personagens_manter_dono before update on personagens for each row execute function manter_dono();
