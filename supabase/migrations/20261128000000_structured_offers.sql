-- Structured offer terms: minimum bill, freebie kind, stackable sale percent,
-- and a weekly Colombo off-peak window.
--
-- Apply on unideals-staging only, after that project already has the current
-- production public schema. Do not run this against production.
--
-- One transaction: CHECK constraints cannot use subqueries, RETURNS TABLE
-- changes require DROP + CREATE + GRANT, and redeem functions keep their
-- current signatures.

BEGIN;

ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS min_spend NUMERIC,
  ADD COLUMN IF NOT EXISTS sale_extra_percent NUMERIC,
  ADD COLUMN IF NOT EXISTS freebie_kind TEXT,
  ADD COLUMN IF NOT EXISTS offpeak_days SMALLINT[],
  ADD COLUMN IF NOT EXISTS offpeak_start TIME,
  ADD COLUMN IF NOT EXISTS offpeak_end TIME;

ALTER TABLE public.deals
  DROP CONSTRAINT IF EXISTS deals_min_spend_positive,
  DROP CONSTRAINT IF EXISTS deals_sale_extra_percent_range,
  DROP CONSTRAINT IF EXISTS deals_freebie_kind_known,
  DROP CONSTRAINT IF EXISTS deals_offpeak_all_or_nothing;

ALTER TABLE public.deals
  ADD CONSTRAINT deals_min_spend_positive
    CHECK (min_spend IS NULL OR min_spend > 0),
  ADD CONSTRAINT deals_sale_extra_percent_range
    CHECK (
      sale_extra_percent IS NULL
      OR (sale_extra_percent >= 1 AND sale_extra_percent <= 100)
    ),
  ADD CONSTRAINT deals_freebie_kind_known
    CHECK (freebie_kind IS NULL OR freebie_kind IN ('item', 'upgrade', 'combo')),
  ADD CONSTRAINT deals_offpeak_all_or_nothing
    CHECK (
      (offpeak_days IS NULL AND offpeak_start IS NULL AND offpeak_end IS NULL)
      OR (
        offpeak_days IS NOT NULL
        AND offpeak_start IS NOT NULL
        AND offpeak_end IS NOT NULL
        AND cardinality(offpeak_days) > 0
        AND offpeak_start < offpeak_end
        AND offpeak_days <@ ARRAY[1,2,3,4,5,6,7]::smallint[]
        AND array_position(offpeak_days, NULL::smallint) IS NULL
      )
    );

