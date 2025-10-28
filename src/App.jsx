import  { useEffect, useState, useMemo } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-markercluster";
import "leaflet/dist/leaflet.css";
import axios from "axios";

const FEED_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

function ResetView({ position = [20, 0], zoom = 2 }) {
  const map = useMap();
  return (
    <div className="absolute top-3 right-3 ">
      <button
        onClick={() => map.setView(position, zoom)}
        className="bg-white border border-gray-300 rounded-md px-3 py-1 shadow hover:bg-gray-100 text-sm"
      >
        Reset View
      </button>
    </div>
  );
}

export default function App() {
  const [quakes, setQuakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [minMag, setMinMag] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function fetchFeed() {
      setLoading(true);
      try {
        const res = await axios.get(FEED_URL);
        const pts = res.data.features.map((f) => {
          const [lon, lat, depth] = f.geometry.coordinates;
          const p = f.properties;
          return {
            id: p.id,
            lat,
            lng: lon,
            depth,
            mag: p.mag,
            place: p.place,
            time: p.time,
            url: p.url,
          };
        });
        if (!cancelled) setQuakes(pts);
      } catch (err) {
        console.error("Error fetching feed", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchFeed();
    const interval = setInterval(fetchFeed, 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [refreshKey]);

  const visibleQuakes = useMemo(
    () => quakes.filter((q) => (q.mag || 0) >= minMag),
    [quakes, minMag]
  );

  const colorByDepth = (depth) => {
    const d = Math.max(0, Math.min(700, depth || 0));
    const t = d / 700;
    const r = Math.round(255 * (1 - t));
    const g = Math.round(120 * (1 - Math.abs(0.5 - t) * 2));
    const b = Math.round(255 * t);
    return `rgb(${r},${g},${b})`;
  };

  const radiusByMag = (mag) => 3 + Math.pow(Math.max(0, mag || 0), 1.6) * 1.8;

  return (
    <div className="h-screen flex flex-col font-sans">
      {/* Header */}
      <header className="flex justify-between items-center px-6 py-3 bg-slate-900 text-white">
        <h1 className="text-lg font-semibold">🌍 Earthquake Visualizer — Past 24 Hours</h1>
        <div className="flex gap-3 items-center">
          <span className="text-sm opacity-80">Data: USGS GeoJSON Feed</span>
          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            className="px-3 py-1 bg-white text-slate-900 text-sm rounded-md border border-gray-300 hover:bg-gray-100"
          >
            Refresh
          </button>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row p-4 gap-4 bg-gray-50">
        {/* Sidebar Controls */}
        <div className="w-full md:w-72 bg-white p-4 rounded-xl shadow">
          <h2 className="font-bold mb-3 text-gray-800">Controls</h2>

          <label className="block text-sm font-medium text-gray-700 mb-1">
            Minimum Magnitude: <span className="font-semibold">{minMag}</span>
          </label>
          <input
            type="range"
            min="0"
            max="7"
            step="0.1"
            value={minMag}
            onChange={(e) => setMinMag(parseFloat(e.target.value))}
            className="w-full accent-blue-600 mb-4"
          />

          <div className="text-sm text-gray-700 space-y-1 mb-4">
            <p>Total quakes: <strong>{quakes.length}</strong></p>
            <p>Shown (mag ≥ {minMag}): <strong>{visibleQuakes.length}</strong></p>
          </div>

          <div className="border-t border-gray-200 pt-3 text-sm text-gray-700">
            <h3 className="font-semibold mb-1">Legend</h3>
            <p>• Size = magnitude</p>
            <p>• Color: red = shallow, blue = deep</p>
            <p>• Click marker for details</p>
          </div>

          <div className="mt-4 text-xs text-gray-500 italic">
            For Casey — geography student visualizing global seismic patterns 🌎
          </div>
        </div>

        {/* Map Section */}
        <div className="flex-1 relative rounded-xl shadow overflow-hidden">
          <MapContainer center={[20, 0]} zoom={2} className="h-full w-full z-0">
            <TileLayer
              attribution="© OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <ResetView position={[20, 0]} zoom={2} />
            <MarkerClusterGroup>
              {visibleQuakes.map((q) => (
                <CircleMarker
                  key={q.id}
                  center={[q.lat, q.lng]}
                  radius={radiusByMag(q.mag)}
                  fillOpacity={0.8}
                  stroke={false}
                  pathOptions={{
                    color: colorByDepth(q.depth),
                    fillColor: colorByDepth(q.depth),
                  }}
                >
                  <Popup>
                    <div className="text-sm">
                      <div className="font-semibold text-slate-800 mb-1">
                        {q.place || "Unknown location"}
                      </div>
                      <p>Magnitude: <strong>{q.mag}</strong></p>
                      <p>Depth: <strong>{q.depth} km</strong></p>
                      <p>Time: {new Date(q.time).toLocaleString()}</p>
                      <a
                        href={q.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 underline text-xs mt-1 block"
                      >
                        View details ↗
                      </a>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
            </MarkerClusterGroup>
          </MapContainer>

          {loading && (
            <div className="absolute top-4 left-4 bg-white/90 p-2 rounded-md text-sm shadow">
              Loading earthquakes…
            </div>
          )}
        </div>
      </div>

      <footer className="text-xs text-center py-2 bg-slate-800 text-white">
        Feed: {FEED_URL}
      </footer>
    </div>
  );
}
