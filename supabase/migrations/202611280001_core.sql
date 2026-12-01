create table public.products (
  id text primary key, brand text not null, name text not null, category text not null,
  actives text not null, inci text not null check(length(inci) between 10 and 12000),
  source_url text not null check(source_url like 'https://%'), market text not null,
  reviewed_on date not null, eligible boolean not null default false
);
create table public.rules (
  id text primary key, product_a text not null references public.products(id),
  product_b text not null references public.products(id), title text not null,
  explanation text not null, guidance text not null, source_url text not null,
  scope text not null, exceptions text not null, reviewed_on date not null,
  review_status text not null check(review_status in ('source_checked','draft')),
  check(product_a <> product_b), unique(product_a, product_b)
);
create table public.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  trial_remaining integer not null default 1 check(trial_remaining between 0 and 1),
  credits integer not null default 0 check(credits >= 0),
  bonus_awarded boolean not null default false
);
create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_key uuid not null, input_hash text not null, result jsonb,
  status text not null default 'pending' check(status in ('pending','complete')),
  created_at timestamptz not null default now(), completed_at timestamptz,
  unique(user_id, request_key)
);
create unique index one_pending_comparison on public.comparisons(user_id) where status='pending';
create table public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  comparison_id uuid references public.comparisons(id) on delete set null,
  event text not null check(event in ('bonus','trial','credit')),
  delta integer not null, created_at timestamptz not null default now(),
  unique(comparison_id)
);
create index ledger_user on public.credit_ledger(user_id);

alter table public.products enable row level security;
alter table public.rules enable row level security;
alter table public.wallets enable row level security;
alter table public.comparisons enable row level security;
alter table public.credit_ledger enable row level security;
grant select on public.products,public.rules to anon,authenticated;
grant select on public.wallets,public.comparisons,public.credit_ledger to authenticated;
revoke insert,update,delete on public.products,public.rules,public.wallets,public.comparisons,public.credit_ledger from anon,authenticated;
create policy catalogue_read on public.products for select to anon,authenticated using(true);
create policy rules_read on public.rules for select to anon,authenticated using(review_status='source_checked');
create policy wallet_own on public.wallets for select to authenticated using(user_id=(select auth.uid()));
create policy comparison_own on public.comparisons for select to authenticated using(user_id=(select auth.uid()));
create policy ledger_own on public.credit_ledger for select to authenticated using(user_id=(select auth.uid()));

create function public.wallet_status() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); w public.wallets; pending_id uuid; verified boolean;
begin
  if u is null then raise exception 'Silakan masuk untuk melanjutkan.'; end if;
  insert into public.wallets(user_id) values(u) on conflict do nothing;
  select * into w from public.wallets where user_id=u for update;
  select (email_confirmed_at is not null and not coalesce(is_anonymous,false)) into verified from auth.users where id=u;
  if verified and not w.bonus_awarded then
    update public.wallets set credits=credits+2,bonus_awarded=true where user_id=u returning * into w;
    insert into public.credit_ledger(user_id,event,delta) values(u,'bonus',2);
  end if;
  select id into pending_id from public.comparisons where user_id=u and status='pending';
  return jsonb_build_object('trial',w.trial_remaining,'credits',w.credits,'bonus_awarded',w.bonus_awarded,
    'available',greatest(0,w.trial_remaining+w.credits-case when pending_id is null then 0 else 1 end),
    'pending_id',pending_id);
end $$;
revoke all on function public.wallet_status() from public,anon;
grant execute on function public.wallet_status() to authenticated;

create function public.analyze_products(items jsonb, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); w public.wallets; cached public.comparisons; incoming_hash text;
  canonical jsonb:='[]'; item jsonb; p public.products; seen text[]:='{}'; ident text;
  groups text[]; names text[]:=array['Retinol','Glycolic acid','Salicylic acid','Niacinamide','Hyaluronic acid'];
  patterns text[]:=array['\mretinol\M','\mglycolic acid\M','\msalicylic acid\M','\mniacinamide\M','\m(sodium hyaluronate|hyaluronic acid)\M'];
  pairs jsonb:='[]'; findings jsonb; match_rule public.rules; a jsonb; b jsonb; output jsonb; cid uuid;
  i integer; j integer; k integer; warning_count integer:=0; scanned boolean:=false;
  stacked jsonb:='[]'; n integer;
