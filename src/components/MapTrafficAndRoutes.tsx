// Source: Google Maps Platform Code Assist
import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { rankRouteOptionsByDuration, type ComputedRouteOption } from '../utils/driverTransport';

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface TrafficLayerInstance {
  setMap: (map: unknown | null) => void;
}

interface PolylineInstance {
  setOptions: (options: {
    strokeColor?: string;
    strokeOpacity?: number;
    strokeWeight?: number;
    zIndex?: number;
  }) => void;
  setMap: (map: unknown | null) => void;
}

interface ComputedRouteInstance {
  distanceMeters?: number;
  durationMillis?: number;
  viewport?: unknown;
  createPolylines: () => PolylineInstance[];
}

interface ComputeRoutesPayload {
  origin: LatLngPoint;
  destination: LatLngPoint;
  travelMode: 'DRIVING';
  routingPreference: 'TRAFFIC_AWARE';
  computeAlternativeRoutes: boolean;
  fields: string[];
}

interface MapsLibraryShape {
  TrafficLayer: new () => TrafficLayerInstance;
}

interface RoutesLibraryShape {
  Route: {
    computeRoutes: (request: ComputeRoutesPayload) => Promise<{ routes?: ComputedRouteInstance[] }>;
  };
}

/** Overlays real-time Google Maps traffic conditions on the active map instance. */
export function TrafficLayerOverlay({ enabled }: { enabled: boolean }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps') as unknown as MapsLibraryShape | null;
  const layerRef = useRef<TrafficLayerInstance | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;
    if (!layerRef.current) {
      layerRef.current = new mapsLib.TrafficLayer();
    }
    layerRef.current.setMap(enabled ? map : null);
    return () => {
      layerRef.current?.setMap(null);
    };
  }, [map, mapsLib, enabled]);

  return null;
}

export interface AlternateRoutesOverlayProps {
  active: boolean;
  origin: LatLngPoint;
  destination: LatLngPoint;
  selectedRouteIndex: number;
  onRoutesComputed: (options: ComputedRouteOption[], error: string | null) => void;
}

/**
 * Computes traffic-aware primary and alternative routes using the modern
 * Routes JS SDK (`Route.computeRoutes`), avoiding deprecated DirectionsService.
 */
export function AlternativeRoutesOverlay({
  active,
  origin,
  destination,
  selectedRouteIndex,
  onRoutesComputed,
}: AlternateRoutesOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as RoutesLibraryShape | null;
  const polylinesRef = useRef<PolylineInstance[]>([]);
  const routesDataRef = useRef<ComputedRouteInstance[]>([]);
  const onComputedRef = useRef(onRoutesComputed);
  const lastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    onComputedRef.current = onRoutesComputed;
  });

  const renderPolylines = (routes: ComputedRouteInstance[], chosenIndex: number) => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    if (!map || routes.length === 0) return;

    const nextLines: PolylineInstance[] = [];
    routes.forEach((route, idx) => {
      const isSelected = idx === chosenIndex;
      try {
        const lines = route.createPolylines();
        lines.forEach((line: PolylineInstance) => {
          line.setOptions({
            strokeColor: isSelected ? '#059669' : '#64748B',
            strokeOpacity: isSelected ? 0.92 : 0.48,
            strokeWeight: isSelected ? 6 : 4,
            zIndex: isSelected ? 10 : 1,
          });
          line.setMap(map);
          nextLines.push(line);
        });
      } catch {
        // Ignore if polyline creation fails on an individual alternate route
      }
    });
    polylinesRef.current = nextLines;

    const activeRoute = routes[chosenIndex] || routes[0];
    if (activeRoute?.viewport) {
      const fitBoundsFn = (map as unknown as { fitBounds?: (bounds: unknown) => void }).fitBounds;
      fitBoundsFn?.call(map, activeRoute.viewport);
    }
  };

  useEffect(() => {
    if (!active) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      routesDataRef.current = [];
      lastKeyRef.current = null;
      return;
    }
    if (!map || !routesLib) return;

    const reqKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
    if (lastKeyRef.current === reqKey && routesDataRef.current.length > 0) {
      renderPolylines(routesDataRef.current, selectedRouteIndex);
      return;
    }

    let cancelled = false;
    lastKeyRef.current = reqKey;

    const request: ComputeRoutesPayload = {
      origin,
      destination,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      computeAlternativeRoutes: true,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }: { routes?: ComputedRouteInstance[] }) => {
        if (cancelled) return;
        if (!routes || routes.length === 0) {
          routesDataRef.current = [];
          onComputedRef.current([], 'No alternate routes returned for this stop.');
          return;
        }
        routesDataRef.current = routes;
        const summaries = rankRouteOptionsByDuration(
          routes.map((r: ComputedRouteInstance, i: number) => ({
            label: i === 0 ? 'Primary Route' : `Alternative Route ${i}`,
            distanceMeters: r.distanceMeters ?? 0,
            durationMillis: r.durationMillis ?? 0,
          }))
        );
        const fastest = summaries.find((s) => s.isFastest);
        renderPolylines(routes, fastest ? fastest.index : 0);
        onComputedRef.current(summaries, null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('Routes API computeRoutes error:', err);
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('OVER_QUERY_LIMIT') || msg.includes('RESOURCE_EXHAUSTED')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onComputedRef.current(
          [],
          'Live Routes API unavailable for this API key — showing reported incident detours below.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [active, map, routesLib, origin.lat, origin.lng, destination.lat, destination.lng]);

  useEffect(() => {
    if (active && routesDataRef.current.length > 0) {
      renderPolylines(routesDataRef.current, selectedRouteIndex);
    }
  }, [selectedRouteIndex, active]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}
