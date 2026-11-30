update settings
set value = '"gemini-3.5-flash-lite"'::jsonb, updated_at = now()
where key = 'model';

update viewer_prefs
set model = 'gemini-3.5-flash-lite', updated_at = now()
where model is distinct from 'gemini-3.5-flash-lite';
