-- The years someone visited a country, as many as they like. A stamp without
-- any still counts; removing the stamp removes its years
create table country_visits (
  user_id uuid not null,
  code text not null,
  year smallint not null check (year between 1900 and 2100),
  primary key (user_id, code, year),
  foreign key (user_id, code) references user_countries (user_id, code) on delete cascade
);

alter table country_visits enable row level security;

create policy "Users can read own visits"
  on country_visits for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own visits"
  on country_visits for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own visits"
  on country_visits for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on country_visits from anon;
grant select, insert, delete on country_visits to authenticated;
