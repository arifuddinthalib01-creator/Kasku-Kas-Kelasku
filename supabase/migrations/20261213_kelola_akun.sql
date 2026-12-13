-- Menu "Kelola Akun" untuk pemilik aplikasi: lihat semua kelas yang memakai Kasku,
-- atur kode pendaftaran Wali Kelas, dan nonaktifkan/aktifkan sebuah kelas.

create table if not exists private.platform_admins (user_id uuid primary key references auth.users on delete cascade);
insert into private.platform_admins(user_id)
  select id from auth.users where email = 'arifuddinmm01@gmail.com' on conflict do nothing;

alter table public.classes add column if not exists active boolean not null default true;

-- Kelas nonaktif = semua aturan RLS (yang memakai my_class) tidak memberi akses lagi.
create or replace function private.my_class() returns uuid language sql stable security definer set search_path = '' as $$
  select p.class_id from public.profiles p join public.classes c on c.id = p.class_id
  where p.id = (select auth.uid()) and c.active $$;

create or replace function public.is_platform_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.platform_admins where user_id = (select auth.uid())) $$;

create or replace function public.platform_classes()
returns table (id uuid, name text, school_year text, active boolean, created_at timestamptz, wali text, wali_email text, users bigint, students bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Hanya pengelola aplikasi'; end if;
  return query
  select c.id, c.name, c.school_year, c.active, c.created_at,
    (select string_agg(p.full_name, ', ') from public.profiles p where p.class_id = c.id and p.role = 'admin'),
    (select string_agg(u.email::text, ', ') from public.profiles p join auth.users u on u.id = p.id where p.class_id = c.id and p.role = 'admin'),
    (select count(*) from public.profiles p where p.class_id = c.id),
    (select count(*) from public.students s where s.class_id = c.id)
  from public.classes c order by c.created_at desc;
end $$;

create or replace function public.platform_set_class_active(p_class uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Hanya pengelola aplikasi'; end if;
  update public.classes set active = p_active where id = p_class;
end $$;

create or replace function public.platform_code() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Hanya pengelola aplikasi'; end if;
  return (select value from private.app_config where key = 'teacher_code');
end $$;

-- create_class membandingkan dengan upper(trim(kode)), jadi kode disimpan dalam huruf besar.
create or replace function public.platform_set_code(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'Hanya pengelola aplikasi'; end if;
  if length(trim(coalesce(p_code, ''))) < 4 then raise exception 'Kode minimal 4 karakter'; end if;
  update private.app_config set value = upper(trim(p_code)) where key = 'teacher_code';
end $$;

revoke all on function public.is_platform_admin(), public.platform_classes(), public.platform_set_class_active(uuid, boolean),
  public.platform_code(), public.platform_set_code(text) from public, anon;
grant execute on function public.is_platform_admin(), public.platform_classes(), public.platform_set_class_active(uuid, boolean),
  public.platform_code(), public.platform_set_code(text) to authenticated;
