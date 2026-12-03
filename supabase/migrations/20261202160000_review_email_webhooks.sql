-- Student verification and event-submission mail both depend on
-- supabase_functions.http_request(). The security hardening pass revoked
-- EXECUTE from authenticated, so a student insert could not fire the
-- Database Webhook trigger.
--
-- University email verification is stored as method email_otp and status
-- awaiting_confirmation. Event submits are status pending. This migration
-- restores the trigger privilege and, when the verification webhook already
-- exists, points the same hook at public.events as well.

DO $$
BEGIN
  IF to_regprocedure('supabase_functions.http_request()') IS NULL THEN
    RAISE NOTICE 'supabase_functions.http_request() is missing; review webhooks were not repaired';
    RETURN;
  END IF;

  REVOKE ALL ON FUNCTION supabase_functions.http_request() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION supabase_functions.http_request()
    TO postgres, service_role, authenticated;
END;
$$;

DO $$
DECLARE
  arg_bytes bytea;
  parts text[];
  hook_url text;
  hook_method text;
  hook_headers text;
  hook_params text;
  hook_timeout text;
BEGIN
  IF to_regprocedure('supabase_functions.http_request()') IS NULL THEN
    RETURN;
  END IF;

  SELECT t.tgargs
  INTO arg_bytes
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'manual_verifications'
    AND NOT t.tgisinternal
    AND position('notify-review-emails'::bytea IN t.tgargs) > 0
  LIMIT 1;

  IF arg_bytes IS NULL THEN
    RAISE NOTICE 'No manual_verifications webhook for notify-review-emails; event hook was not created';
    RETURN;
  END IF;

  parts := string_to_array(encode(arg_bytes, 'escape'), '\000');
  hook_url := parts[1];
  hook_method := COALESCE(NULLIF(parts[2], ''), 'POST');
  hook_headers := COALESCE(NULLIF(parts[3], ''), '{"Content-Type":"application/json"}');
  hook_params := COALESCE(NULLIF(parts[4], ''), '{}');
  hook_timeout := COALESCE(NULLIF(parts[5], ''), '10000');

  IF hook_url IS NULL OR position('notify-review-emails' IN hook_url) = 0 THEN
    RAISE NOTICE 'Verification webhook URL was not notify-review-emails; event hook was not created';
    RETURN;
  END IF;

  IF hook_timeout !~ '^[0-9]+$' OR hook_timeout::integer < 10000 THEN
    hook_timeout := '10000';
  END IF;

  EXECUTE 'DROP TRIGGER IF EXISTS notify_review_email_on_events ON public.events';
  EXECUTE format(
    'CREATE TRIGGER notify_review_email_on_events
       AFTER INSERT OR UPDATE ON public.events
       FOR EACH ROW
       EXECUTE FUNCTION supabase_functions.http_request(%L, %L, %L, %L, %L)',
    hook_url,
    hook_method,
    hook_headers,
    hook_params,
    hook_timeout
  );
END;
$$;
