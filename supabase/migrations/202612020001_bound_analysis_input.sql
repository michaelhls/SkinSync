create or replace function public.analyze_products(items jsonb, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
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
  if octet_length(items::text)>200000 then raise exception 'Data produk terlalu besar. Kurangi panjang komposisi.'; end if;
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
      if item->>'confirmed' is distinct from 'true'
        or jsonb_typeof(item->'name') is distinct from 'string'
        or jsonb_typeof(item->'inci') is distinct from 'string'
        or length(coalesce(item->>'name',''))>160
        or length(coalesce(item->>'inci',''))>12000
        or length(trim(coalesce(item->>'name',''))) not between 1 and 160
        or length(trim(coalesce(item->>'inci',''))) not between 10 and 12000 then
        raise exception 'Periksa dan konfirmasi komposisi hasil pindai terlebih dahulu.';
      end if;
      scanned:=true;
      item:=jsonb_build_object('id',ident,'name',trim(item->>'name'),'inci',trim(item->>'inci'),'origin','scan');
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

