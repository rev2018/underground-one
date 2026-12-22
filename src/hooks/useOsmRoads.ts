import { useCallback, useEffect, useRef, useState } from 'react';
import { loadOsmRoads, type OsmRoadFeature } from '../lib/openStreetMap';

export function useOsmRoads(cityId: string, lat: number, lng: number) {
  const [roads, setRoads] = useState<OsmRoadFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const forceNextRequest = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const forceRefresh = forceNextRequest.current;
    forceNextRequest.current = false;
    setLoading(true);
    setError(null);

    loadOsmRoads(lat, lng, controller.signal, forceRefresh)
      .then((result) => {
        if (!controller.signal.aborted) setRoads(result);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Unable to load OpenStreetMap road geometry.');
        setRoads([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [cityId, lat, lng, refreshToken]);

  const refresh = useCallback(() => {
    forceNextRequest.current = true;
    setRefreshToken((value) => value + 1);
  }, []);
  return { roads, loading, error, refresh };
}
