create function update_release(p_user uuid,p_release uuid,p_title text,p_meta jsonb) returns void language plpgsql security definer set search_path=public as $$
declare r releases; j distribution_jobs; begin
 select * into r from releases where id=p_release and owner_id=p_user and status in('draft','action_required') for update;
 if r.id is null or exists(select 1 from profiles where id=p_user and suspended) then raise exception 'not editable'; end if;
 if r.status='action_required' then
  select q.* into j from distribution_jobs q join distribution_orders o on o.id=q.order_id where o.release_id=r.id and o.status='paid' for update of q;
  -- once the distributor holds a copy, a local edit would not reach it
  if j.id is null or j.partner_release_id is not null then raise exception 'not editable'; end if;
  update distribution_jobs set status='queued',attempts=0,run_after=now(),last_error=null where id=j.id;
 end if;
 update releases set title=p_title,metadata=metadata||p_meta,status=case r.status when 'action_required' then 'payment_confirmed' else r.status end where id=r.id;
end $$;
revoke execute on function update_release from public, anon, authenticated;
grant execute on function update_release to service_role;
