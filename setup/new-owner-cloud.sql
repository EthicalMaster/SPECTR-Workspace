-- Run once in your own dedicated Supabase project SQL Editor. No existing table or policy is altered.
BEGIN;
CREATE TABLE public.spectr_records (
 id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 150),
 version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
 body jsonb NOT NULL
);
ALTER TABLE public.spectr_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.spectr_records FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.spectr_records TO authenticated;
CREATE POLICY spectr_records_owner ON public.spectr_records
 FOR ALL TO authenticated
 USING ((SELECT auth.uid()) = 'YOUR_DEDICATED_AUTH_USER_UUID'::uuid)
 WITH CHECK ((SELECT auth.uid()) = 'YOUR_DEDICATED_AUTH_USER_UUID'::uuid);
CREATE POLICY spectr_private_owner ON storage.objects
 FOR ALL TO authenticated
 USING (bucket_id = 'spectr-private' AND (SELECT auth.uid()) = 'YOUR_DEDICATED_AUTH_USER_UUID'::uuid)
 WITH CHECK (bucket_id = 'spectr-private' AND (SELECT auth.uid()) = 'YOUR_DEDICATED_AUTH_USER_UUID'::uuid);
COMMIT;
