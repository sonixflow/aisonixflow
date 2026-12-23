create table profiles(id uuid primary key references auth.users, full_name text, role text not null default 'artist' check(role in('artist','label','admin','super_admin')), suspended boolean not null default false);
create table artist_profiles(id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users, name text not null);
create table songs(id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users, title text not null, storage_path text);
create table releases(id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users, artist_id uuid not null references artist_profiles, title text not null, status text not null default 'draft', metadata jsonb not null default '{}');
create table distribution_jobs(id uuid primary key default gen_random_uuid(), order_id uuid not null unique references distribution_orders, priority int not null, status text not null default 'queued', attempts int not null default 0);
alter table distribution_orders add foreign key(release_id) references releases;
create unique index one_order_per_release on distribution_orders(release_id) where status<>'cancelled';
create index job_queue on distribution_jobs(status,priority desc);

insert into profiles(id) select id from auth.users on conflict do nothing;
create function new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into profiles(id) values(new.id) on conflict do nothing; return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

-- Without this, the public anon key can read and write every table.
do $$ declare t text; begin for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I enable row level security',t); end loop; end $$;
do $$ declare r record; begin for r in select * from (values('profiles','id'),('artist_profiles','owner_id'),('songs','owner_id'),('releases','owner_id'),('subscriptions','user_id'),('subscription_credits','user_id'),('distribution_orders','user_id'),('payments','user_id'),('royalty_statements','user_id'),('artist_royalty_ledger','user_id'),('payout_requests','user_id')) v(t,c)
 loop execute format('create policy own_read on %I for select using (%I=auth.uid())',r.t,r.c); end loop; end $$;
create policy read_plans on subscription_plans for select using(active);
create policy read_packages on distribution_packages for select using(active);
create policy draft_insert on releases for insert with check(owner_id=auth.uid() and status='draft' and exists(select 1 from artist_profiles a where a.id=artist_id and a.owner_id=auth.uid()));
create policy draft_update on releases for update using(owner_id=auth.uid() and status='draft') with check(owner_id=auth.uid() and status='draft' and exists(select 1 from artist_profiles a where a.id=artist_id and a.owner_id=auth.uid()));

create function immutable() returns trigger language plpgsql as $$ begin raise exception 'ledger is append-only'; end $$;
create trigger ledger_lock before update or delete on artist_royalty_ledger for each row execute function immutable();

create function create_artist(p_name text) returns uuid language plpgsql security definer set search_path=public as $$
declare lim int; new_id uuid; begin
 perform 1 from profiles where id=auth.uid() and not suspended for update;
 if not found then raise exception 'not allowed'; end if;
 select coalesce(max(p.artist_profiles),1) into lim from subscriptions s join subscription_plans p on p.id=s.plan_id where s.user_id=auth.uid() and s.status='active' and s.current_period_end>now();
 if (select count(*) from artist_profiles where owner_id=auth.uid())>=lim then raise exception 'artist limit reached'; end if;
 insert into artist_profiles(owner_id,name) values(auth.uid(),p_name) returning id into new_id; return new_id; end $$;

create function create_order(p_user uuid,p_release uuid,p_package text,p_total numeric) returns table(payment_id uuid,amount numeric) language plpgsql security definer set search_path=public as $$
declare o uuid; k distribution_packages; begin
 perform 1 from releases r where r.id=p_release and r.owner_id=p_user and r.status in('draft','awaiting_payment') for update;
 if not found then raise exception 'release not available'; end if;
 select d.id into o from distribution_orders d where d.release_id=p_release and d.status<>'cancelled';
 if o is null then
  select * into strict k from distribution_packages where code=p_package and active;
  insert into distribution_orders(user_id,release_id,package_id,subtotal,discount,total) values(p_user,p_release,k.id,k.price,k.price-p_total,p_total) returning id into o;
  insert into payments(user_id,order_id,provider,amount) values(p_user,o,'flutterwave',p_total);
  update releases set status='awaiting_payment' where id=p_release;
 end if;
 return query select p.id,p.amount from payments p where p.order_id=o and p.status='pending'; end $$;

create function confirm_payment(p_payment uuid,p_tx text,p_amount numeric,p_currency text) returns void language plpgsql security definer set search_path=public as $$
declare pay payments; k distribution_packages; begin
 select * into pay from payments where id=p_payment and provider='flutterwave' for update;
 if not found or pay.amount<>p_amount or pay.currency<>p_currency then raise exception 'payment mismatch'; end if;
 if pay.status='paid' then return; end if;
 update payments set status='paid',provider_transaction_id=p_tx,verified_at=now() where id=pay.id;
 select p.* into k from distribution_orders o join distribution_packages p on p.id=o.package_id where o.id=pay.order_id;
 update distribution_orders set status='paid',paid_at=now(),processing_deadline=now()+make_interval(hours=>k.processing_target_hours) where id=pay.order_id;
 update releases set status='payment_confirmed' where id=(select release_id from distribution_orders where id=pay.order_id);
 insert into distribution_jobs(order_id,priority) values(pay.order_id,k.priority); end $$;
revoke execute on function create_order, confirm_payment from public, anon, authenticated;
grant execute on function create_order, confirm_payment to service_role;
