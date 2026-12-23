create table payment_flags(tx text primary key, payment_id uuid not null references payments, reason text not null, created_at timestamptz default now());
alter table payment_flags enable row level security;
alter function confirm_payment(uuid,text,numeric,text) rename to fulfil_payment;

create function confirm_payment(p_payment uuid,p_tx text,p_amount numeric,p_currency text) returns void language plpgsql security definer set search_path=public as $$
declare pay payments; begin
 select * into pay from payments where id=p_payment for update;
 if pay.status='pending' then perform fulfil_payment(p_payment,p_tx,p_amount,p_currency);
 elsif pay.id is null then raise exception 'payment mismatch';
 elsif pay.provider_transaction_id is distinct from p_tx then -- money received that bought nothing
  insert into payment_flags(tx,payment_id,reason) values(p_tx,pay.id,case pay.status when 'cancelled' then 'paid after cancel' else 'duplicate' end) on conflict do nothing;
 end if; end $$;

create function cancel_order(p_user uuid,p_payment uuid) returns void language plpgsql security definer set search_path=public as $$
declare pay payments; o distribution_orders; begin
 select * into pay from payments where id=p_payment and user_id=p_user and status='pending' and order_id is not null for update;
 if pay.id is null then raise exception 'nothing to cancel'; end if;
 update payments set status='cancelled' where id=pay.id;
 update distribution_orders set status='cancelled' where id=pay.order_id returning * into o;
 update releases set status='draft' where id=o.release_id;
 update subscription_credits c set credits_used=credits_used-1 from subscription_credit_events e where e.order_id=o.id and e.delta=-1 and c.id=e.credit_id;
 insert into subscription_credit_events(credit_id,order_id,delta) select credit_id,order_id,1 from subscription_credit_events where order_id=o.id and delta=-1;
end $$;
revoke execute on function confirm_payment, fulfil_payment, cancel_order from public, anon, authenticated;
grant execute on function confirm_payment, cancel_order to service_role;
