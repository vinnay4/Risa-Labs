update settings
set value = '"gemini-3.5-flash-lite"'::jsonb, updated_at = now()
where key = 'model' and value = '"gemini-3.8-flash"'::jsonb;
