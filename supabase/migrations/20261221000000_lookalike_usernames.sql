-- Look-alike usernames count as the same name.
--
-- Usernames were already unique regardless of case (profiles_username_key on lower(username)).
-- This also stops one player passing as another on the leaderboards with digits that look like
-- letters or with extra underscores: "Donk", "D0nk", "d0n_k" and "DONK" are all one name now.
--   0 -> o   1 -> l   i -> l   3 -> e   4 -> a   5 -> s   7 -> t   8 -> b   _ removed
-- (i and l are folded together because they look the same in many fonts.)

alter table public.profiles
  add column username_key text
  generated always as (translate(lower(username), '01i34578_', 'olleastb')) stored;

create unique index profiles_username_lookalike_key on public.profiles (username_key);

comment on column public.profiles.username_key is
  'The username with case and look-alike characters folded together; unique, so look-alike names cannot coexist.';
