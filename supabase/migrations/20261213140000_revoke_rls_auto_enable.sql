-- Private Chat: harden the platform-provided rls_auto_enable() helper.
-- It is only meant to run as an event trigger, never as a public RPC endpoint.
-- Paste into Supabase Dashboard → SQL Editor (or run it with the Supabase CLI).

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
