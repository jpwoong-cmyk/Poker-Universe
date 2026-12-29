-- Only robot inventory expires. Permanent equipment and existing ownership stay intact.
alter table pokeruniverse.player_inventory add column expires_at timestamptz;
update pokeruniverse.cosmetic_catalog set weight=11 where catalog_key in ('shared/aura-emerald','shared/aura-ocean');
insert into pokeruniverse.cosmetic_catalog(catalog_key,art_id,name,slot,build,source,price,rarity,pool,weight,giftable,tradeable) values
('shared/aura-war','aura-war','WAR · Radar','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/aura-bor','aura-bor','Black or Red · Split Suits','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/aura-capitalism','aura-capitalism','Capitalism · Skyline','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/aura-big-two','aura-big-two','Big Two · Emerald Hand','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/aura-ban-luck','aura-ban-luck','Ban Luck · Lanterns','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/aura-in-between','aura-in-between','In-Between · Sparks','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/aura-nine-down','aura-nine-down','Nine Down · Tiles','aura','all','gacha',0,'Common','aura',4,false,true),
('shared/robot-cat','robot-cat','Robot Cat','pet','all','gacha',0,'Companion','robot',25,false,false),
('shared/robot-dog','robot-dog','Robot Dog','pet','all','gacha',0,'Companion','robot',25,false,false),
('shared/robot-rabbit','robot-rabbit','Robot Rabbit','pet','all','gacha',0,'Companion','robot',25,false,false),
('shared/robot-hamster','robot-hamster','Robot Hamster','pet','all','gacha',0,'Companion','robot',25,false,false);
do $$begin
 if (select sum(weight) from pokeruniverse.cosmetic_catalog where pool='aura')<>100 or
    (select sum(weight) from pokeruniverse.cosmetic_catalog where pool='robot')<>100 then
    raise exception 'Invalid pool weights';
 end if;
