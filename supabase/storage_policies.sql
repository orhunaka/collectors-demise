-- Storage rules for the 'creations' bucket (Creator's Dashboard images)
-- upload: only into your own folder, at most 20 files
-- delete: only your own files (used when a player deletes their account)
create policy "creations delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'creations' and (storage.foldername(name))[1] = (auth.uid())::text);
-- delete: admins may remove the picture of any design they delete (public.cd_am_admin)
drop policy if exists "creations admin delete" on storage.objects;
create policy "creations admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'creations' and public.cd_am_admin());
