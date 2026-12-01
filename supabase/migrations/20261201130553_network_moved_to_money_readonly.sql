-- Source Network retirement only. Money/Work/Social/Care remain writable.
begin;
create or replace function public.kw_network_read_only_after_move() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 raise exception using errcode='55000', message='Network se ha trasladado a Money. Abre https://money.karmawebs.com/?seccion=network/dashboard';
end;
$$;
revoke all on function public.kw_network_read_only_after_move() from public,anon,authenticated;
create trigger network_moved_readonly before insert or update or delete on public.kw_network_packages for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_settings for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_hosts for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_domains for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_contracts for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_services for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_renewals for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_issues for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_imports for each statement execute function public.kw_network_read_only_after_move();
create trigger network_moved_readonly before insert or update or delete on public.kw_network_money_links for each statement execute function public.kw_network_read_only_after_move();
commit;
