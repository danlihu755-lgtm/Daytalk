begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id) values(auth.uid());
set local role authenticated;
do $$ declare
v jsonb:='{"progress":[{"pos":31.4,"done":false,"started":true,"spoken":[],"answers":[0]}],"day":0,"speed":0.8,"dates":["2026-12-16"],"words":[{"w":"come","j":0,"mastered":false}],"mistakes":["0-0"]}';
begin
if public.daytalk_save(0,v,'{"come":["test","来","come up"]}','{"0-0":["why","a","b"]}')<>1 then raise exception 'could not save'; end if;
if public.daytalk_save(0,v,'{}','{}')<>-1 then raise exception 'conflict'; end if;
if not exists(select from lesson_progress where progress_seconds=31 and playback_rate=0.8 and answers->'answers'='[0]') or not exists(select from daily_checkins where checkin_date='2026-12-16') or not exists(select from vocabulary_items where meaning='来') or not exists(select from mistake_items where selected_answer='a') then raise exception 'projection'; end if;
if public.daytalk_save(1,v||'{"words":[],"mistakes":[]}','{}','{}')<>2 then raise exception 'version'; end if;
if exists(select from vocabulary_items) or exists(select from mistake_items) then raise exception 'removal';end if;
perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
if exists(select from daytalk_sync) or exists(select from daily_checkins) or exists(select from lesson_progress) then raise exception 'account isolation';end if;
end $$;
select 'all checks passed' as result;
rollback;
