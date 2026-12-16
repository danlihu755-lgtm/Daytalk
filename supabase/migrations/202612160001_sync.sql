-- A single compare-and-swap per device sync, with read models for reporting.
create table public.daytalk_sync (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check(revision >= 0),
  payload jsonb not null default '{}'::jsonb check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=800000),
  updated_at timestamptz not null default now()
);
alter table public.daytalk_sync enable row level security;
revoke all on public.daytalk_sync from public,anon,authenticated;
grant select,insert,update on public.daytalk_sync to authenticated;
create policy own_state on public.daytalk_sync for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create or replace function public.daytalk_save(expected_revision bigint, next_state jsonb, word_details jsonb, question_details jsonb)
 returns bigint language plpgsql security invoker set search_path='' as $$
declare
  uid uuid:=auth.uid();
  ver bigint;
  prev jsonb;
begin
  if uid is null or expected_revision is null or jsonb_typeof(next_state->'progress') is distinct from 'array'
   or jsonb_array_length(next_state->'progress') not between 1 and 365
   or jsonb_typeof(next_state->'words') is distinct from 'array'
   or jsonb_typeof(next_state->'mistakes') is distinct from 'array'
   or jsonb_typeof(next_state->'dates') is distinct from 'array' then
    raise exception 'invalid study state';
  end if;
  insert into public.daytalk_sync(user_id) values(uid) on conflict do nothing;
  select revision,payload into strict ver,prev from public.daytalk_sync where user_id=uid for update;
  if ver<>expected_revision then return -1; end if;
  if prev=next_state then return ver; end if;
  update public.daytalk_sync set payload=next_state,revision=ver+1,updated_at=now() where user_id=uid;

  insert into public.lesson_progress(user_id,lesson_id,status,progress_seconds,playback_rate,answers,completed_at,updated_at)
   select uid,case when idx<10 then '0'||idx else idx::text end,
     case when (p->>'done')::boolean then 'completed'
          when (p->>'started')::boolean or (p->>'heard')::boolean or (p->>'pos')::numeric>0 or jsonb_array_length(p->'spoken')>0 then 'in_progress'
          else 'not_started' end, floor((p->>'pos')::numeric)::int,(next_state->>'speed')::numeric,p,
     case when (p->>'done')::boolean then now() end,now()
   from jsonb_array_elements(next_state->'progress') with ordinality as a(p,idx)
   where prev->'progress'->((idx-1)::int) is distinct from p
      or (idx-1=(next_state->>'day')::int and prev->'speed' is distinct from next_state->'speed')
   on conflict(user_id,lesson_id) do update set status=excluded.status, progress_seconds=excluded.progress_seconds,
    playback_rate=excluded.playback_rate, answers=excluded.answers,updated_at=now(),
    completed_at=coalesce(public.lesson_progress.completed_at,excluded.completed_at);
  if prev->'dates' is distinct from next_state->'dates' then
    insert into public.daily_checkins(user_id,checkin_date)
    select uid,v::date from jsonb_array_elements_text(next_state->'dates') v on conflict do nothing;
  end if;
  if prev->'words' is distinct from next_state->'words' then
    delete from public.vocabulary_items a where a.user_id=uid and not exists
      (select from jsonb_array_elements(next_state->'words') b where b->>'w'=a.word);
    insert into public.vocabulary_items(user_id,word,source_lesson,mastered,ipa,meaning,context_sentence)
    select uid, v->>'w',((v->>'j')::int+1)::text,(v->>'mastered')::boolean,
      word_details->(v->>'w')->>0,word_details->(v->>'w')->>1,word_details->(v->>'w')->>2
    from jsonb_array_elements(next_state->'words') v
    on conflict(user_id,word) do update set mastered=excluded.mastered, source_lesson=excluded.source_lesson,
      ipa=coalesce(excluded.ipa,public.vocabulary_items.ipa),meaning=coalesce(excluded.meaning,public.vocabulary_items.meaning),
      context_sentence=coalesce(excluded.context_sentence,public.vocabulary_items.context_sentence);
  end if;
  if prev->'mistakes' is distinct from next_state->'mistakes' then
    delete from public.mistake_items a where a.user_id=uid and a.question_id like 'quiz-%'
      and not (next_state->'mistakes' ? substr(a.question_id,6));
    insert into public.mistake_items(user_id,lesson_id,question_id,prompt,selected_answer,correct_answer)
    select uid,(split_part(v,'-',1)::int+1)::text,'quiz-'||v,question_details->v->>0,
      question_details->v->>1,question_details->v->>2
    from jsonb_array_elements_text(next_state->'mistakes') v on conflict(user_id,lesson_id,question_id) do nothing;
  end if;
  return ver+1;
end $$;
revoke all on function public.daytalk_save(bigint,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.daytalk_save(bigint,jsonb,jsonb,jsonb) to authenticated;
-- Short-lived, hashed registration throttle. No email, password or raw IP stored.
create table public.daytalk_signup_quota (
  bucket text primary key, hits int not null, expiry timestamptz not null
);
alter table public.daytalk_signup_quota enable row level security;
revoke all on public.daytalk_signup_quota from public,anon,authenticated;
grant select,insert,update,delete on public.daytalk_signup_quota to service_role;
create or replace function public.daytalk_admit(k text) returns boolean language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 delete from public.daytalk_signup_quota where expiry<now();
 insert into public.daytalk_signup_quota(bucket,hits,expiry) values(k,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=public.daytalk_signup_quota.hits+1 returning hits into n;
 return n<=8;
end $$;
revoke all on function public.daytalk_admit(text) from public,anon,authenticated;
grant execute on function public.daytalk_admit(text) to service_role;
