-- Preserve existing plain-text descriptions as JSON strings, without adding an owner/table.
DROP INDEX tasks_search_idx;
ALTER TABLE tasks ALTER COLUMN description DROP DEFAULT;
ALTER TABLE tasks ALTER COLUMN description TYPE jsonb USING to_jsonb(description);
ALTER TABLE tasks ALTER COLUMN description SET DEFAULT '""'::jsonb;
ALTER TABLE tasks ADD CONSTRAINT tasks_description_shape CHECK (
  jsonb_typeof(description) = 'string' OR
  (jsonb_typeof(description) = 'object' AND (description->>'type' = 'doc') IS TRUE
   AND (jsonb_typeof(description->'content') = 'array') IS TRUE)
);
CREATE INDEX tasks_search_idx ON tasks USING gin(to_tsvector('simple', title || ' ' ||
  CASE WHEN jsonb_typeof(description) = 'string' THEN description #>> '{}'
  ELSE jsonb_path_query_array(description, '$.**.text')::text END));
