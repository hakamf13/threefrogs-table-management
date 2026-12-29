BEGIN;
CREATE TABLE public.ptc_pilot_state (
 code text PRIMARY KEY CHECK (code = 'PTC'),
 revision integer NOT NULL DEFAULT 0,
 state jsonb NOT NULL DEFAULT '{}'::jsonb
);
INSERT INTO public.ptc_pilot_state(code) VALUES ('PTC');
ALTER TABLE public.ptc_pilot_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ptc_pilot_state FROM anon, authenticated;
GRANT SELECT ON public.ptc_pilot_state TO authenticated;
CREATE POLICY ptc_pilot_read ON public.ptc_pilot_state FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.profiles p JOIN public.outlets o ON o.id=p.outlet_id WHERE p.id=auth.uid() AND p.active AND o.code='PTC')
);
CREATE FUNCTION public.ptc_pilot_save(expected_revision integer,new_state jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE next_revision integer;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.profiles p JOIN public.outlets o ON o.id=p.outlet_id WHERE p.id=auth.uid() AND p.active AND o.code='PTC') THEN RAISE EXCEPTION 'Access denied'; END IF;
 IF new_state->>'outlet' IS DISTINCT FROM 'PTC' OR new_state->'counts' IS DISTINCT FROM '{"PTC":8}'::jsonb OR pg_column_size(new_state)>5000000 THEN RAISE EXCEPTION 'Invalid state'; END IF;
 UPDATE public.ptc_pilot_state SET state=new_state,revision=revision+1 WHERE code='PTC' AND revision=expected_revision RETURNING revision INTO next_revision;
 RETURN next_revision;
END; $$;
REVOKE ALL ON FUNCTION public.ptc_pilot_save(integer,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ptc_pilot_save(integer,jsonb) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.ptc_pilot_state;
COMMIT;
