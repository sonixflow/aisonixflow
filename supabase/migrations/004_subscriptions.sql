create table app_settings(key text primary key, value int not null);
insert into app_settings values('credit_extra_days',0); -- 0 = credits expire with the billing period
alter table app_settings enable row level security;
alter table subscription_credits add column starts_at timestamptz not null default now();
create table subscription_credit_events(id uuid primary key default gen_random_uuid(), credit_id uuid not null references subscription_credits, order_id uuid references distribution_orders, delta int not null, created_at timestamptz default now());
alter table subscription_credit_events enable row level security;

create function create_subscription_payment(p_user uuid,p_plan text) returns table(payment_id uuid,amount numeric) language plpgsql security definer set search_path=public as $$
declare k subscription_plans; s uuid; pay uuid; begin
 perform 1 from profiles where id=p_user and not suspended for update;
 if not found then raise exception 'not allowed'; end if;
 if exists(select 1 from subscriptions x where x.user_id=p_user and x.status='active' and x.current_period_end>now()) then raise exception 'already subscribed'; end if;
 select * into strict k from subscription_plans where code=p_plan and active;
 insert into subscriptions(user_id,plan_id) values(p_user,k.id) returning id into s;
 insert into payments(user_id,subscription_id,provider,amount) values(p_user,s,'flutterwave',k.monthly_price) returning id into pay;
 return query select pay,k.monthly_price; end $$;

create or replace function confirm_payment(p_payment uuid,p_tx text,p_amount numeric,p_currency text) returns void language plpgsql security definer set search_path=public as $$
declare pay payments; k distribution_packages; n int; starts timestamptz; ends timestamptz; begin
 select * into pay from payments where id=p_payment and provider='flutterwave' for update;
 if not found or pay.amount<>p_amount or pay.currency<>p_currency then raise exception 'payment mismatch'; end if;
 if pay.status='paid' then return; end if;
 update payments set status='paid',provider_transaction_id=p_tx,verified_at=now() where id=pay.id;
 if pay.subscription_id is not null then
  perform 1 from profiles where id=pay.user_id for update;
  select greatest(now(),coalesce(max(current_period_end),now())) into starts from subscriptions where user_id=pay.user_id and status='active';
  ends:=starts+interval '1 month';
  update subscriptions set status='active',current_period_start=starts,current_period_end=ends where id=pay.subscription_id;
  select p.included_release_credits into n from subscriptions s join subscription_plans p on p.id=s.plan_id where s.id=pay.subscription_id;
  insert into subscription_credits(user_id,subscription_id,credits_issued,starts_at,expires_at)
   values(pay.user_id,pay.subscription_id,n,starts,ends+make_interval(days=>(select value from app_settings where key='credit_extra_days')));
  return;
 end if;
 select p.* into k from distribution_orders o join distribution_packages p on p.id=o.package_id where o.id=pay.order_id;
 update distribution_orders set status='paid',paid_at=now(),processing_deadline=now()+make_interval(hours=>k.processing_target_hours) where id=pay.order_id;
 update releases set status='payment_confirmed' where id=(select release_id from distribution_orders where id=pay.order_id);
 insert into distribution_jobs(order_id,priority) values(pay.order_id,k.priority); end $$;

drop function create_order(uuid,uuid,text,numeric);
create function create_order(p_user uuid,p_release uuid,p_package text,p_total numeric,p_credit boolean) returns table(payment_id uuid,amount numeric) language plpgsql security definer set search_path=public as $$
declare o distribution_orders; k distribution_packages; c uuid; pay uuid; begin
 perform 1 from releases r where r.id=p_release and r.owner_id=p_user and r.status in('draft','awaiting_payment') for update;
 if not found then raise exception 'release not available'; end if;
 select * into strict k from distribution_packages where code=p_package and active;
 select * into o from distribution_orders d where d.release_id=p_release and d.status<>'cancelled';
 if o.id is null then
  if p_credit then
   select s.id into c from subscription_credits s where s.user_id=p_user and s.starts_at<=now() and s.expires_at>now() and s.credits_issued-s.credits_used-s.credits_expired>0 order by s.expires_at limit 1 for update;
   if c is null then raise exception 'no credit available'; end if;
   update subscription_credits set credits_used=credits_used+1 where id=c;
  end if;
  insert into distribution_orders(user_id,release_id,package_id,subscription_credit_used,subtotal,discount,total) values(p_user,p_release,k.id,p_credit,k.price,k.price-p_total,p_total) returning * into o;
  if p_credit then insert into subscription_credit_events(credit_id,order_id,delta) values(c,o.id,-1); end if;
  insert into payments(user_id,order_id,provider,amount) values(p_user,o.id,'flutterwave',p_total) returning id into pay;
  update releases set status='awaiting_payment' where id=p_release;
  if p_total=0 then perform confirm_payment(pay,'credit-'||pay,0,'USD'); end if;
 elsif o.package_id<>k.id then raise exception 'order exists for another package';
 end if;
 return query select p.id,p.amount from payments p where p.order_id=o.id; end $$;
revoke execute on function create_order, create_subscription_payment from public, anon, authenticated;
grant execute on function create_order, create_subscription_payment to service_role;
