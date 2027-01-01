-- Use a separate seven-ticket range for PETS. Existing ledger and history rows stay unchanged.
do $pets$
declare
 original text := pg_get_functiondef('pokeruniverse.pu_cosmetic_action(uuid,jsonb)'::regprocedure);
 old_roll constant text := $old$    loop roll:=get_byte(decode(replace(gen_random_uuid()::text,'-',''),'hex'),0); exit when roll<200; end loop;
    roll:=roll%100+1;$old$;
 new_roll constant text := $new$    if pool_name='robot' then
     if p_input->>'pool_version' is distinct from '7' then
      raise exception 'PETS odds changed. Refresh the page before drawing.' using errcode='P0001';
     end if;
     -- 252 equally likely values, 36 per companion.
     loop roll:=get_byte(decode(replace(gen_random_uuid()::text,'-',''),'hex'),0); exit when roll<252; end loop;
     roll:=roll%7+1;
    else
     loop roll:=get_byte(decode(replace(gen_random_uuid()::text,'-',''),'hex'),0); exit when roll<200; end loop;
     roll:=roll%100+1;
    end if;$new$;
begin
 if position(old_roll in original)=0 or position('roll:=roll%7+1' in original)>0 then
  raise exception 'Unexpected draw implementation';
 end if;
 update pokeruniverse.cosmetic_catalog set weight=1 where pool='robot' and catalog_key in
 ('shared/robot-cat','shared/robot-dog','shared/robot-rabbit','shared/robot-hamster');
 insert into pokeruniverse.cosmetic_catalog(catalog_key,art_id,name,slot,build,source,price,rarity,pool,weight,giftable,tradeable) values
 ('shared/robot-bear','robot-bear','Little Bear','pet','all','gacha',0,'Companion','robot',1,false,false),
 ('shared/robot-parrot','robot-parrot','Parrot','pet','all','gacha',0,'Companion','robot',1,false,false),
 ('shared/robot-tiger','robot-tiger','Little Tiger','pet','all','gacha',0,'Companion','robot',1,false,false);
 if (select count(*)<>7 or sum(weight)<>7 from pokeruniverse.cosmetic_catalog where pool='robot') then
  raise exception 'Unexpected PETS catalogue';
 end if;
 -- Preserve changes to all other actions, including phone and deck purchases.
 execute replace(original,old_roll,new_roll);
end $pets$;
