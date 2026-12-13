-- Akun demo di project yang sama: satu kelas demo (id di private.app_config 'demo_class'),
-- 3 akun terkunci, kuota, dan reset tiap 00.00 WITA yang HANYA menyentuh kelas demo.

alter table public.classes add column if not exists is_demo boolean not null default false;

-- Penanda demo tidak boleh diubah dari aplikasi (kalau bisa, kelas asli ikut kena kuota).
create or replace function private.demo_guard_class() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('kasku.demo_reset', true) = 'on' then return new; end if;
  if new.is_demo is distinct from old.is_demo then raise exception 'Penanda kelas demo tidak dapat diubah'; end if;
  return new;
end $$;
drop trigger if exists demo_guard_class on public.classes;
create trigger demo_guard_class before update on public.classes for each row execute function private.demo_guard_class();

-- Kuota khusus kelas demo (kelas asli tidak dibatasi).
create or replace function private.demo_quota() returns trigger language plpgsql security definer set search_path = '' as $$
declare lim int; n int;
begin
  if current_setting('kasku.demo_reset', true) = 'on' then return new; end if;
  if not exists (select 1 from public.classes where id = new.class_id and is_demo) then return new; end if;
  if tg_table_name = 'invitations' then raise exception 'Akun demo tidak dapat mengundang pengguna'; end if;
  lim := case tg_table_name when 'students' then 50 when 'payments' then 3000 when 'transactions' then 300 else 100 end;
  execute format('select count(*) from public.%I where class_id = $1', tg_table_name) into n using new.class_id;
  if n >= lim then raise exception 'Batas akun demo: maksimal % data %', lim, tg_table_name; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['students','payments','transactions','periods','invitations'] loop
    execute format('drop trigger if exists demo_quota on public.%I', t);
    execute format('create trigger demo_quota before insert on public.%I for each row execute function private.demo_quota()', t);
  end loop;
end $$;

-- Akun demo terkunci.
create or replace function private.is_demo_email(e text) returns boolean language sql immutable set search_path = '' as $$
  select lower(e) in ('walikelas.demo@kasku.local', 'bendahara.demo@kasku.local', 'siswa.demo@kasku.local') $$;

create or replace function private.demo_protect_accounts() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('kasku.demo_reset', true) = 'on' or not private.is_demo_email(old.email) then
    return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Akun demo tidak dapat dihapus'; end if;
  if new.encrypted_password is distinct from old.encrypted_password or new.email is distinct from old.email then
    raise exception 'Kata sandi dan email akun demo tidak dapat diubah'; end if;
  return new;
end $$;
drop trigger if exists demo_protect_accounts on auth.users;
create trigger demo_protect_accounts before update or delete on auth.users for each row execute function private.demo_protect_accounts();

create or replace function private.demo_protect_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('kasku.demo_reset', true) = 'on'
     or not private.is_demo_email((select email from auth.users where id = old.id)) then
    return case when tg_op = 'DELETE' then old else new end; end if;
  if tg_op = 'DELETE' then raise exception 'Akses akun demo tidak dapat dicabut'; end if;
  if new.role is distinct from old.role or new.class_id is distinct from old.class_id then raise exception 'Peran akun demo tidak dapat diubah'; end if;
  return new;
end $$;
drop trigger if exists demo_protect_profile on public.profiles;
create trigger demo_protect_profile before update or delete on public.profiles for each row execute function private.demo_protect_profile();

-- Buat akun demo, atau kembalikan kata sandinya bila sudah ada.
create or replace function private.demo_user(p_email text, p_name text, p_pw text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from auth.users where email = p_email;
  if v is not null then
    update auth.users set encrypted_password = extensions.crypt(p_pw, extensions.gen_salt('bf', 10)), updated_at = now() where id = v;
    return v;
  end if;
  v := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v, 'authenticated', 'authenticated', p_email,
    extensions.crypt(p_pw, extensions.gen_salt('bf', 10)), now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_name), now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v::text, v, jsonb_build_object('sub', v::text, 'email', p_email, 'email_verified', true, 'phone_verified', false), 'email', now(), now(), now());
  return v;
end $$;

create or replace function private.demo_reset() returns void language plpgsql security definer set search_path = '' as $$
declare
  cid uuid; wali uuid; bend uuid; sis uuid; sid uuid; pid uuid; s record;
  today date := (now() at time zone 'Asia/Makassar')::date;
  y int := extract(year from today)::int - case when extract(month from today) < 7 then 1 else 0 end;
  wk date; w int := 0; nweeks int; i int; d int;
  bln text[] := array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  nama text[] := array['Adelia Putri','Bagas Saputra','Citra Ramadhani','Dimas Prasetyo','Eka Wulandari','Fajar Nugroho','Gita Anjani','Hafiz Maulana',
    'Indah Permatasari','Joko Santoso','Kirana Ayu','Lukman Hakim','Maya Sari','Nanda Pratama','Olivia Putri','Putra Wijaya','Qori Amalia','Rizky Ananda',
    'Salsabila Zahra','Teguh Firmansyah','Umi Kalsum','Vino Ardiansyah','Wulan Dari','Yoga Pratama','Zahra Aulia','Aditya Nugraha','Bunga Lestari',
    'Cahya Kurniawan','Dinda Maharani','Erlangga Putra'];
