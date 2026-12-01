-- Run ONLY before target writes, or after reconciling all target changes back to source.
begin;
drop trigger if exists network_moved_readonly on public.kw_network_packages;
drop trigger if exists network_moved_readonly on public.kw_network_settings;
drop trigger if exists network_moved_readonly on public.kw_network_hosts;
drop trigger if exists network_moved_readonly on public.kw_network_domains;
drop trigger if exists network_moved_readonly on public.kw_network_contracts;
drop trigger if exists network_moved_readonly on public.kw_network_services;
drop trigger if exists network_moved_readonly on public.kw_network_renewals;
drop trigger if exists network_moved_readonly on public.kw_network_issues;
drop trigger if exists network_moved_readonly on public.kw_network_imports;
drop trigger if exists network_moved_readonly on public.kw_network_money_links;
commit;
