-- Security hardening migration (idempotent / additive)
-- Apply via Supabase SQL Editor or `supabase db push`.

BEGIN;

-- 1. Pin search_path on trigger helper from yearly verification setup
CREATE OR REPLACE FUNCTION public.stamp_student_verified_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role = 'student' AND NEW.is_verified IS TRUE THEN
    IF TG_OP = 'INSERT' OR OLD.is_verified IS DISTINCT FROM TRUE THEN
      NEW.verified_at := COALESCE(NEW.verified_at, now());
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Prevent arbitrary-UUID oracle on student_verification_is_current
--    and restrict expire_stale_student_verifications global sweep to admin/service_role.
CREATE OR REPLACE FUNCTION public.student_verification_is_current(
  p_user_id uuid DEFAULT auth.uid()
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated')
     AND p_user_id IS DISTINCT FROM auth.uid()
     AND COALESCE(public.get_user_role(), '') <> 'admin' THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = p_user_id
      AND ur.is_verified = true
      AND (
        ur.role <> 'student'
        OR (
          ur.verified_at IS NOT NULL
          AND ur.verified_at > now() - interval '1 year'
        )
      )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.expire_stale_student_verifications()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected integer;
  is_privileged boolean :=
    auth.role() NOT IN ('anon', 'authenticated')
    OR COALESCE(public.get_user_role(), '') = 'admin';
BEGIN
  IF is_privileged THEN
    UPDATE public.user_roles
    SET is_verified = false
    WHERE role = 'student'
      AND is_verified = true
      AND verified_at IS NOT NULL
      AND verified_at <= now() - interval '1 year';
  ELSE
    UPDATE public.user_roles
    SET is_verified = false
    WHERE user_id = auth.uid()
      AND role = 'student'
      AND is_verified = true
      AND verified_at IS NOT NULL
      AND verified_at <= now() - interval '1 year';
  END IF;

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

REVOKE ALL ON FUNCTION public.student_verification_is_current(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_verification_is_current(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.expire_stale_student_verifications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expire_stale_student_verifications() TO authenticated, service_role;

-- 3. Guard student_id_conflicts against probing arbitrary user IDs
CREATE OR REPLACE FUNCTION public.student_id_conflicts(
  p_normalized_id text,
  p_caller uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated')
     AND p_caller IS DISTINCT FROM auth.uid()
     AND COALESCE(public.get_user_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN COALESCE(p_normalized_id, '') <> '' AND EXISTS (
    SELECT 1
    FROM public.manual_verifications
    WHERE public.normalize_student_id(student_id_number) = p_normalized_id
      AND (
        status IN ('pending', 'awaiting_confirmation')
        OR (status = 'approved' AND user_id IS DISTINCT FROM p_caller)
      )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.student_id_conflicts(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_id_conflicts(text, uuid) TO authenticated, service_role;

-- 4. Validate Expo push token format and cap devices per user (max 10)
CREATE OR REPLACE FUNCTION public.upsert_own_push_token(
  p_token text,
  p_platform text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  clean_token text := trim(COALESCE(p_token, ''));
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;
  IF clean_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_=-]+\]$' THEN
    RAISE EXCEPTION 'Invalid Expo push token format' USING ERRCODE = '22023';
  END IF;
  IF p_platform NOT IN ('ios', 'android') THEN
    RAISE EXCEPTION 'Invalid platform' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.push_tokens (user_id, expo_push_token, platform)
  VALUES (uid, clean_token, p_platform)
  ON CONFLICT (expo_push_token)
  DO UPDATE SET
    user_id = EXCLUDED.user_id,
    platform = EXCLUDED.platform,
    updated_at = now();

  DELETE FROM public.push_tokens
  WHERE expo_push_token IN (
    SELECT expo_push_token
    FROM public.push_tokens
    WHERE user_id = uid
    ORDER BY updated_at DESC, created_at DESC
    OFFSET 10
  );
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_own_push_token(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_own_push_token(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.unregister_push_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unregister_push_token(text) TO authenticated;

-- 5. Bound ticket_duration_minutes on generate_instore_ticket and tighten grants
CREATE OR REPLACE FUNCTION public.generate_instore_ticket(
  target_deal_id BIGINT,
  ticket_duration_minutes INTEGER DEFAULT 15
)
RETURNS TABLE (
  ticket_id BIGINT,
  ticket_code TEXT,
  deal_id BIGINT,
  deal_title TEXT,
  deal_brand TEXT,
  deal_discount TEXT,
  expires_at TIMESTAMPTZ,
  already_active BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_role TEXT := public.get_user_role();
  bounded_minutes INTEGER := COALESCE(ticket_duration_minutes, 15);
  target_deal RECORD;
  existing_ticket RECORD;
  new_code TEXT;
  new_expires TIMESTAMPTZ;
  new_ticket_id BIGINT;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF bounded_minutes < 1 OR bounded_minutes > 120 THEN
    RAISE EXCEPTION 'Ticket duration must be between 1 and 120 minutes.'
      USING ERRCODE = '22023';
  END IF;

  IF COALESCE(caller_role, 'student') <> 'student' THEN
    RAISE EXCEPTION 'Only verified students can generate redemption tickets.'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.student_verification_is_current(caller_id) THEN
    RAISE EXCEPTION 'Student verification required to generate tickets.'
      USING ERRCODE = '42501';
  END IF;

  SELECT
    d.id,
    d.title,
    d.brand,
    d.discount,
    d.type,
    d.status,
    d.start_time,
    d.end_time,
    d.offpeak_days,
    d.offpeak_start,
    d.offpeak_end
  INTO target_deal
  FROM public.deals d
  WHERE d.id = target_deal_id
  LIMIT 1;

  IF target_deal.id IS NULL THEN
    RAISE EXCEPTION 'Deal not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF target_deal.status <> 'approved' THEN
    RAISE EXCEPTION 'This deal is not currently active.'
      USING ERRCODE = '22023';
  END IF;

  IF target_deal.start_time IS NOT NULL AND target_deal.start_time > now() THEN
    RAISE EXCEPTION 'This deal is not live yet. It launches soon.'
      USING ERRCODE = '22023';
  END IF;

  IF target_deal.end_time IS NOT NULL AND target_deal.end_time < now() THEN
    RAISE EXCEPTION 'This deal has ended.'
      USING ERRCODE = '22023';
  END IF;

  IF target_deal.type <> 'In-Store' THEN
    RAISE EXCEPTION 'Tickets can only be generated for in-store deals.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT public.deal_offpeak_is_open(
    target_deal.offpeak_days,
    target_deal.offpeak_start,
    target_deal.offpeak_end,
    now()
  ) THEN
    RAISE EXCEPTION 'Offer is currently outside valid hours'
      USING ERRCODE = '22023';
  END IF;

  SELECT t.id, t.ticket_code, t.expires_at
  INTO existing_ticket
  FROM public.student_redemption_tickets t
  WHERE t.deal_id = target_deal_id
    AND t.student_id = caller_id
    AND t.redeemed_at IS NULL
    AND t.expires_at > NOW()
  ORDER BY t.created_at DESC
  LIMIT 1;

  IF existing_ticket.id IS NOT NULL THEN
    ticket_id := existing_ticket.id;
    ticket_code := existing_ticket.ticket_code;
    deal_id := target_deal.id;
    deal_title := target_deal.title;
    deal_brand := target_deal.brand;
    deal_discount := target_deal.discount;
    expires_at := existing_ticket.expires_at;
    already_active := TRUE;
    RETURN NEXT;
    RETURN;
  END IF;

  LOOP
    new_code := 'UD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    EXIT WHEN NOT EXISTS (
      SELECT 1
      FROM public.student_redemption_tickets srt
      WHERE srt.ticket_code = new_code
    );
  END LOOP;

  new_expires := NOW() + make_interval(mins => bounded_minutes);

  INSERT INTO public.student_redemption_tickets (
    deal_id, student_id, ticket_code, expires_at
  )
  VALUES (
    target_deal_id, caller_id, new_code, new_expires
  )
  RETURNING id INTO new_ticket_id;

  ticket_id := new_ticket_id;
  ticket_code := new_code;
  deal_id := target_deal.id;
  deal_title := target_deal.title;
  deal_brand := target_deal.brand;
  deal_discount := target_deal.discount;
  expires_at := new_expires;
  already_active := FALSE;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_instore_ticket(BIGINT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_instore_ticket(BIGINT, INTEGER) TO authenticated;

-- 6. Enforce student verification currency & partner brand ownership on reveal_online_deal_code
CREATE OR REPLACE FUNCTION public.reveal_online_deal_code(target_deal_id BIGINT)
RETURNS TABLE (redemption_code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_role TEXT := COALESCE(public.get_user_role(), 'student');
  deal_row RECORD;
  caller_brand_id UUID;
  is_privileged_owner BOOLEAN := FALSE;
  window_count INTEGER := 0;
  day_count INTEGER := 0;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT
    d.id,
    d.brand_id,
    d.status,
    d.type,
    d.start_time,
    d.end_time,
    d.redemption_code,
    d.offpeak_days,
    d.offpeak_start,
    d.offpeak_end
  INTO deal_row
  FROM public.deals d
  WHERE d.id = target_deal_id
  LIMIT 1;

  IF caller_role = 'admin' THEN
    is_privileged_owner := TRUE;
  ELSIF caller_role = 'partner' THEN
    caller_brand_id := public.get_partner_brand_id(caller_id);
    IF deal_row.id IS NOT NULL
       AND caller_brand_id IS NOT NULL
       AND deal_row.brand_id = caller_brand_id THEN
      is_privileged_owner := TRUE;
    ELSE
      RAISE EXCEPTION 'Student verification or owning partner access required to reveal promo codes.'
        USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT public.student_verification_is_current(caller_id) THEN
      RAISE EXCEPTION 'Student verification required to reveal promo codes.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF deal_row.id IS NULL OR deal_row.status <> 'approved' THEN
    RAISE EXCEPTION 'Deal not found or not active.'
      USING ERRCODE = 'P0002';
  END IF;

  IF deal_row.start_time IS NOT NULL AND deal_row.start_time > now() THEN
    RAISE EXCEPTION 'This deal is not live yet. It launches soon.'
      USING ERRCODE = '22023';
  END IF;

  IF deal_row.end_time IS NOT NULL AND deal_row.end_time < now() THEN
    RAISE EXCEPTION 'This deal has ended.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT public.deal_offpeak_is_open(
    deal_row.offpeak_days,
    deal_row.offpeak_start,
    deal_row.offpeak_end,
    now()
  ) THEN
    RAISE EXCEPTION 'Offer is currently outside valid hours'
      USING ERRCODE = '22023';
  END IF;

  IF deal_row.type <> 'Online' THEN
    RAISE EXCEPTION 'Promo codes are only available for online deals.'
      USING ERRCODE = '22023';
  END IF;

  IF deal_row.redemption_code IS NULL
     OR btrim(deal_row.redemption_code) = '' THEN
    RAISE EXCEPTION 'This offer does not currently have a valid redemption code.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT is_privileged_owner THEN
    SELECT COUNT(*)::INTEGER
    INTO window_count
    FROM public.online_code_events oce
    WHERE oce.student_id = caller_id
      AND oce.event_type = 'reveal'
      AND oce.created_at >= now() - INTERVAL '10 minutes';

    IF COALESCE(window_count, 0) >= 15 THEN
      RAISE EXCEPTION 'Too many reveals. Try again later.'
        USING ERRCODE = 'P0001';
    END IF;

    SELECT COUNT(*)::INTEGER
    INTO day_count
    FROM public.online_code_events oce
    WHERE oce.student_id = caller_id
      AND oce.event_type = 'reveal'
      AND oce.created_at >= now() - INTERVAL '1 day';

    IF COALESCE(day_count, 0) >= 50 THEN
      RAISE EXCEPTION 'Too many reveals. Try again later.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO public.online_code_events (deal_id, student_id, event_type)
  VALUES (target_deal_id, caller_id, 'reveal');

  RETURN QUERY SELECT btrim(deal_row.redemption_code);
END;
$$;

REVOKE ALL ON FUNCTION public.reveal_online_deal_code(BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reveal_online_deal_code(BIGINT) TO authenticated;

-- 7. Harden validate_instore_ticket and record_partner_redemption_scan:
--    FOR UPDATE row lock + atomic WHERE redeemed_at IS NULL, In-Store & schedule checks,
--    brand_id matching, and no competitor deal disclosure on wrong_brand.
CREATE OR REPLACE FUNCTION public.validate_instore_ticket(
  scanned_payload TEXT,
  scan_method TEXT DEFAULT 'camera'
)
RETURNS TABLE (
  event_id BIGINT,
  result TEXT,
  message TEXT,
  deal_id BIGINT,
  deal_title TEXT,
  deal_brand TEXT,
  deal_discount TEXT,
  deal_status TEXT,
  ticket_id BIGINT,
  confirmed_redemption_id BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_role TEXT := public.get_user_role();
  partner_brand_id UUID;
  partner_brand_name TEXT;
  normalized_payload TEXT := trim(COALESCE(scanned_payload, ''));
  normalized_method TEXT := lower(trim(COALESCE(scan_method, 'camera')));
  parsed_code TEXT;
  ticket_record RECORD;
  deal_record RECORD;
  legacy_match RECORD;
  other_brand_exists BOOLEAN := FALSE;
  new_event_id BIGINT;
  new_confirmed_id BIGINT;
  updated_ticket_id BIGINT;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF caller_role <> 'partner' THEN
    RAISE EXCEPTION 'Only partners can validate tickets.'
      USING ERRCODE = '42501';
  END IF;

  partner_brand_id := public.get_partner_brand_id(caller_id);
  partner_brand_name := public.get_partner_brand(caller_id);

  IF partner_brand_id IS NULL THEN
    RAISE EXCEPTION 'Partner brand profile not found.'
      USING ERRCODE = '42501';
  END IF;

  IF normalized_method NOT IN ('camera', 'manual') THEN
    normalized_method := 'camera';
  END IF;

  parsed_code := normalized_payload;

  IF left(lower(parsed_code), length('unideals://ticket/')) = 'unideals://ticket/' THEN
    parsed_code := substr(parsed_code, length('unideals://ticket/') + 1);
  ELSIF left(lower(parsed_code), length('unideals://redeem/')) = 'unideals://redeem/' THEN
    parsed_code := substr(parsed_code, length('unideals://redeem/') + 1);
  END IF;

  parsed_code := upper(trim(parsed_code));

  IF parsed_code = '' THEN
    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, NULL, partner_brand_name, '', normalized_method, 'invalid')
    RETURNING id INTO new_event_id;

    event_id := new_event_id;
    result := 'invalid';
    message := 'Could not detect a valid ticket code.';
    deal_id := NULL; deal_title := NULL; deal_brand := partner_brand_name;
    deal_discount := NULL; deal_status := NULL; ticket_id := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT; RETURN;
  END IF;

  SELECT t.id, t.deal_id, t.student_id, t.ticket_code, t.expires_at, t.redeemed_at
  INTO ticket_record
  FROM public.student_redemption_tickets t
  WHERE upper(t.ticket_code) = parsed_code
  LIMIT 1
  FOR UPDATE;

  IF ticket_record.id IS NOT NULL THEN
    SELECT
      d.id, d.title, d.brand, d.brand_id, d.discount, d.status, d.type,
      d.start_time, d.end_time, d.offpeak_days, d.offpeak_start, d.offpeak_end
    INTO deal_record
    FROM public.deals d
    WHERE d.id = ticket_record.deal_id
    LIMIT 1;

    IF deal_record.id IS NULL OR deal_record.brand_id IS DISTINCT FROM partner_brand_id THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, NULL, partner_brand_name, parsed_code, normalized_method, 'wrong_brand')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'wrong_brand';
      message := 'This ticket belongs to a different brand.';
      deal_id := NULL; deal_title := NULL;
      deal_brand := partner_brand_name; deal_discount := NULL;
      deal_status := NULL; ticket_id := NULL;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF deal_record.type IS DISTINCT FROM 'In-Store' THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'invalid';
      message := 'Tickets can only be redeemed for in-store deals.';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF ticket_record.redeemed_at IS NOT NULL THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'already_redeemed';
      message := 'This ticket has already been redeemed.';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF ticket_record.expires_at < NOW() THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'expired';
      message := 'This ticket has expired. The student must generate a new one.';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF deal_record.status <> 'approved' THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'not_approved')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'not_approved';
      message := format('Ticket is for %s, but this deal is %s.', deal_record.title, deal_record.status);
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF deal_record.start_time IS NOT NULL AND deal_record.start_time > NOW() THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'invalid';
      message := 'This deal is not live yet.';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF deal_record.end_time IS NOT NULL AND deal_record.end_time < NOW() THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'invalid';
      message := 'This deal has ended.';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    IF NOT public.deal_offpeak_is_open(
      deal_record.offpeak_days,
      deal_record.offpeak_start,
      deal_record.offpeak_end,
      now()
    ) THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'invalid';
      message := 'Offer is currently outside valid hours';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    UPDATE public.student_redemption_tickets
    SET redeemed_at = NOW(),
        redeemed_by_partner_id = caller_id
    WHERE id = ticket_record.id
      AND redeemed_at IS NULL
    RETURNING id INTO updated_ticket_id;

    IF updated_ticket_id IS NULL THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'already_redeemed';
      message := 'This ticket has already been redeemed.';
      deal_id := deal_record.id; deal_title := deal_record.title;
      deal_brand := deal_record.brand; deal_discount := deal_record.discount;
      deal_status := deal_record.status; ticket_id := ticket_record.id;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'valid')
    RETURNING id INTO new_event_id;

    INSERT INTO public.confirmed_redemptions (partner_id, deal_id, brand, redemption_code, source_event_id)
    VALUES (caller_id, deal_record.id, deal_record.brand, parsed_code, new_event_id)
    RETURNING id INTO new_confirmed_id;

    event_id := new_event_id;
    result := 'valid';
    message := format('🎉 Valid ticket for %s - %s. Discount: %s', deal_record.brand, deal_record.title, deal_record.discount);
    deal_id := deal_record.id; deal_title := deal_record.title;
    deal_brand := deal_record.brand; deal_discount := deal_record.discount;
    deal_status := deal_record.status; ticket_id := ticket_record.id;
    confirmed_redemption_id := new_confirmed_id;
    RETURN NEXT; RETURN;
  END IF;

  -- Legacy fixed redemption_code fallback filtered to partner's brand first
  SELECT
    d.id, d.title, d.brand, d.brand_id, d.discount, d.status, d.type,
    d.start_time, d.end_time, d.offpeak_days, d.offpeak_start, d.offpeak_end
  INTO legacy_match
  FROM public.deals d
  WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
    AND d.brand_id = partner_brand_id
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF legacy_match.id IS NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.deals d
      WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
    ) INTO other_brand_exists;

    IF other_brand_exists THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, NULL, partner_brand_name, parsed_code, normalized_method, 'wrong_brand')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'wrong_brand';
      message := 'Code belongs to a different brand.';
      deal_id := NULL; deal_title := NULL;
      deal_brand := partner_brand_name; deal_discount := NULL;
      deal_status := NULL; ticket_id := NULL;
      confirmed_redemption_id := NULL;
      RETURN NEXT; RETURN;
    END IF;

    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, NULL, partner_brand_name, parsed_code, normalized_method, 'not_found')
    RETURNING id INTO new_event_id;

    event_id := new_event_id;
    result := 'not_found';
    message := 'Code not found. Not a valid ticket or redemption code.';
    deal_id := NULL; deal_title := NULL; deal_brand := partner_brand_name;
    deal_discount := NULL; deal_status := NULL; ticket_id := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT; RETURN;
  END IF;

  IF legacy_match.status <> 'approved' THEN
    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, legacy_match.id, partner_brand_name, parsed_code, normalized_method, 'not_approved')
    RETURNING id INTO new_event_id;

    event_id := new_event_id;
    result := 'not_approved';
    message := format('Code matched %s, but this deal is %s.', legacy_match.title, legacy_match.status);
    deal_id := legacy_match.id; deal_title := legacy_match.title;
    deal_brand := legacy_match.brand; deal_discount := legacy_match.discount;
    deal_status := legacy_match.status; ticket_id := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT; RETURN;
  END IF;

  IF legacy_match.start_time IS NOT NULL AND legacy_match.start_time > NOW() THEN
    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, legacy_match.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
    RETURNING id INTO new_event_id;

    event_id := new_event_id;
    result := 'invalid';
    message := 'This deal is not live yet.';
    deal_id := legacy_match.id; deal_title := legacy_match.title;
    deal_brand := legacy_match.brand; deal_discount := legacy_match.discount;
    deal_status := legacy_match.status; ticket_id := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT; RETURN;
  END IF;

  IF legacy_match.end_time IS NOT NULL AND legacy_match.end_time < NOW() THEN
    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, legacy_match.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
    RETURNING id INTO new_event_id;

    event_id := new_event_id;
    result := 'invalid';
    message := 'This deal has ended.';
    deal_id := legacy_match.id; deal_title := legacy_match.title;
    deal_brand := legacy_match.brand; deal_discount := legacy_match.discount;
    deal_status := legacy_match.status; ticket_id := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT; RETURN;
  END IF;

  IF NOT public.deal_offpeak_is_open(
    legacy_match.offpeak_days,
    legacy_match.offpeak_start,
    legacy_match.offpeak_end,
    now()
  ) THEN
    INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
    VALUES (caller_id, legacy_match.id, partner_brand_name, parsed_code, normalized_method, 'invalid')
    RETURNING id INTO new_event_id;

    event_id := new_event_id;
    result := 'invalid';
    message := 'Offer is currently outside valid hours';
    deal_id := legacy_match.id; deal_title := legacy_match.title;
    deal_brand := legacy_match.brand; deal_discount := legacy_match.discount;
    deal_status := legacy_match.status; ticket_id := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT; RETURN;
  END IF;

  INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
  VALUES (caller_id, legacy_match.id, partner_brand_name, parsed_code, normalized_method, 'valid')
  RETURNING id INTO new_event_id;

  INSERT INTO public.confirmed_redemptions (partner_id, deal_id, brand, redemption_code, source_event_id)
  VALUES (caller_id, legacy_match.id, legacy_match.brand, parsed_code, new_event_id)
  RETURNING id INTO new_confirmed_id;

  event_id := new_event_id;
  result := 'valid';
  message := format('🎉 Valid code for %s - %s. Discount: %s', legacy_match.brand, legacy_match.title, legacy_match.discount);
  deal_id := legacy_match.id; deal_title := legacy_match.title;
  deal_brand := legacy_match.brand; deal_discount := legacy_match.discount;
  deal_status := legacy_match.status; ticket_id := NULL;
  confirmed_redemption_id := new_confirmed_id;
  RETURN NEXT; RETURN;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_instore_ticket(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_instore_ticket(TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_partner_redemption_scan(
  scanned_payload TEXT,
  scan_method TEXT DEFAULT 'camera'
)
RETURNS TABLE (
  event_id BIGINT,
  result TEXT,
  message TEXT,
  deal_id BIGINT,
  deal_title TEXT,
  deal_brand TEXT,
  deal_status TEXT,
  confirmed_redemption_id BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_role TEXT := public.get_user_role();
  partner_brand_id UUID;
  partner_brand TEXT;
  normalized_payload TEXT := trim(COALESCE(scanned_payload, ''));
  normalized_method TEXT := lower(trim(COALESCE(scan_method, 'camera')));
  parsed_code TEXT;
  redeem_segment_pos INTEGER;
  other_brand_exists BOOLEAN := FALSE;
  brand_match RECORD;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF caller_role <> 'partner' THEN
    RAISE EXCEPTION 'Only partners can use redemption scanner.'
      USING ERRCODE = '42501';
  END IF;

  partner_brand_id := public.get_partner_brand_id(caller_id);
  partner_brand := public.get_partner_brand(caller_id);

  IF partner_brand_id IS NULL AND (partner_brand IS NULL OR trim(partner_brand) = '') THEN
    RAISE EXCEPTION 'Partner brand profile not found.'
      USING ERRCODE = '42501';
  END IF;

  IF normalized_method NOT IN ('camera', 'manual') THEN
    normalized_method := 'camera';
  END IF;

  parsed_code := normalized_payload;

  IF left(lower(parsed_code), length('unideals://redeem/')) = 'unideals://redeem/' THEN
    parsed_code := substr(parsed_code, length('unideals://redeem/') + 1);
  ELSE
    redeem_segment_pos := position('/redeem/' IN lower(parsed_code));
    IF redeem_segment_pos > 0 THEN
      parsed_code := substr(parsed_code, redeem_segment_pos + length('/redeem/'));
    END IF;
  END IF;

  parsed_code := trim(parsed_code);

  IF parsed_code = '' THEN
    INSERT INTO public.redemption_events (
      partner_id, deal_id, brand, scanned_code, scan_method, scan_result
    )
    VALUES (caller_id, NULL, partner_brand, '', normalized_method, 'invalid')
    RETURNING id INTO event_id;

    result := 'invalid';
    message := 'Could not detect a valid redemption code.';
    deal_id := NULL;
    deal_title := NULL;
    deal_brand := partner_brand;
    deal_status := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT
    d.id, d.title, d.brand, d.status,
    d.start_time, d.end_time, d.offpeak_days, d.offpeak_start, d.offpeak_end
  INTO brand_match
  FROM public.deals d
  WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
    AND (
      (partner_brand_id IS NOT NULL AND d.brand_id = partner_brand_id)
      OR (d.brand_id IS NULL AND lower(trim(d.brand)) = lower(trim(partner_brand)))
    )
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF brand_match.id IS NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.deals d
      WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
    ) INTO other_brand_exists;

    IF NOT other_brand_exists THEN
      INSERT INTO public.redemption_events (
        partner_id, deal_id, brand, scanned_code, scan_method, scan_result
      )
      VALUES (caller_id, NULL, partner_brand, parsed_code, normalized_method, 'not_found')
      RETURNING id INTO event_id;

      result := 'not_found';
      message := 'Code was not found.';
      deal_id := NULL;
      deal_title := NULL;
      deal_brand := partner_brand;
      deal_status := NULL;
      confirmed_redemption_id := NULL;
      RETURN NEXT;
      RETURN;
    END IF;

    INSERT INTO public.redemption_events (
      partner_id, deal_id, brand, scanned_code, scan_method, scan_result
    )
    VALUES (caller_id, NULL, partner_brand, parsed_code, normalized_method, 'wrong_brand')
    RETURNING id INTO event_id;

    result := 'wrong_brand';
    message := 'Code belongs to a different brand.';
    deal_id := NULL;
    deal_title := NULL;
    deal_brand := partner_brand;
    deal_status := NULL;
    confirmed_redemption_id := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  IF brand_match.status IS DISTINCT FROM 'approved' THEN
    INSERT INTO public.redemption_events (
      partner_id, deal_id, brand, scanned_code, scan_method, scan_result
    )
    VALUES (caller_id, brand_match.id, partner_brand, parsed_code, normalized_method, 'not_approved')
    RETURNING id INTO event_id;

    result := 'not_approved';
    message := format('Code matched %s, but this deal is %s.', brand_match.title, brand_match.status);
    deal_id := brand_match.id;
    deal_title := brand_match.title;
    deal_brand := brand_match.brand;
    deal_status := brand_match.status;
    confirmed_redemption_id := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  IF brand_match.start_time IS NOT NULL AND brand_match.start_time > now() THEN
    INSERT INTO public.redemption_events (
      partner_id, deal_id, brand, scanned_code, scan_method, scan_result
    )
    VALUES (caller_id, brand_match.id, partner_brand, parsed_code, normalized_method, 'invalid')
    RETURNING id INTO event_id;

    result := 'invalid';
    message := 'This deal is not live yet.';
    deal_id := brand_match.id;
    deal_title := brand_match.title;
    deal_brand := brand_match.brand;
    deal_status := brand_match.status;
    confirmed_redemption_id := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  IF brand_match.end_time IS NOT NULL AND brand_match.end_time < now() THEN
    INSERT INTO public.redemption_events (
      partner_id, deal_id, brand, scanned_code, scan_method, scan_result
    )
    VALUES (caller_id, brand_match.id, partner_brand, parsed_code, normalized_method, 'invalid')
    RETURNING id INTO event_id;

    result := 'invalid';
    message := 'This deal has ended.';
    deal_id := brand_match.id;
    deal_title := brand_match.title;
    deal_brand := brand_match.brand;
    deal_status := brand_match.status;
    confirmed_redemption_id := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  IF NOT public.deal_offpeak_is_open(
    brand_match.offpeak_days,
    brand_match.offpeak_start,
    brand_match.offpeak_end,
    now()
  ) THEN
    INSERT INTO public.redemption_events (
      partner_id, deal_id, brand, scanned_code, scan_method, scan_result
    )
    VALUES (caller_id, brand_match.id, partner_brand, parsed_code, normalized_method, 'invalid')
    RETURNING id INTO event_id;

    result := 'invalid';
    message := 'Offer is currently outside valid hours';
    deal_id := brand_match.id;
    deal_title := brand_match.title;
    deal_brand := brand_match.brand;
    deal_status := brand_match.status;
    confirmed_redemption_id := NULL;
    RETURN NEXT;
    RETURN;
  END IF;

  INSERT INTO public.redemption_events (
    partner_id, deal_id, brand, scanned_code, scan_method, scan_result
  )
  VALUES (caller_id, brand_match.id, partner_brand, parsed_code, normalized_method, 'valid')
  RETURNING id INTO event_id;

  INSERT INTO public.confirmed_redemptions (
    partner_id, deal_id, brand, redemption_code, source_event_id
  )
  VALUES (caller_id, brand_match.id, brand_match.brand, parsed_code, event_id)
  RETURNING id INTO confirmed_redemption_id;

  result := 'valid';
  message := format('Valid code for %s - %s.', brand_match.brand, brand_match.title);
  deal_id := brand_match.id;
  deal_title := brand_match.title;
  deal_brand := brand_match.brand;
  deal_status := brand_match.status;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.record_partner_redemption_scan(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_partner_redemption_scan(TEXT, TEXT) TO authenticated;

-- 8. Validate URLs in submit_pending_event
CREATE OR REPLACE FUNCTION public.submit_pending_event(
  p_title TEXT,
  p_description TEXT DEFAULT NULL,
  p_start_time TIMESTAMPTZ DEFAULT NULL,
  p_end_time TIMESTAMPTZ DEFAULT NULL,
  p_publish_at TIMESTAMPTZ DEFAULT NULL,
  p_location_name TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_university_name TEXT DEFAULT NULL,
  p_club_name TEXT DEFAULT NULL,
  p_cover_image_url TEXT DEFAULT NULL,
  p_target_audience TEXT DEFAULT 'all_students',
  p_external_registration_url TEXT DEFAULT NULL,
  p_location_address TEXT DEFAULT NULL,
  p_is_online BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id UUID;
  clean_cover TEXT := NULLIF(btrim(COALESCE(p_cover_image_url, '')), '');
  clean_reg TEXT := NULLIF(btrim(COALESCE(p_external_registration_url, '')), '');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_title IS NULL OR btrim(p_title) = '' THEN
    RAISE EXCEPTION 'Title is required' USING ERRCODE = '22023';
  END IF;

  IF p_start_time IS NULL THEN
    RAISE EXCEPTION 'Start time is required' USING ERRCODE = '22023';
  END IF;

  IF p_end_time IS NOT NULL AND p_end_time < p_start_time THEN
    RAISE EXCEPTION 'End time must be on or after the start time' USING ERRCODE = '22023';
  END IF;

  IF clean_cover IS NOT NULL AND clean_cover !~* '^https?://[^\s]+$' THEN
    RAISE EXCEPTION 'Invalid cover image URL' USING ERRCODE = '22023';
  END IF;

  IF clean_reg IS NOT NULL AND clean_reg !~* '^https?://[^\s]+$' THEN
    RAISE EXCEPTION 'Invalid registration URL' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.events (
    title,
    description,
    organizer_id,
    start_time,
    end_time,
    publish_at,
    location_name,
    location_address,
    is_online,
    category,
    university_name,
    club_name,
    cover_image_url,
    target_audience,
    external_registration_url,
    status
  ) VALUES (
    btrim(p_title),
    NULLIF(btrim(COALESCE(p_description, '')), ''),
    auth.uid(),
    p_start_time,
    p_end_time,
    COALESCE(p_publish_at, now()),
    NULLIF(btrim(COALESCE(p_location_name, '')), ''),
    NULLIF(btrim(COALESCE(p_location_address, '')), ''),
    COALESCE(p_is_online, FALSE),
    COALESCE(NULLIF(btrim(COALESCE(p_category, '')), ''), 'social'),
    NULLIF(btrim(COALESCE(p_university_name, '')), ''),
    NULLIF(btrim(COALESCE(p_club_name, '')), ''),
    clean_cover,
    COALESCE(NULLIF(btrim(COALESCE(p_target_audience, '')), ''), 'all_students'),
    clean_reg,
    'pending'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_pending_event(
  TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_pending_event(
  TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN
) TO authenticated;

-- 9. Database Webhook triggers call supabase_functions.http_request() as the
-- role that writes the row. anon cannot call it. authenticated must keep
-- EXECUTE or student verification and event inserts never reach the mail
-- functions. The function is not in an exposed API schema.
DO $$
BEGIN
  IF to_regprocedure('supabase_functions.http_request()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION supabase_functions.http_request() FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION supabase_functions.http_request()
      TO postgres, service_role, authenticated;
  END IF;
END;
$$;

COMMIT;
