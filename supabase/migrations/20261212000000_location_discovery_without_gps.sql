-- BloodIn — optional location discovery and approximate home areas.
--
-- Keep the existing privacy filters and auth guard. When the caller has no
-- stored point, return discoverable profiles without exposing locations or
-- inventing distances. Manual home areas use only coordinates already stored
-- for the selected city and never overwrite the caller's current GPS point.

CREATE OR REPLACE FUNCTION public.set_user_home_area(
    p_country_id INTEGER,
    p_region_id INTEGER,
    p_city_id INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_latitude DOUBLE PRECISION;
    v_longitude DOUBLE PRECISION;
    v_home_coordinates GEOGRAPHY;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    IF p_country_id IS NULL OR p_region_id IS NULL OR p_city_id IS NULL THEN
        RAISE EXCEPTION 'A country, region, and area are required';
    END IF;

    SELECT c.latitude, c.longitude
    INTO v_latitude, v_longitude
    FROM public.cities AS c
    JOIN public.regions AS r ON r.id = c.region_id
    WHERE c.id = p_city_id
      AND c.region_id = p_region_id
      AND r.country_id = p_country_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'The selected area is not valid for this region';
    END IF;

    IF v_latitude IS NOT NULL AND v_longitude IS NOT NULL THEN
        IF v_latitude < -90 OR v_latitude > 90
           OR v_longitude < -180 OR v_longitude > 180 THEN
            RAISE EXCEPTION 'The selected area has invalid map coordinates';
        END IF;

        v_home_coordinates :=
            ST_SetSRID(ST_MakePoint(v_longitude, v_latitude), 4326)::GEOGRAPHY;
    ELSE
        v_home_coordinates := NULL;
    END IF;

    INSERT INTO public.user_locations (
        user_id,
        home_country_id,
        home_region_id,
        home_city_id,
        home_coordinates,
        updated_at
    )
    VALUES (
        auth.uid(),
        p_country_id,
        p_region_id,
        p_city_id,
        v_home_coordinates,
        now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
        home_country_id = EXCLUDED.home_country_id,
        home_region_id = EXCLUDED.home_region_id,
        home_city_id = EXCLUDED.home_city_id,
        home_coordinates = EXCLUDED.home_coordinates,
        updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_home_area(INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_home_area(INTEGER, INTEGER, INTEGER) TO authenticated;

CREATE OR REPLACE FUNCTION public.find_nearby_users(
    p_user_id UUID,
    p_blood_group TEXT DEFAULT NULL,
    p_radius_km INTEGER DEFAULT 25,
    p_limit INTEGER DEFAULT 20,
    p_offset INTEGER DEFAULT 0,
    p_willing_only BOOLEAN DEFAULT FALSE,
    p_for_orbit BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
    user_id UUID,
    display_name TEXT,
    avatar_url TEXT,
    blood_group TEXT,
    city_name TEXT,
    region_name TEXT,
    country_name TEXT,
    approximate_distance_km DOUBLE PRECISION,
    is_available BOOLEAN,
    is_connected BOOLEAN,
    is_premium BOOLEAN,
    donation_willingness TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_own_coordinates GEOGRAPHY;
BEGIN
    IF auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Not authorized to query another user''s location';
    END IF;

    SELECT COALESCE(cl.current_coordinates, cl.home_coordinates)
    INTO v_own_coordinates
    FROM public.user_locations AS cl
    WHERE cl.user_id = p_user_id;

    -- No-location discovery is intentionally not geographic: it returns no
    -- city, coordinate, or distance fields and keeps the same visibility,
    -- blood-group, willingness, and block protections as nearby discovery.
    IF v_own_coordinates IS NULL THEN
        RETURN QUERY
        SELECT
            p.id,
            p.display_name,
            p.avatar_url,
            CASE
                WHEN ps.blood_group_visibility = 'public'
                    THEN p.blood_group::TEXT
                WHEN ps.blood_group_visibility = 'connections'
                    AND EXISTS (
                        SELECT 1
                        FROM public.connections c
                        WHERE ((c.requester_id = p_user_id AND c.recipient_id = p.id)
                           OR (c.recipient_id = p_user_id AND c.requester_id = p.id))
                          AND c.status = 'accepted'
                    )
                    THEN p.blood_group::TEXT
                ELSE NULL
            END,
            NULL::TEXT,
            NULL::TEXT,
            NULL::TEXT,
            NULL::DOUBLE PRECISION,
            COALESCE(p.is_available, false),
            EXISTS (
                SELECT 1
                FROM public.connections c
                WHERE ((c.requester_id = p_user_id AND c.recipient_id = p.id)
                   OR (c.recipient_id = p_user_id AND c.requester_id = p.id))
                  AND c.status = 'accepted'
            ),
            COALESCE(p.is_premium, false),
            COALESCE(p.donation_willingness, 'unspecified')
        FROM public.profiles AS p
        JOIN public.privacy_settings AS ps ON ps.user_id = p.id
        WHERE p.id <> p_user_id
          AND ps.show_in_discovery = true
          AND (NOT p_for_orbit OR ps.show_in_orbit = true)
          AND (p_blood_group IS NULL OR (
              p.blood_group::TEXT = p_blood_group
              AND (
                  ps.blood_group_visibility = 'public'
                  OR (
                      ps.blood_group_visibility = 'connections'
                      AND EXISTS (
                          SELECT 1
                          FROM public.connections c
                          WHERE ((c.requester_id = p_user_id AND c.recipient_id = p.id)
                             OR (c.recipient_id = p_user_id AND c.requester_id = p.id))
                            AND c.status = 'accepted'
                      )
                  )
              )
          ))
          AND (NOT p_willing_only OR p.donation_willingness = 'willing')
          AND NOT EXISTS (
              SELECT 1
              FROM public.user_blocks AS ub
              WHERE (ub.blocker_id = p_user_id AND ub.blocked_id = p.id)
                 OR (ub.blocker_id = p.id AND ub.blocked_id = p_user_id)
          )
        ORDER BY LOWER(COALESCE(p.display_name, '')), p.id
        LIMIT LEAST(GREATEST(p_limit, 1), 100)
        OFFSET GREATEST(p_offset, 0);

        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.display_name,
        p.avatar_url,
        CASE
            WHEN ps.blood_group_visibility = 'public'
                THEN p.blood_group::TEXT
            WHEN ps.blood_group_visibility = 'connections'
                AND EXISTS (
                    SELECT 1
                    FROM public.connections c
                    WHERE ((c.requester_id = p_user_id AND c.recipient_id = p.id)
                       OR (c.recipient_id = p_user_id AND c.requester_id = p.id))
                      AND c.status = 'accepted'
                )
                THEN p.blood_group::TEXT
            ELSE NULL
        END,
        ci.name,
        r.name,
        co.name,
        ROUND(
            (ST_Distance(
                COALESCE(ul.current_coordinates, ul.home_coordinates),
                v_own_coordinates
            ) / 1000.0)::numeric,
            2
        )::DOUBLE PRECISION AS approximate_distance_km,
        COALESCE(p.is_available, false),
        EXISTS (
            SELECT 1
            FROM public.connections c
            WHERE ((c.requester_id = p_user_id AND c.recipient_id = p.id)
               OR (c.recipient_id = p_user_id AND c.requester_id = p.id))
              AND c.status = 'accepted'
        ),
        COALESCE(p.is_premium, false),
        COALESCE(p.donation_willingness, 'unspecified')
    FROM public.profiles AS p
    JOIN public.privacy_settings AS ps ON ps.user_id = p.id
    JOIN public.user_locations AS ul ON ul.user_id = p.id
    LEFT JOIN public.cities AS ci ON ci.id = CASE
        WHEN ul.current_coordinates IS NOT NULL THEN ul.current_city_id
        ELSE ul.home_city_id
    END
    LEFT JOIN public.regions AS r ON r.id = CASE
        WHEN ul.current_coordinates IS NOT NULL THEN ul.current_region_id
        ELSE ul.home_region_id
    END
    LEFT JOIN public.countries AS co ON co.id = CASE
        WHEN ul.current_coordinates IS NOT NULL THEN ul.current_country_id
        ELSE ul.home_country_id
    END
    WHERE p.id <> p_user_id
      AND ps.show_in_discovery = true
      AND (NOT p_for_orbit OR ps.show_in_orbit = true)
      AND COALESCE(ul.current_coordinates, ul.home_coordinates) IS NOT NULL
      AND NOT EXISTS (
          SELECT 1
          FROM public.user_blocks AS ub
          WHERE (ub.blocker_id = p_user_id AND ub.blocked_id = p.id)
             OR (ub.blocker_id = p.id AND ub.blocked_id = p_user_id)
      )
      AND (p_blood_group IS NULL OR p.blood_group::TEXT = p_blood_group)
      AND (NOT p_willing_only OR p.donation_willingness = 'willing')
      AND ST_DWithin(
          COALESCE(ul.current_coordinates, ul.home_coordinates),
          v_own_coordinates,
          GREATEST(p_radius_km, 1) * 1000
      )
    ORDER BY
        ST_Distance(COALESCE(ul.current_coordinates, ul.home_coordinates), v_own_coordinates) ASC,
        p.id ASC
    LIMIT LEAST(GREATEST(p_limit, 1), 100)
    OFFSET GREATEST(p_offset, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.find_nearby_users(UUID, TEXT, INTEGER, INTEGER, INTEGER, BOOLEAN, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_nearby_users(UUID, TEXT, INTEGER, INTEGER, INTEGER, BOOLEAN, BOOLEAN) TO authenticated;
