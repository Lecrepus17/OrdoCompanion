-- Hardening de segurança: fecha INSERT anônimo em support_tickets e cria RPCs atômicas com limpeza automática para rate limits.

-- 1. Remove política anônima de inserção em support_tickets (previne Storage DoS via JSONB ilimitado)
DROP POLICY IF EXISTS "Permitir insercao validada de chamados" ON public.support_tickets;

-- 2. RPC atômica para rate-limit de support-webhook com expurgo de registros antigos
CREATE OR REPLACE FUNCTION public.check_and_record_support_rate_limit(
  p_ip_hash text,
  p_window_seconds integer DEFAULT 600,
  p_max_requests integer DEFAULT 5
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  DELETE FROM public.support_rate_limits
  WHERE created_at < now() - interval '1 day';

  SELECT count(*)::integer
    INTO v_count
    FROM public.support_rate_limits
   WHERE ip_hash = p_ip_hash
     AND created_at >= now() - make_interval(secs => GREATEST(p_window_seconds, 1));

  IF v_count >= p_max_requests THEN
    RETURN true;
  END IF;

  INSERT INTO public.support_rate_limits (ip_hash)
  VALUES (p_ip_hash);

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_record_support_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_record_support_rate_limit(text, integer, integer) TO service_role;

-- 3. RPC atômica para rate-limit de curated-book-pack com expurgo de registros antigos
CREATE OR REPLACE FUNCTION public.check_and_record_curated_pack_rate_limit(
  p_ip_hash text,
  p_window_seconds integer DEFAULT 600,
  p_max_requests integer DEFAULT 30
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  DELETE FROM public.curated_pack_rate_limits
  WHERE created_at < now() - interval '1 day';

  SELECT count(*)::integer
    INTO v_count
    FROM public.curated_pack_rate_limits
   WHERE ip_hash = p_ip_hash
     AND created_at >= now() - make_interval(secs => GREATEST(p_window_seconds, 1));

  IF v_count >= p_max_requests THEN
    RETURN true;
  END IF;

  INSERT INTO public.curated_pack_rate_limits (ip_hash)
  VALUES (p_ip_hash);

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.check_and_record_curated_pack_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_record_curated_pack_rate_limit(text, integer, integer) TO service_role;
