-- generate_instore_ticket RETURNS TABLE includes ticket_code, so an
-- unqualified ticket_code in SQL is ambiguous with that output variable.
-- Qualify the uniqueness check. Signature and grants are unchanged.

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
