create table audit_logs(id uuid primary key default gen_random_uuid(), actor_id uuid not null references profiles, action text not null, target uuid, created_at timestamptz default now());
alter table audit_logs enable row level security;
alter table payment_flags add column resolved_at timestamptz;

create function admin_action(p_actor uuid,p_action text,p_target text) returns void language plpgsql security definer set search_path=public as $$
declare me text; t uuid; o uuid; begin
 select role into me from profiles where id=p_actor and not suspended;
 if me is null or me not in('admin','super_admin') then raise exception 'forbidden'; end if;
 if p_action='requeue' then
  update distribution_jobs set status='queued',attempts=0,run_after=now(),last_error=null where id=p_target::uuid and status='action_required' returning order_id,id into o,t;
  update releases set status='payment_confirmed' where id=(select release_id from distribution_orders where id=o);
 elsif p_action in('suspend','restore') then
  -- admins can only be changed by a super admin, and nobody can change themselves
  update profiles set suspended=(p_action='suspend') where id=p_target::uuid and id<>p_actor and (role in('artist','label') or me='super_admin') returning id into t;
 elsif p_action='resolve_flag' then
  update payment_flags set resolved_at=now() where tx=p_target and resolved_at is null returning payment_id into t;
 end if;
 if t is null then raise exception 'nothing changed'; end if;
 insert into audit_logs(actor_id,action,target) values(p_actor,p_action,t); end $$;

create function admin_overview() returns table(label text,value numeric) language sql stable security definer set search_path=public as $$
 select 'Artist profiles',count(*)::numeric from artist_profiles
 union all select 'Releases',count(*) from releases
 union all select 'Releases needing action',count(*) from releases where status='action_required'
 union all select 'Active subscriptions',count(*) from subscriptions where status='active' and current_period_start<=now() and current_period_end>now()
 union all select 'Distribution sales (USD)',coalesce(sum(amount),0) from payments where status='paid' and order_id is not null
 union all select 'Subscription revenue (USD)',coalesce(sum(amount),0) from payments where status='paid' and subscription_id is not null
 union all select 'Royalties owed ('||currency||')',sum(amount) from artist_royalty_ledger group by currency
 union all select 'Pending withdrawals ('||currency||')',sum(amount) from payout_requests where status='pending' group by currency $$;
revoke execute on function admin_action, admin_overview from public, anon, authenticated;
grant execute on function admin_action, admin_overview to service_role;
