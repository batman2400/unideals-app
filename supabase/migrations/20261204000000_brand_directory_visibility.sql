-- Students see a brand in Search, the Brands directory, and brand pages
-- only when it is approved and show_in_directory is true.
-- Test accounts stay approved so partners can still sign in and publish offers.
-- A live deal must not put a hidden brand back into the directory; clients
-- skip names returned with show_in_directory = false.

ALTER TABLE public.brands
  ADD COLUMN IF NOT EXISTS show_in_directory boolean;

UPDATE public.brands
SET show_in_directory = true
WHERE show_in_directory IS NULL;

ALTER TABLE public.brands
  ALTER COLUMN show_in_directory SET DEFAULT true,
  ALTER COLUMN show_in_directory SET NOT NULL;

UPDATE public.brands
SET show_in_directory = false
WHERE lower(btrim(name)) IN (
  'ben 10',
  'carnage',
  'spa ceylon',
  'tea avenue',
  'unideals'
);

-- Partners can edit their public profile. Only an admin can change whether
-- the brand appears in the student directory.
CREATE OR REPLACE FUNCTION public.guard_brand_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.get_user_role() = 'admin'
     OR auth.uid() IS NULL
     OR current_setting('app.brand_admin_write', true) = '1' THEN
    RETURN NEW;
  END IF;

  NEW.status := OLD.status;
  NEW.applicant_user_id := OLD.applicant_user_id;
  NEW.reviewed_by := OLD.reviewed_by;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.rejection_reason := OLD.rejection_reason;
  NEW.pending_name := NULL;
  NEW.pending_logo_url := NULL;
  NEW.profile_review_status := 'none';
  NEW.profile_review_note := NULL;
  NEW.show_in_directory := OLD.show_in_directory;

  RETURN NEW;
END;
$$;

-- Public reads only include brands that are approved and listed.
-- Admins, the applicant, and the assigned partner can still read a hidden row.
DROP POLICY IF EXISTS "Brands visible when approved or owned" ON public.brands;
CREATE POLICY "Brands visible when approved or owned"
  ON public.brands
  FOR SELECT
  USING (
    (status = 'approved' AND show_in_directory)
    OR public.get_user_role() = 'admin'
    OR (auth.uid() IS NOT NULL AND applicant_user_id = auth.uid())
    OR (
      auth.uid() IS NOT NULL
      AND id = public.get_partner_brand_id(auth.uid())
    )
  );

-- Names only, so the directory can ignore a live deal from a hidden brand
-- without exposing the rest of that row to signed-out students.
CREATE OR REPLACE FUNCTION public.hidden_directory_brand_names()
RETURNS TABLE (name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.name
  FROM public.brands b
  WHERE b.status = 'approved'
    AND NOT b.show_in_directory
  ORDER BY b.name;
$$;

REVOKE ALL ON FUNCTION public.hidden_directory_brand_names() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hidden_directory_brand_names() TO anon, authenticated;
