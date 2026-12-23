\set ON_ERROR_STOP 1
insert into auth.users values('11111111-1111-1111-1111-111111111111');
do $$ declare u uuid:='11111111-1111-1111-1111-111111111111'; a uuid; r uuid; r2 uuid; p record; begin
 insert into artist_profiles(owner_id,name) values(u,'A') returning id into a;
 select * into p from create_subscription_payment(u,'pro_artist');
 perform confirm_payment(p.payment_id,'t1',p.amount,'USD'); perform confirm_payment(p.payment_id,'t1',p.amount,'USD');
 assert (select sum(credits_issued) from subscription_credits)=2,'credits issued once';
 r:=create_release(u,a,'S','x','{}'); r2:=create_release(u,a,'T','y','{}');
 perform create_order(u,r,'basic',0,true);
 assert (select status from releases where id=r)='payment_confirmed','free order queued';
 select * into p from create_order(u,r2,'pro',9.00,true);
 perform confirm_payment(p.payment_id,'t2',9.00,'USD');
 assert (select credits_used from subscription_credits)=2,'two used';
 assert (select count(*) from distribution_jobs)=2,'two jobs';
 r:=create_release(u,a,'U','z','{}');
 select * into p from create_order(u,r,'pro',17.99,false);
 perform cancel_order(u,p.payment_id);
 perform confirm_payment(p.payment_id,'t3',17.99,'USD');
 assert (select status from releases where id=r)='draft','late payment not fulfilled';
 assert (select count(*) from payment_flags)=1,'flagged for refund';
 update subscription_credits set credits_used=1;
 select * into p from create_order(u,r,'pro',9.00,true);
 perform cancel_order(u,p.payment_id);
 assert (select credits_used from subscription_credits)=1,'credit returned';
end $$;
do $$ declare j distribution_jobs; begin
 select * into j from claim_jobs(1,false);
 assert j.priority=2,'higher package first';
 perform finish_job(j.id,j.attempts,'retry','x');
 select * into j from claim_jobs(1,false);
 assert j.priority=1,'retry waits';
 perform finish_job(j.id,j.attempts,'ready',null);
 assert (select count(*) from releases where status='ready')=1,'marked ready';
 assert not exists(select 1 from claim_jobs(5,false)),'ready waits for partner';
 select * into j from claim_jobs(5,true);
 perform finish_job(j.id,j.attempts,'submitted',null);
 assert (select count(*) from releases where status='submitted_to_distributor')=1,'submitted';
end $$;
do $$ declare u uuid:='11111111-1111-1111-1111-111111111111'; f text; begin
 select tx into f from payment_flags;
 begin perform admin_action(u,'resolve_flag',f); raise exception 'artist was allowed';
 exception when others then assert sqlerrm='forbidden','non-admin blocked'; end;
 update profiles set role='admin' where id=u;
 perform admin_action(u,'resolve_flag',f);
 assert (select count(*) from audit_logs)=1,'audited';
 assert (select count(*) from admin_overview())>=6,'overview';
end $$;
do $$ declare u uuid:='11111111-1111-1111-1111-111111111111'; r uuid; begin
 select id into strict r from releases where status='payment_confirmed';
 update releases set status='action_required' where id=r;
 update distribution_jobs set status='action_required' where order_id=(select id from distribution_orders where release_id=r and status='paid');
 perform update_release(u,r,'New','{"genre":"g"}');
 assert (select status from releases where id=r)='payment_confirmed','requeued';
 begin perform update_release(u,r,'Again','{}'); raise exception 'edited';
 exception when others then assert sqlerrm='not editable','locked'; end;
end $$;
select 'DB TESTS PASSED';
