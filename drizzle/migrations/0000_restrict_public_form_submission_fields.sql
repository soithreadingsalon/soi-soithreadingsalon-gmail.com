DROP POLICY IF EXISTS "Anyone can submit an appointment" ON public.appointments;
CREATE POLICY "Anyone can submit an appointment"
  ON public.appointments
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND internal_notes IS NULL
    AND google_event_id IS NULL
    AND calendar_synced_at IS NULL
  );

DROP POLICY IF EXISTS "Anyone can submit an inquiry" ON public.inquiries;
CREATE POLICY "Anyone can submit an inquiry"
  ON public.inquiries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    read = false
    AND notes IS NULL
    AND notified_at IS NULL
  );