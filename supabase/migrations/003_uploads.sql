insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('audio','audio',false,209715200,array['audio/wav','audio/x-wav','audio/mpeg','audio/flac','audio/x-flac']),
('artwork','artwork',false,20971520,array['image/jpeg','image/png']);
create policy own_upload on storage.objects for insert to authenticated with check(bucket_id in('audio','artwork') and (storage.foldername(name))[1]=auth.uid()::text);
create policy own_files on storage.objects for select to authenticated using(bucket_id in('audio','artwork') and (storage.foldername(name))[1]=auth.uid()::text);

create table release_tracks(id uuid primary key default gen_random_uuid(), release_id uuid not null references releases on delete cascade, song_id uuid not null references songs, position int not null, unique(release_id,position));
alter table release_tracks enable row level security;
-- Releases are now created only by the server, after validation.
drop policy draft_insert on releases;
drop policy draft_update on releases;

create function create_release(p_user uuid,p_artist uuid,p_title text,p_audio text,p_meta jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare r uuid; s uuid; begin
 if not exists(select 1 from artist_profiles a join profiles p on p.id=a.owner_id where a.id=p_artist and a.owner_id=p_user and not p.suspended) then raise exception 'not allowed'; end if;
 insert into releases(owner_id,artist_id,title,metadata) values(p_user,p_artist,p_title,p_meta) returning id into r;
 insert into songs(owner_id,title,storage_path) values(p_user,p_title,p_audio) returning id into s;
 insert into release_tracks(release_id,song_id,position) values(r,s,1);
 return r; end $$;
revoke execute on function create_release from public, anon, authenticated;
grant execute on function create_release to service_role;