begin
  perform set_config('kasku.demo_reset', 'on', true);
  cid := (select value::uuid from private.app_config where key = 'demo_class');
  if cid is null or not exists (select 1 from public.classes where id = cid and is_demo) then
    insert into public.classes(name, school_year, is_demo) values ('XI Demo', y || '/' || (y + 1), true) returning id into cid;
    insert into private.app_config(key, value) values ('demo_class', cid::text)
      on conflict (key) do update set value = excluded.value;
  end if;

  -- Hapus data, HANYA kelas demo.
  delete from public.payments where class_id = cid;
  delete from public.transactions where class_id = cid;
  delete from public.periods where class_id = cid;
  delete from public.invitations where class_id = cid;
  delete from public.profiles where class_id = cid and not private.is_demo_email((select email from auth.users u where u.id = profiles.id));
  delete from public.students where class_id = cid;

  update public.classes set name = 'XI Demo', school_year = y || '/' || (y + 1), active = true where id = cid;
  insert into public.cash_settings(class_id, amount, frequency, pay_day, school_year) values (cid, 5000, 'Mingguan', 'Jumat', y || '/' || (y + 1))
    on conflict (class_id) do update set amount = 5000, frequency = 'Mingguan', pay_day = 'Jumat', school_year = excluded.school_year, updated_at = now();

  for i in 1..array_length(nama, 1) loop
    insert into public.students(class_id, seq_no, nis, full_name, gender, active)
    values (cid, i, (24100 + i)::text, nama[i], case when i % 2 = 0 then 'L' else 'P' end, true);
  end loop;
  -- Siswa demo = siswa nomor 1, rajin membayar.
  sis := (select id from public.students where class_id = cid and seq_no = 1);

  wali := private.demo_user('walikelas.demo@kasku.local', 'Wali Kelas Demo', 'demo1234');
  bend := private.demo_user('bendahara.demo@kasku.local', 'Bendahara Demo', 'demo1234');
  sid  := private.demo_user('siswa.demo@kasku.local', 'Adelia Putri', 'demo1234');
  insert into public.profiles(id, full_name, role, class_id, student_id) values
    (wali, 'Wali Kelas Demo', 'admin', cid, null), (bend, 'Bendahara Demo', 'bendahara', cid, null), (sid, 'Adelia Putri', 'siswa', cid, sis)
    on conflict (id) do update set full_name = excluded.full_name, role = excluded.role, class_id = excluded.class_id, student_id = excluded.student_id;

  -- Periode mingguan seperti makePeriods() di App.jsx: Senin pertama mulai 1 Juli.
  wk := make_date(y, 7, 1); wk := wk + ((8 - extract(dow from wk)::int) % 7);
  nweeks := greatest(0, (today - wk) / 7 + 1);
  while wk <= today loop
    insert into public.periods(class_id, label, starts_on, ends_on)
    values (cid, 'Minggu ' || extract(day from wk)::int || ' ' || bln[extract(month from wk)::int] || ' ' || extract(year from wk)::int, wk, wk + 6)
    returning id into pid;
    for s in select id, seq_no from public.students where class_id = cid loop
      if w >= nweeks - 2 then
        -- 2 minggu terakhir: per hari (Rp1.000), cocok dengan tabel centang harian.
        for d in 0..4 loop
          if wk + d <= today and (s.seq_no = 1 or (s.seq_no * 3 + d * 5 + w) % 7 <> 0) then
            insert into public.payments(class_id, student_id, period_id, paid_on, amount, recorded_by) values (cid, s.id, pid, wk + d, 1000, bend);
          end if;
        end loop;
      elsif s.seq_no = 1 or (s.seq_no * 7 + w * 3) % 10 < 8 then
        insert into public.payments(class_id, student_id, period_id, paid_on, amount, recorded_by) values (cid, s.id, pid, wk + 4, 5000, bend);
      elsif (s.seq_no + w) % 3 = 0 then
        insert into public.payments(class_id, student_id, period_id, paid_on, amount, recorded_by) values (cid, s.id, pid, wk + 4, 3000, bend);
      end if;
    end loop;
    w := w + 1; wk := wk + 7;
  end loop;

  -- Pemasukan/pengeluaran contoh tiap bulan.
  wk := make_date(y, 7, 1);
  while wk <= today loop
    insert into public.transactions(class_id, tx_date, description, category, tx_type, amount, recorded_by) values
      (cid, least(wk + 9, today), 'Fotokopi lembar kerja', 'Fotokopi', 'keluar', 15000, wali),
      (cid, least(wk + 16, today), 'Sapu dan cairan pembersih', 'Alat kebersihan', 'keluar', 25000, bend);
    if extract(month from wk)::int % 2 = 0 then
      insert into public.transactions(class_id, tx_date, description, category, tx_type, amount, recorded_by)
      values (cid, least(wk + 20, today), 'Konsumsi rapat kelas', 'Konsumsi', 'keluar', 60000, bend);
    end if;
    wk := (wk + interval '1 month')::date;
  end loop;
  insert into public.transactions(class_id, tx_date, description, category, tx_type, amount, recorded_by)
  values (cid, make_date(y, 8, 15), 'Sumbangan orang tua untuk 17 Agustus', 'Sumbangan', 'masuk', 150000, wali);

  delete from public.audit_logs where class_id = cid;
end $$;

revoke execute on function private.demo_guard_class(), private.demo_quota(), private.demo_protect_accounts(), private.demo_protect_profile(),
  private.demo_user(text, text, text), private.demo_reset() from public, anon, authenticated;

select private.demo_reset();

create extension if not exists pg_cron;
select cron.unschedule('kasku-demo-reset') where exists (select 1 from cron.job where jobname = 'kasku-demo-reset');
select cron.schedule('kasku-demo-reset', '0 16 * * *', 'select private.demo_reset()');  -- 16.00 UTC = 00.00 WITA