end$$;
CREATE OR REPLACE FUNCTION pokeruniverse.pu_cosmetic_look(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select (a.appearance - 'pet') || coalesce((select jsonb_object_agg(e.slot,c.art_id)
 from pokeruniverse.player_equipment e join pokeruniverse.player_inventory i on i.id=e.instance_id
 join pokeruniverse.cosmetic_catalog c on c.catalog_key=i.catalog_key where e.owner_id=p_user and (i.expires_at is null or i.expires_at>now())),'{}'::jsonb)
 from pokeruniverse.player_characters a where a.user_id=p_user
$function$
;
CREATE OR REPLACE FUNCTION pokeruniverse.pu_cosmetic_action(p_user uuid, p_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 act text:=p_input->>'action'; req uuid; peer uuid; lo uuid; hi uuid; own_build text; hits_now integer;
 result jsonb; old_op pokeruniverse.cosmetic_operations%rowtype;
 item pokeruniverse.cosmetic_catalog%rowtype; inv pokeruniverse.player_inventory%rowtype;
 fr pokeruniverse.player_friends%rowtype; instance uuid; txid uuid; msgid uuid; before_id uuid;
 amount integer:=0; bal bigint; pool_name text; expires timestamptz; extended boolean:=false; roll integer; msg text; peer_name text; xp double precision; yp double precision;
begin
 if not exists(select 1 from pokeruniverse.player_characters where user_id=p_user) then raise exception 'Finish character creation first.' using errcode='P0001'; end if;
 select appearance->>'build' into own_build from pokeruniverse.player_characters where user_id=p_user;
 -- Also serialises concurrent requests by the same user for ownership mutations.
 insert into pokeruniverse.cosmetic_rate as r values(p_user,date_trunc('minute',now()),1)
 on conflict(user_id) do update set minute=excluded.minute,hits=case when r.minute=excluded.minute then r.hits+1 else 1 end returning hits into hits_now;
 if hits_now>90 then raise exception 'Too many requests. Try again shortly.' using errcode='P0001'; end if;
 if act in ('buy','draw','equip','unequip','request','accept','remove','block','unblock','send','gift','buy_gift','delete_message') then
  req:=(p_input->>'request_id')::uuid;
  if req is null then raise exception 'Missing request ID.' using errcode='P0001'; end if;
  select * into old_op from pokeruniverse.cosmetic_operations where actor_id=p_user and request_id=req;
  if found then
   if old_op.action<>act then raise exception 'Request ID reused.' using errcode='P0001'; end if;
   return old_op.result;
  end if;
 end if;
 if act in ('get','equip','unequip','buy','draw','gift','buy_gift') then perform pokeruniverse.pu_cosmetic_seed(p_user); end if;
 if act='get' then
  insert into pokeruniverse.player_wallets(user_id) values(p_user) on conflict do nothing;
  select coalesce(sum(delta),0) into bal from pokeruniverse.credit_ledger where user_id=p_user;
  return jsonb_build_object('user_id',p_user,'balance',bal,'server_time',now(),'look',pokeruniverse.pu_cosmetic_look(p_user),
   'inventory',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'key',i.catalog_key,'origin',i.origin,'equipped',e.slot,'expires_at',i.expires_at) order by i.created_at,i.id)
   from pokeruniverse.player_inventory i left join pokeruniverse.player_equipment e on e.instance_id=i.id where i.owner_id=p_user and (i.expires_at is null or i.expires_at>now())),'[]'::jsonb));
 elsif act='presence' then
  xp:=(p_input->>'x')::double precision; yp:=(p_input->>'y')::double precision;
  if xp is null or yp is null or xp<0 or xp>=64 or yp<0 or yp>=48 or (p_input->>'facing') not in ('s','sw','w','nw','n','ne','e','se') then raise exception 'Invalid position.' using errcode='P0001'; end if;
  insert into pokeruniverse.plaza_presence values(p_user,xp,yp,p_input->>'facing',coalesce((p_input->>'walking')::boolean,false),now())
   on conflict(user_id) do update set x=excluded.x,y=excluded.y,facing=excluded.facing,walking=excluded.walking,seen_at=excluded.seen_at;
  return jsonb_build_object('players',coalesce((select jsonb_agg(to_jsonb(p)) from (
   select u.id,u.username,s.x,s.y,s.facing,s.walking,pokeruniverse.pu_cosmetic_look(u.id) as appearance
   from pokeruniverse.plaza_presence s join pokeruniverse.users u on u.id=s.user_id
   where s.user_id<>p_user and s.seen_at>now()-interval '22 seconds'
   and not exists(select 1 from pokeruniverse.player_blocks b where (b.blocker_id=p_user and b.blocked_id=u.id) or (b.blocker_id=u.id and b.blocked_id=p_user))
   order by s.seen_at desc limit 60) p),'[]'::jsonb));
 elsif act='leave' then
  delete from pokeruniverse.plaza_presence where user_id=p_user; return jsonb_build_object('ok',true);
 elsif act='friends' then
  return jsonb_build_object('friends',coalesce((select jsonb_agg(to_jsonb(t)) from (
   select u.id,u.username,f.accepted,(f.requested_by=p_user) outgoing,
   exists(select 1 from pokeruniverse.plaza_presence s where s.user_id=u.id and s.seen_at>now()-interval '22 seconds') online
   from pokeruniverse.player_friends f join pokeruniverse.users u on u.id=case when f.low_id=p_user then f.high_id else f.low_id end
   where p_user in (f.low_id,f.high_id) order by f.accepted desc,u.username) t),'[]'::jsonb),
   'conversations',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'username',u.username)) from pokeruniverse.users u where u.id in (select case when m.sender_id=p_user then m.recipient_id else m.sender_id end from pokeruniverse.private_messages m where m.sender_id=p_user or (m.recipient_id=p_user and not m.hidden_recipient))),'[]'::jsonb),
   'blocked',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'username',u.username)) from pokeruniverse.player_blocks b join pokeruniverse.users u on u.id=b.blocked_id where b.blocker_id=p_user),'[]'::jsonb));
 elsif act='search' then
  if coalesce(p_input->>'username','') !~ '^[A-Za-z0-9_]{3,24}$' then raise exception 'Enter the exact username.' using errcode='P0001'; end if;
  select u.id,u.username into peer,peer_name from pokeruniverse.users u join pokeruniverse.player_characters a on a.user_id=u.id
   where lower(u.username)=lower(p_input->>'username') and u.id<>p_user
   and not exists(select 1 from pokeruniverse.player_blocks b where (b.blocker_id=u.id and b.blocked_id=p_user) or (b.blocker_id=p_user and b.blocked_id=u.id)) limit 1;
  return jsonb_build_object('player',case when peer is null then null else jsonb_build_object('id',peer,'username',peer_name) end);
 elsif act='equip' then
  select * into inv from pokeruniverse.player_inventory where id=(p_input->>'instance_id')::uuid and owner_id=p_user for update;
  if not found or inv.expires_at<=now() then raise exception 'Item not owned or expired.' using errcode='P0001'; end if;
  select * into item from pokeruniverse.cosmetic_catalog where catalog_key=inv.catalog_key;
  if item.build not in ('all',own_build) or item.slot in ('body','hair') then raise exception 'This item cannot be equipped.' using errcode='P0001'; end if;
  insert into pokeruniverse.player_equipment values(p_user,item.slot,inv.id) on conflict(owner_id,slot) do update set instance_id=excluded.instance_id;
  result:=jsonb_build_object('ok',true);
 elsif act='unequip' then
  delete from pokeruniverse.player_equipment where owner_id=p_user and slot=p_input->>'slot';
  result:=jsonb_build_object('ok',true);
 elsif act='delete_message' then
  msgid:=(p_input->>'message_id')::uuid;
  -- Deleting one's own sent message removes the chat copy for both users;
  -- the gift transaction and received item are never reversed.
  delete from pokeruniverse.private_messages where id=msgid and sender_id=p_user;
  if not found then update pokeruniverse.private_messages set hidden_recipient=true where id=msgid and recipient_id=p_user; end if;
  if not found then raise exception 'Message not found.' using errcode='P0001'; end if;
  result:=jsonb_build_object('ok',true);
 elsif act in ('request','accept','remove','block','unblock','thread','send','gift','buy_gift','buy','draw') then
  if act not in ('buy','draw') then
   peer:=(p_input->>'peer_id')::uuid;
   if peer is null or peer=p_user or not exists(select 1 from pokeruniverse.player_characters where user_id=peer) then raise exception 'Player unavailable.' using errcode='P0001'; end if;
   lo:=least(p_user,peer); hi:=greatest(p_user,peer);
   perform pg_advisory_xact_lock(hashtextextended(lo::text||':'||hi::text,37));
   select * into fr from pokeruniverse.player_friends where low_id=lo and high_id=hi;
   if act='block' then
    insert into pokeruniverse.player_blocks values(p_user,peer) on conflict do nothing;
    delete from pokeruniverse.player_friends where low_id=lo and high_id=hi;
    result:=jsonb_build_object('ok',true);
   elsif act='unblock' then
    delete from pokeruniverse.player_blocks where blocker_id=p_user and blocked_id=peer;
    result:=jsonb_build_object('ok',true);
   elsif act<>'thread' and exists(select 1 from pokeruniverse.player_blocks where (blocker_id=p_user and blocked_id=peer) or (blocker_id=peer and blocked_id=p_user)) then
    raise exception 'Player unavailable.' using errcode='P0001';
   elsif act='request' then
    if not exists(select 1 from pokeruniverse.player_friends where low_id=lo and high_id=hi) then
     insert into pokeruniverse.player_friends(low_id,high_id,requested_by) values(lo,hi,p_user);
    end if;
    result:=jsonb_build_object('ok',true);
   elsif act='accept' then
    update pokeruniverse.player_friends set accepted=true where low_id=lo and high_id=hi and requested_by=peer and not accepted;
    if not found then raise exception 'No incoming request.' using errcode='P0001'; end if;
    result:=jsonb_build_object('ok',true);
   elsif act='remove' then
    delete from pokeruniverse.player_friends where low_id=lo and high_id=hi;
    result:=jsonb_build_object('ok',true);
   elsif act='thread' then
    -- Former friends may still read/delete their old conversations; only accepted friends can send.
    before_id:=(p_input->>'before')::uuid;
    if before_id is not null and not exists(select 1 from pokeruniverse.private_messages where id=before_id and ((sender_id=p_user and recipient_id=peer) or (recipient_id=p_user and sender_id=peer and not hidden_recipient))) then raise exception 'Invalid page.' using errcode='P0001'; end if;
    return jsonb_build_object('can_send',coalesce(fr.accepted,false),'messages',coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at,t.id) from (
     select m.id,m.sender_id,m.recipient_id,m.body,m.gift_name,m.created_at
     from pokeruniverse.private_messages m where ((m.sender_id=p_user and m.recipient_id=peer) or (m.recipient_id=p_user and m.sender_id=peer and not m.hidden_recipient))
     and (before_id is null or (m.created_at,m.id)<(select z.created_at,z.id from pokeruniverse.private_messages z where z.id=before_id))
     order by m.created_at desc,m.id desc limit 50) t),'[]'::jsonb));
   elsif not coalesce(fr.accepted,false) then raise exception 'Accept a friend request before sending messages or gifts.' using errcode='P0001';
   elsif act='send' then
    msg:=btrim(coalesce(p_input->>'message',''));
    if char_length(msg) not between 1 and 500 then raise exception 'Message must contain 1–500 characters.' using errcode='P0001'; end if;
    insert into pokeruniverse.private_messages(sender_id,recipient_id,body) values(p_user,peer,msg) returning id into msgid;
    result:=jsonb_build_object('ok',true,'message_id',msgid);
   end if;
  end if;
  if act in ('buy','draw','gift','buy_gift') then
   if act='draw' then
    pool_name:=p_input->>'pool'; amount:=case pool_name when 'aura' then 500 when 'robot' then 1000 when 'eyewear' then 300 else null end;
    if amount is null then raise exception 'Invalid capsule.' using errcode='P0001'; end if;
    if pool_name='aura' and p_input->>'pool_version' is distinct from '30' then raise exception 'Aura odds changed. Refresh the page before drawing.' using errcode='P0001'; end if;
    -- Unbiased byte from server-generated UUID; no client-controlled roll.
    loop roll:=get_byte(decode(replace(gen_random_uuid()::text,'-',''),'hex'),0); exit when roll<200; end loop;
    roll:=roll%100+1;
    select c.* into item from pokeruniverse.cosmetic_catalog c where c.catalog_key=(select v.catalog_key from
      (select catalog_key,sum(weight) over(order by catalog_key) as cumulative from pokeruniverse.cosmetic_catalog where pool=pool_name and source='gacha') v
      where v.cumulative>=roll order by v.cumulative limit 1);
    if not found then raise exception 'Capsule unavailable.' using errcode='P0001'; end if;
   elsif act='gift' then
    select * into inv from pokeruniverse.player_inventory where id=(p_input->>'instance_id')::uuid and owner_id=p_user for update;
    if not found or inv.origin='starter' then raise exception 'Gift not owned.' using errcode='P0001'; end if;
    select * into item from pokeruniverse.cosmetic_catalog where catalog_key=inv.catalog_key and giftable;
    if not found then raise exception 'Item cannot be gifted.' using errcode='P0001'; end if;
    instance:=inv.id;
   else
    select * into item from pokeruniverse.cosmetic_catalog where catalog_key=p_input->>'key' and source in ('mira','teddy') and price>0 and build in ('all',own_build);
    if not found or (act='buy_gift' and not item.giftable) then raise exception 'Item unavailable.' using errcode='P0001'; end if;
    amount:=item.price;
   end if;
   if amount>0 then
    if (p_input->>'expected_price')::int is distinct from amount then raise exception 'Price changed. Reopen the shop.' using errcode='P0001'; end if;
    insert into pokeruniverse.player_wallets(user_id) values(p_user) on conflict do nothing;
    perform 1 from pokeruniverse.player_wallets where user_id=p_user for update;
    select coalesce(sum(delta),0) into bal from pokeruniverse.credit_ledger where user_id=p_user;
    if bal<amount then raise exception 'Not enough PU Credits.' using errcode='P0001'; end if;
    insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason) values(p_user,'cosmetic:'||req::text,-amount,case when act='draw' then 'Capsule · '||pool_name else item.name end);
   end if;
   if act='gift' then
    delete from pokeruniverse.player_equipment where instance_id=instance and owner_id=p_user;
    update pokeruniverse.player_inventory set owner_id=peer where id=instance and owner_id=p_user;
   elsif act='draw' and pool_name='robot' then
    -- Existing per-user lock serialises draws. An expired pet starts a new term.
    select id,expires_at into instance,expires from pokeruniverse.player_inventory
     where owner_id=p_user and catalog_key=item.catalog_key and expires_at>now() for update;
    extended:=found;
    if extended then
     update pokeruniverse.player_inventory set expires_at=expires_at+interval '720 hours'
      where id=instance returning expires_at into expires;
    else
     insert into pokeruniverse.player_inventory(owner_id,catalog_key,origin,expires_at)
      values(p_user,item.catalog_key,'gacha',now()+interval '720 hours') returning id,expires_at into instance,expires;
    end if;
   else
    insert into pokeruniverse.player_inventory(owner_id,catalog_key,origin) values(case when act='buy_gift' then peer else p_user end,item.catalog_key,case when act='draw' then 'gacha' else 'purchase' end) returning id into instance;
   end if;
   insert into pokeruniverse.item_transactions(actor_id,receiver_id,instance_id,catalog_key,kind,credits)
    values(p_user,coalesce(peer,p_user),instance,item.catalog_key,case when act='buy' then 'purchase' else act end,amount) returning id into txid;
   if act='draw' then insert into pokeruniverse.gacha_history values(txid,pool_name,roll); end if;
   if act in ('gift','buy_gift') then
    insert into pokeruniverse.private_messages(sender_id,recipient_id,gift_name,gift_transaction) values(p_user,peer,item.name,txid) returning id into msgid;
   end if;
   result:=jsonb_build_object('ok',true,'key',item.catalog_key,'name',item.name,'rarity',item.rarity,'instance_id',instance,'extended',extended,'expires_at',expires,'message_id',msgid);
  end if;
 else raise exception 'Unsupported action.' using errcode='P0001';
 end if;
 if result is null then raise exception 'Unsupported action.' using errcode='P0001'; end if;
 insert into pokeruniverse.cosmetic_operations(actor_id,request_id,action,result) values(p_user,req,act,result);
 return result;
end; $function$
;
