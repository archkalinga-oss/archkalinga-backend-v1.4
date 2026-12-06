BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT format('SELECT %L || md5(coalesce(string_agg(to_jsonb(t)::text, chr(10) ORDER BY id), '''')) FROM public.%I t', tablename || ':', tablename)
FROM pg_tables WHERE schemaname='public' AND tablename <> 'typeorm_migrations'
ORDER BY tablename
\gexec
COMMIT;
