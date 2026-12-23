alter table distribution_jobs add column run_after timestamptz not null default now(), add column locked_until timestamptz, add column last_error text, add column partner_release_id text;

create function claim_jobs(p_limit int,p_submit boolean) returns setof distribution_jobs language sql security definer set search_path=public as $$
 update distribution_jobs j set status='running',attempts=j.attempts+1,locked_until=now()+interval '10 minutes'
 where j.id in(select q.id from distribution_jobs q join distribution_orders o on o.id=q.order_id
  where o.status='paid' and ((q.status='queued' or (p_submit and q.status='ready')) and q.run_after<=now() or q.status='running' and q.locked_until<now())
  order by q.priority desc,o.paid_at limit p_limit for update of q skip locked)
 returning j.* $$;

-- p_attempt stops a stale worker from overwriting a newer one.
create function finish_job(p_job uuid,p_attempt int,p_outcome text,p_error text) returns void language plpgsql security definer set search_path=public as $$
declare o uuid; begin
 update distribution_jobs set status=case p_outcome when 'retry' then 'queued' else p_outcome end,
  attempts=case when p_outcome='ready' then 0 else attempts end,
  run_after=case when p_outcome='retry' then now()+make_interval(mins=>least(5*power(2,attempts)::int,360)) else now() end,
  last_error=p_error,locked_until=null
 where id=p_job and attempts=p_attempt and status='running' returning order_id into o;
 if o is null or p_outcome='retry' then return; end if;
 update releases set status=case p_outcome when 'ready' then 'ready' when 'submitted' then 'submitted_to_distributor' else 'action_required' end
  where id=(select release_id from distribution_orders where id=o); end $$;
revoke execute on function claim_jobs, finish_job from public, anon, authenticated;
grant execute on function claim_jobs, finish_job to service_role;
