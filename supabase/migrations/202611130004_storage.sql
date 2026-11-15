insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "product images public read"
  on storage.objects for select
  using (bucket_id = 'product-images');

create policy "product images admin insert"
  on storage.objects for insert
  with check (bucket_id = 'product-images'
    and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "product images admin update"
  on storage.objects for update
  using (bucket_id = 'product-images'
    and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "product images admin delete"
  on storage.objects for delete
  using (bucket_id = 'product-images'
    and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));