begin
  if u is null then raise exception 'Silakan masuk untuk melanjutkan.'; end if;
  if request_id is null or jsonb_typeof(items) is distinct from 'array' then raise exception 'Pilihan produk tidak valid.'; end if;
  if jsonb_array_length(items) not between 2 and 3 then raise exception 'Pilih 2–3 produk.'; end if;
  incoming_hash:=md5(items::text);
  perform public.wallet_status();
  select * into w from public.wallets where user_id=u for update;
  select * into cached from public.comparisons where user_id=u and request_key=request_id;
  if found then
    if cached.input_hash<>incoming_hash then raise exception 'Permintaan berubah. Tinjau pilihan dan coba lagi.'; end if;
    if cached.result is null then raise exception 'Hasil ini sudah kedaluwarsa. Buat perbandingan baru.'; end if;
    return jsonb_build_object('id',cached.id,'result',cached.result,'status',cached.status);
  end if;
  if exists(select 1 from public.comparisons where user_id=u and status='pending') then
    raise exception 'Lanjutkan hasil sebelumnya sebelum membuat perbandingan baru.';
  end if;
  if w.trial_remaining+w.credits<1 then raise exception 'Kesempatan habis. Masuk atau lihat halaman kredit.'; end if;
  for item in select value from jsonb_array_elements(items) loop
    if jsonb_typeof(item) is distinct from 'object' then raise exception 'Produk tidak valid.'; end if;
    ident:=item->>'id';
    if ident is null or length(ident)>80 or ident=any(seen) then raise exception 'Pilih produk yang berbeda.'; end if;
    seen:=array_append(seen,ident);
    if item->>'origin'='catalog' then
      select * into p from public.products where id=ident and eligible;
      if not found then raise exception 'Produk katalog belum layak dianalisis.'; end if;
      item:=jsonb_build_object('id',p.id,'name',p.name,'inci',p.inci,'origin','catalog','source_url',p.source_url);
    elsif item->>'origin'='scan' then
      if item->>'confirmed' is distinct from 'true' or length(trim(coalesce(item->>'name',''))) not between 1 and 160
        or length(trim(coalesce(item->>'inci',''))) not between 10 and 12000 then
        raise exception 'Periksa dan konfirmasi komposisi hasil pindai terlebih dahulu.';
      end if;
      scanned:=true;
      item:=jsonb_build_object('id',ident,'name',item->>'name','inci',item->>'inci','origin','scan');
    else raise exception 'Asal produk tidak valid.';
    end if;
    groups:='{}';
    for k in 1..5 loop
      if item->>'inci' ~* patterns[k] then groups:=array_append(groups,names[k]); end if;
    end loop;
    item:=item||jsonb_build_object('groups',to_jsonb(groups));
    canonical:=canonical||jsonb_build_array(item);
  end loop;
  for i in 0..jsonb_array_length(canonical)-2 loop
    for j in i+1..jsonb_array_length(canonical)-1 loop
      a:=canonical->i; b:=canonical->j; findings:='[]';
      if a->>'origin'='catalog' and b->>'origin'='catalog' then
        for match_rule in select * from public.rules where review_status='source_checked' and
          ((product_a=a->>'id' and product_b=b->>'id') or (product_b=a->>'id' and product_a=b->>'id')) loop
          findings:=findings||jsonb_build_array(to_jsonb(match_rule)); warning_count:=warning_count+1;
        end loop;
      end if;
      pairs:=pairs||jsonb_build_array(jsonb_build_object('a',a->>'name','b',b->>'name','findings',findings,
        'limited',a->>'origin'='scan' or b->>'origin'='scan'));
    end loop;
  end loop;
  for k in 1..5 loop
    select count(*) into n from jsonb_array_elements(canonical) entry where entry->'groups' ? names[k];
    if n>1 then stacked:=stacked||jsonb_build_array(jsonb_build_object('name',names[k],'count',n)); end if;
  end loop;
  output:=jsonb_build_object('version','2026-11-28','products',canonical,'pairs',pairs,'stacked',stacked,
    'warning_count',warning_count,'limited',scanned,'created_at',now());
  insert into public.comparisons(user_id,request_key,input_hash,result) values(u,request_id,incoming_hash,output) returning id into cid;
  return jsonb_build_object('id',cid,'result',output,'status','pending');
end $$;
revoke all on function public.analyze_products(jsonb,uuid) from public,anon;
grant execute on function public.analyze_products(jsonb,uuid) to authenticated;

create function public.acknowledge_result(comparison_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c public.comparisons; w public.wallets;
begin
  if u is null then raise exception 'Sesi berakhir. Silakan masuk kembali.'; end if;
  select * into w from public.wallets where user_id=u for update;
  if not found then raise exception 'Saldo tidak ditemukan.'; end if;
  select * into c from public.comparisons where id=comparison_id and user_id=u for update;
  if not found then raise exception 'Hasil tidak ditemukan.'; end if;
  if c.status='complete' then return public.wallet_status(); end if;
  if w.trial_remaining>0 then
    update public.wallets set trial_remaining=0 where user_id=u;
    insert into public.credit_ledger(user_id,comparison_id,event,delta) values(u,c.id,'trial',-1);
  elsif w.credits>0 then
    update public.wallets set credits=credits-1 where user_id=u;
    insert into public.credit_ledger(user_id,comparison_id,event,delta) values(u,c.id,'credit',-1);
  else raise exception 'Saldo tidak cukup.';
  end if;
  update public.comparisons set status='complete',completed_at=now() where id=c.id;
  return public.wallet_status();
end $$;
revoke all on function public.acknowledge_result(uuid) from public,anon;
grant execute on function public.acknowledge_result(uuid) to authenticated;
