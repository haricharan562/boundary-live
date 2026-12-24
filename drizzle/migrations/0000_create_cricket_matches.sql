CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL UNIQUE,
  tournament text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'upcoming',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  teams jsonb NOT NULL DEFAULT '{}'::jsonb,
  events jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT matches_status_check CHECK (status IN ('upcoming','live','completed'))
);
CREATE INDEX matches_owner_created_idx ON public.matches (owner_id, created_at DESC);

CREATE TABLE public.match_followers (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, match_id)
);
CREATE INDEX match_followers_match_idx ON public.match_followers (match_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO authenticated;
GRANT ALL ON public.matches TO service_role;
GRANT SELECT, DELETE ON public.match_followers TO authenticated;
GRANT ALL ON public.match_followers TO service_role;

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_followers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Followers read own follows" ON public.match_followers FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Followers remove own follows" ON public.match_followers FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "Owners and followers read matches" ON public.matches FOR SELECT TO authenticated
  USING (owner_id = (select auth.uid()) OR id IN (SELECT match_id FROM public.match_followers WHERE user_id = (select auth.uid())));
CREATE POLICY "Owners create matches" ON public.matches FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners update matches" ON public.matches FOR UPDATE TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners delete matches" ON public.matches FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

-- Join a match by its room code: the only way to become a follower.
CREATE OR REPLACE FUNCTION public.join_match(p_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_id uuid;
  v_owner uuid;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  SELECT m.id, m.owner_id INTO v_id, v_owner FROM public.matches m WHERE m.code = upper(trim(p_code));
  IF v_id IS NULL THEN
    RETURN NULL;
  END IF;
  IF v_owner <> v_uid THEN
    INSERT INTO public.match_followers (user_id, match_id) VALUES (v_uid, v_id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.join_match(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_match(text) TO authenticated, service_role;

-- Doorbell: ring the owner and every follower when a match changes. Carries no data.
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
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ring_match_changed() FROM public, anon, authenticated;
CREATE TRIGGER matches_ring AFTER INSERT OR UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.ring_match_changed();
CREATE TRIGGER matches_ring_delete BEFORE DELETE ON public.matches FOR EACH ROW EXECUTE FUNCTION public.ring_match_changed();

CREATE POLICY "Users receive their own topic" ON realtime.messages FOR SELECT TO authenticated
  USING (realtime.topic() = 'user:' || (select auth.uid())::text);