-- p_at is timestamptz. AT TIME ZONE on a plain timestamp converts the wrong way.
-- Half-open window: >= start AND < end, matching the app's minute comparison.
CREATE OR REPLACE FUNCTION public.deal_offpeak_is_open(
  p_days SMALLINT[],
  p_start TIME,
  p_end TIME,
  p_at TIMESTAMPTZ DEFAULT now()
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_days IS NULL AND p_start IS NULL AND p_end IS NULL THEN TRUE
    WHEN p_days IS NULL OR p_start IS NULL OR p_end IS NULL THEN FALSE
    ELSE
      EXTRACT(ISODOW FROM (p_at AT TIME ZONE 'Asia/Colombo'))::SMALLINT = ANY (p_days)
      AND (p_at AT TIME ZONE 'Asia/Colombo')::TIME >= p_start
      AND (p_at AT TIME ZONE 'Asia/Colombo')::TIME < p_end
  END;
$$;

REVOKE ALL ON FUNCTION public.deal_offpeak_is_open(SMALLINT[], TIME, TIME, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.deal_offpeak_is_open(SMALLINT[], TIME, TIME, TIMESTAMPTZ) TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_public_deals();

CREATE FUNCTION public.get_public_deals()
RETURNS TABLE (
  id BIGINT,
  title TEXT,
  brand TEXT,
  discount TEXT,
  type TEXT,
  category TEXT,
  image_url TEXT,
  description TEXT,
  store_url TEXT,
  created_at TIMESTAMPTZ,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  show_start_date BOOLEAN,
  show_end_date BOOLEAN,
  is_coming_soon BOOLEAN,
  is_expired BOOLEAN,
  location_name TEXT,
  location_address TEXT,
  min_spend NUMERIC,
  sale_extra_percent NUMERIC,
  freebie_kind TEXT,
  offpeak_days SMALLINT[],
  offpeak_start TIME,
  offpeak_end TIME
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    d.id,
    d.title,
    d.brand,
    d.discount,
    d.type,
    d.category,
    d.image_url,
    d.description,
    d.store_url,
    d.created_at,
    CASE
      WHEN d.start_time IS NOT NULL AND d.start_time > now() THEN d.start_time
      WHEN d.show_start_date THEN d.start_time
      ELSE NULL
    END AS start_time,
    CASE WHEN d.show_end_date THEN d.end_time ELSE NULL END AS end_time,
    d.show_start_date,
    d.show_end_date,
    (d.start_time IS NOT NULL AND d.start_time > now()) AS is_coming_soon,
    (d.end_time IS NOT NULL AND d.end_time < now()) AS is_expired,
    d.location_name,
    d.location_address,
    d.min_spend,
    d.sale_extra_percent,
    d.freebie_kind,
    d.offpeak_days,
    d.offpeak_start,
    d.offpeak_end
  FROM public.deals d
  WHERE d.status = 'approved'
    AND (d.end_time IS NULL OR d.end_time >= now())
  ORDER BY d.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_deals() TO anon, authenticated;

DROP FUNCTION IF EXISTS public.get_public_deal_by_id(BIGINT);

CREATE FUNCTION public.get_public_deal_by_id(target_deal_id BIGINT)
RETURNS TABLE (
  id BIGINT,
  title TEXT,
  brand TEXT,
  discount TEXT,
  type TEXT,
  category TEXT,
  image_url TEXT,
  description TEXT,
  redemption_code TEXT,
  store_url TEXT,
  created_at TIMESTAMPTZ,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  show_start_date BOOLEAN,
  show_end_date BOOLEAN,
  is_coming_soon BOOLEAN,
  is_expired BOOLEAN,
  location_name TEXT,
  location_address TEXT,
  min_spend NUMERIC,
  sale_extra_percent NUMERIC,
  freebie_kind TEXT,
  offpeak_days SMALLINT[],
  offpeak_start TIME,
  offpeak_end TIME
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_role TEXT := public.get_user_role();
  can_view_redemption_code BOOLEAN := FALSE;
  deal_is_coming_soon BOOLEAN := FALSE;
  deal_is_expired BOOLEAN := FALSE;
BEGIN
  SELECT
    (d.start_time IS NOT NULL AND d.start_time > now()),
    (d.end_time IS NOT NULL AND d.end_time < now())
  INTO deal_is_coming_soon, deal_is_expired
  FROM public.deals d
  WHERE d.id = target_deal_id
    AND d.status = 'approved'
  LIMIT 1;

  deal_is_coming_soon := COALESCE(deal_is_coming_soon, FALSE);
  deal_is_expired := COALESCE(deal_is_expired, FALSE);

  IF deal_is_expired AND COALESCE(caller_role, '') NOT IN ('admin', 'partner') THEN
    RETURN;
  END IF;

  IF caller_role = 'admin' THEN
    can_view_redemption_code := TRUE;

  ELSIF caller_role = 'partner' THEN
    SELECT (d.brand_id IS NOT NULL
            AND d.brand_id = public.get_partner_brand_id(caller_id))
    INTO can_view_redemption_code
    FROM public.deals d
    WHERE d.id = target_deal_id;

    can_view_redemption_code := COALESCE(can_view_redemption_code, FALSE);
  ELSE
    can_view_redemption_code := FALSE;
  END IF;

  IF deal_is_coming_soon AND COALESCE(caller_role, '') NOT IN ('admin', 'partner') THEN
    can_view_redemption_code := FALSE;
  END IF;

  RETURN QUERY
  SELECT
    d.id,
    d.title,
    d.brand,
    d.discount,
    d.type,
    d.category,
    d.image_url,
    d.description,
    CASE
      WHEN can_view_redemption_code THEN d.redemption_code
      ELSE NULL
    END AS redemption_code,
    d.store_url,
    d.created_at,
    CASE
      WHEN d.start_time IS NOT NULL AND d.start_time > now() THEN d.start_time
      WHEN d.show_start_date THEN d.start_time
      ELSE NULL
    END AS start_time,
    CASE WHEN d.show_end_date THEN d.end_time ELSE NULL END AS end_time,
    d.show_start_date,
    d.show_end_date,
    (d.start_time IS NOT NULL AND d.start_time > now()) AS is_coming_soon,
    (d.end_time IS NOT NULL AND d.end_time < now()) AS is_expired,
    d.location_name,
    d.location_address,
    d.min_spend,
    d.sale_extra_percent,
    d.freebie_kind,
    d.offpeak_days,
    d.offpeak_start,
    d.offpeak_end
  FROM public.deals d
  WHERE d.status = 'approved'
    AND d.id = target_deal_id
  LIMIT 1;
END
$$;

GRANT EXECUTE ON FUNCTION public.get_public_deal_by_id(BIGINT) TO anon, authenticated;

-- Latest body: supabase_ticket_verification_gate.sql, plus the window check
-- before an existing ticket is returned.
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
      SELECT 1 FROM public.student_redemption_tickets WHERE student_redemption_tickets.ticket_code = new_code
    );
  END LOOP;

  new_expires := NOW() + (ticket_duration_minutes || ' minutes')::interval;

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
END
$$;

GRANT EXECUTE ON FUNCTION public.generate_instore_ticket(BIGINT, INTEGER) TO authenticated;

-- Latest body: supabase_reveal_deal_code.sql, plus the window check.
CREATE OR REPLACE FUNCTION public.reveal_online_deal_code(target_deal_id BIGINT)
RETURNS TABLE (redemption_code TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_role TEXT := public.get_user_role();
  deal_row RECORD;
  has_verified BOOLEAN := FALSE;
  window_count INTEGER := 0;
  day_count INTEGER := 0;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.'
      USING ERRCODE = '42501';
  END IF;

  IF COALESCE(caller_role, '') NOT IN ('admin', 'partner') THEN
    SELECT COALESCE(ur.is_verified, FALSE)
    INTO has_verified
    FROM public.user_roles ur
    WHERE ur.user_id = caller_id
    LIMIT 1;

    IF NOT COALESCE(has_verified, FALSE) THEN
      RAISE EXCEPTION 'Student verification required to reveal promo codes.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  SELECT
    d.id,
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

  IF COALESCE(caller_role, '') NOT IN ('admin', 'partner') THEN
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
END
$$;

GRANT EXECUTE ON FUNCTION public.reveal_online_deal_code(BIGINT) TO authenticated;
REVOKE ALL ON FUNCTION public.reveal_online_deal_code(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reveal_online_deal_code(BIGINT) FROM anon;

-- Latest body: supabase_fix_scanner.sql. Closed hours return a row, not an
-- exception, so the website scanner does not fall through to the legacy RPC.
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
  new_event_id BIGINT;
  new_confirmed_id BIGINT;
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
  LIMIT 1;

  IF ticket_record.id IS NOT NULL THEN
    SELECT
      d.id, d.title, d.brand, d.brand_id, d.discount, d.status,
      d.offpeak_days, d.offpeak_start, d.offpeak_end
    INTO deal_record
    FROM public.deals d
    WHERE d.id = ticket_record.deal_id
    LIMIT 1;

    IF deal_record.id IS NULL OR deal_record.brand_id <> partner_brand_id THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, deal_record.id, partner_brand_name, parsed_code, normalized_method, 'wrong_brand')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'wrong_brand';
      message := 'This ticket belongs to a different brand.';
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
    WHERE id = ticket_record.id;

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

  DECLARE
    legacy_match RECORD;
  BEGIN
    SELECT
      d.id, d.title, d.brand, d.brand_id, d.discount, d.status,
      d.offpeak_days, d.offpeak_start, d.offpeak_end
    INTO legacy_match
    FROM public.deals d
    WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
    ORDER BY d.created_at DESC
    LIMIT 1;

    IF legacy_match.id IS NULL THEN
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

    IF legacy_match.brand_id <> partner_brand_id THEN
      INSERT INTO public.redemption_events (partner_id, deal_id, brand, scanned_code, scan_method, scan_result)
      VALUES (caller_id, legacy_match.id, partner_brand_name, parsed_code, normalized_method, 'wrong_brand')
      RETURNING id INTO new_event_id;

      event_id := new_event_id;
      result := 'wrong_brand';
      message := 'Code belongs to a different brand.';
      deal_id := legacy_match.id; deal_title := legacy_match.title;
      deal_brand := legacy_match.brand; deal_discount := legacy_match.discount;
      deal_status := legacy_match.status; ticket_id := NULL;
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
END
$$;

GRANT EXECUTE ON FUNCTION public.validate_instore_ticket(TEXT, TEXT) TO authenticated;

-- Latest body: supabase_partner_access.sql. Same closed-hours row, so the
-- website fallback cannot confirm a scan the ticket RPC already refused.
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
  partner_brand TEXT;
  normalized_payload TEXT := trim(COALESCE(scanned_payload, ''));
  normalized_method TEXT := lower(trim(COALESCE(scan_method, 'camera')));
  parsed_code TEXT;
  redeem_segment_pos INTEGER;
  any_match RECORD;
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

  partner_brand := public.get_partner_brand(caller_id);

  IF partner_brand IS NULL OR trim(partner_brand) = '' THEN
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

  SELECT d.id, d.title, d.brand, d.status
  INTO any_match
  FROM public.deals d
  WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
  ORDER BY d.created_at DESC
  LIMIT 1;

  SELECT
    d.id, d.title, d.brand, d.status,
    d.offpeak_days, d.offpeak_start, d.offpeak_end
  INTO brand_match
  FROM public.deals d
  WHERE lower(trim(d.redemption_code)) = lower(trim(parsed_code))
    AND lower(trim(d.brand)) = lower(trim(partner_brand))
  ORDER BY d.created_at DESC
  LIMIT 1;

  IF any_match.id IS NULL THEN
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

  IF brand_match.id IS NULL THEN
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
END
$$;

GRANT EXECUTE ON FUNCTION public.record_partner_redemption_scan(TEXT, TEXT) TO authenticated;

COMMIT;
