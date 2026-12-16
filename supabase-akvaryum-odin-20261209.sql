-- Odin catalogue support for private family fish selection.
-- Apply after supabase-akvaryum-canlilar-20261207.sql.
-- Does not change scores, histories, share permissions, or account documents.
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';

create or replace function public.aquarium_species_selectable(kind text,unlocked boolean)
returns boolean language sql immutable set search_path=public as $$
 select coalesce(kind=any(array['clown','tang','butterfly','turtle','ray','seahorse','yellowtang','angelfish','mandarin','lionfish','puffer','gramma','firefish','triggerfish','octopus','jellyfish','shark','dolphin','royalblue','copperband','discus','betta','goldfish','guppy','neon','cardinal','anthias','goby','blenny','parrot','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cleanershrimp','hermitcrab','cuttlefish','swordfish','safiye','eel','angler','mantis','crab','lina','hammerhead','axolotl','catfish','megalodon','seal','penguin','mermaid','piriltop','blobfish','cloudlet','odin']) or (unlocked and kind=any(array['spongebob','patrick','mrkrabs','plankton','gary','squidward','sandy','captainotter','coralchef','pearljelly'])),false);
$$;
revoke all on function public.aquarium_species_selectable(text,boolean) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
