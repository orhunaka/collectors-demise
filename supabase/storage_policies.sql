-- Storage rules for the 'creations' bucket (Creator's Dashboard images)
-- upload: only into your own folder, at most 20 files
-- delete: only your own files (used when a player deletes their account)
create policy "creations delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'creations' and (storage.foldername(name))[1] = (auth.uid())::text);
