CREATE OR REPLACE FUNCTION public.ring_match_changed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_match_id uuid;
  v_owner uuid;
  v_follower uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_match_id := OLD.id; v_owner := OLD.owner_id;
  ELSE
    v_match_id := NEW.id; v_owner := NEW.owner_id;
  END IF;
  PERFORM realtime.send('{}'::jsonb, 'matches_changed', 'user:' || v_owner::text, true);
  FOR v_follower IN SELECT f.user_id FROM public.match_followers f WHERE f.match_id = v_match_id LOOP
    PERFORM realtime.send('{}'::jsonb, 'matches_changed', 'user:' || v_follower::text, true);
  END LOOP;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;