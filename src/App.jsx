import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMapEvents,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ===============================
// FIX ICON LEAFLET
// ===============================

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",

  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",

  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// ===============================
// MAP CLICK
// ===============================

function MapClick({ onMapClick }) {
  useMapEvents({
    click(e) {
      onMapClick([
        e.latlng.lat,
        e.latlng.lng,
      ]);
    },
  });

  return null;
}

// ===============================
// FORMAT WAKTU
// ===============================

function formatTime(seconds) {
  const minutes = Math.round(seconds / 60);

  if (minutes < 60) {
    return `${minutes} menit`;
  }

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  return `${hours} jam ${remaining} menit`;
}

// ===============================
// FORMAT JARAK
// ===============================

function formatDistance(meters) {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }

  return `${(meters / 1000).toFixed(1)} km`;
}

// ===============================
// CARI ROUTE OSRM
// ===============================

async function findRoutes(start, destination) {
  const coordinates =
    `${start[1]},${start[0]};${destination[1]},${destination[0]}`;

  const url =
    `https://router.project-osrm.org/route/v1/driving/${coordinates}` +
    `?alternatives=true` +
    `&overview=full` +
    `&steps=true` +
    `&geometries=geojson`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Server routing tidak dapat dihubungi.");
  }

  const data = await response.json();

  if (data.code !== "Ok") {
    throw new Error("Rute tidak ditemukan.");
  }

  return data.routes;
}

// ===============================
// APP
// ===============================

export default function App() {
  const [start, setStart] = useState(null);

  const [destination, setDestination] =
    useState(null);

  const [routes, setRoutes] = useState([]);

  const [selectedRoute, setSelectedRoute] =
    useState(0);

  const [mode, setMode] =
    useState("start");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [searchDestination, setSearchDestination] =
    useState("");

  // ===============================
  // GPS USER
  // ===============================

  useEffect(() => {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung GPS.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setStart([
          position.coords.latitude,
          position.coords.longitude,
        ]);
      },

      () => {
        setError(
          "GPS tidak diizinkan. Klik peta untuk memilih lokasi awal."
        );
      },

      {
        enableHighAccuracy: true,
        timeout: 10000,
      }
    );
  }, []);

  // ===============================
  // KLIK MAP
  // ===============================

  function handleMapClick(position) {
    if (mode === "start") {
      setStart(position);
      setMode("destination");
    } else {
      setDestination(position);
      setMode("start");
    }

    setRoutes([]);
    setError("");
  }

  // ===============================
  // CARI ALAMAT
  // ===============================

  async function searchLocation() {
    if (!searchDestination.trim()) {
      return;
    }

    try {
      setLoading(true);
      setError("");

      const url =
        `https://nominatim.openstreetmap.org/search?` +
        `format=json&limit=1&q=${encodeURIComponent(
          searchDestination
        )}`;

      const response = await fetch(url);

      const data = await response.json();

      if (!data.length) {
        throw new Error(
          "Lokasi tidak ditemukan."
        );
      }

      const location = data[0];

      setDestination([
        parseFloat(location.lat),
        parseFloat(location.lon),
      ]);

      setMode("start");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // ANALISIS ROUTE
  // ===============================

  async function calculateRoutes() {
    if (!start) {
      setError(
        "Lokasi awal belum tersedia."
      );
      return;
    }

    if (!destination) {
      setError(
        "Silakan pilih tujuan terlebih dahulu."
      );
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result =
        await findRoutes(
          start,
          destination
        );

      // Rute tercepat di urutan pertama
      const sorted =
        [...result].sort(
          (a, b) =>
            a.duration - b.duration
        );

      setRoutes(sorted);
      setSelectedRoute(0);

    } catch (err) {
      console.error(err);

      setError(
        err.message ||
        "Gagal mencari rute."
      );
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // RESET
  // ===============================

  function reset() {
    setDestination(null);
    setRoutes([]);
    setSelectedRoute(0);
    setSearchDestination("");
    setError("");
    setMode("destination");
  }

  // ===============================
  // ANALISIS
  // ===============================

  const fastest = routes[0];

  const difference =
    routes.length > 1
      ? Math.round(
          (routes[1].duration -
            routes[0].duration) /
            60
        )
      : 0;

  // ===============================
  // RENDER
  // ===============================

  return (
    <div className="app">

      {/* ==========================
          SIDEBAR
      =========================== */}

      <div className="sidebar">

        <div className="brand">
          <div className="logo">
            ⚡
          </div>

          <div>
            <h1>FasterRoute</h1>

            <p>
              Analisis rute tercepat
            </p>
          </div>
        </div>

        {/* SEARCH */}

        <div className="search">

          <input
            value={searchDestination}
            onChange={(e) =>
              setSearchDestination(
                e.target.value
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                searchLocation();
              }
            }}
            placeholder="Cari tujuan..."
          />

          <button
            onClick={searchLocation}
          >
            🔎
          </button>

        </div>

        {/* INSTRUCTION */}

        <div className="instruction">

          {mode === "start"
            ? "📍 Klik peta untuk memilih lokasi awal"
            : "🏁 Klik peta untuk memilih tujuan"}

        </div>

        {/* START */}

        <div className="location">

          <div className="location-icon start">
            A
          </div>

          <div>

            <small>
              Lokasi awal
            </small>

            <strong>
              {start
                ? `${start[0].toFixed(
                    5
                  )}, ${start[1].toFixed(
                    5
                  )}`
                : "Mencari GPS..."}
            </strong>

          </div>

        </div>

        {/* DESTINATION */}

        <div className="location">

          <div className="location-icon destination">
            B
          </div>

          <div>

            <small>
              Tujuan
            </small>

            <strong>
              {destination
                ? `${destination[0].toFixed(
                    5
                  )}, ${destination[1].toFixed(
                    5
                  )}`
                : "Belum dipilih"}
            </strong>

          </div>

        </div>

        {/* BUTTON */}

        <button
          className="find-button"
          onClick={calculateRoutes}
          disabled={loading}
        >
          {loading
            ? "⏳ Menganalisis..."
            : "⚡ Cari Rute Tercepat"}
        </button>

        <button
          className="reset-button"
          onClick={reset}
        >
          Reset
        </button>

        {/* ERROR */}

        {error && (
          <div className="error">
            ⚠️ {error}
          </div>
        )}

        {/* ==========================
            ANALYSIS
        =========================== */}

        {fastest && (

          <div className="best-route">

            <div className="best-title">
              ⚡ RUTE TERCEPAT
            </div>

            <div className="best-time">
              {formatTime(
                fastest.duration
              )}
            </div>

            <div className="best-distance">
              {formatDistance(
                fastest.distance
              )}
            </div>

            {difference > 0 && (
              <div className="saving">
                🟢 Sekitar{" "}
                <b>
                  {difference} menit
                </b>{" "}
                lebih cepat dari
                alternatif berikutnya.
              </div>
            )}

          </div>

        )}

        {/* ==========================
            ROUTES
        =========================== */}

        {routes.length > 0 && (

          <div className="route-list">

            <h3>
              Pilihan Rute
            </h3>

            {routes.map(
              (route, index) => {

                const selected =
                  selectedRoute === index;

                return (

                  <div
                    key={index}
                    className={
                      selected
                        ? "route selected"
                        : "route"
                    }
                    onClick={() =>
                      setSelectedRoute(
                        index
                      )
                    }
                  >

                    <div className="route-top">

                      <strong>
                        {index === 0
                          ? "⚡ Tercepat"
                          : `Rute ${index + 1}`}
                      </strong>

                      {index === 0 && (
                        <span>
                          TERBAIK
                        </span>
                      )}

                    </div>

                    <div className="route-info">

                      <b>
                        {formatTime(
                          route.duration
                        )}
                      </b>

                      <span>
                        {formatDistance(
                          route.distance
                        )}
                      </span>

                    </div>

                    {route.legs?.[0]
                      ?.summary && (

                      <small>
                        {
                          route.legs[0]
                            .summary
                        }
                      </small>

                    )}

                  </div>

                );
              }
            )}

          </div>

        )}

      </div>

      {/* ==========================
          MAP
      =========================== */}

      <div className="map-wrapper">

        <MapContainer
          center={
            start || [
              3.5952,
              98.6722,
            ]
          }
          zoom={13}
          className="map"
        >

          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClick
            onMapClick={
              handleMapClick
            }
          />

          {/* START MARKER */}

          {start && (

            <Marker
              position={start}
            >

              <Popup>
                📍 Lokasi awal
              </Popup>

            </Marker>

          )}

          {/* DESTINATION */}

          {destination && (

            <Marker
              position={
                destination
              }
            >

              <Popup>
                🏁 Tujuan
              </Popup>

            </Marker>

          )}

          {/* ROUTES */}

          {routes.map(
            (route, index) => {

              const coordinates =
                route.geometry.coordinates.map(
                  ([lng, lat]) => [
                    lat,
                    lng,
                  ]
                );

              const selected =
                selectedRoute === index;

              return (

                <Polyline
                  key={index}
                  positions={
                    coordinates
                  }
                  pathOptions={{
                    color:
                      index === 0
                        ? "#00c853"
                        : selected
                        ? "#2196f3"
                        : "#9e9e9e",

                    weight:
                      selected
                        ? 8
                        : 5,

                    opacity:
                      selected
                        ? 1
                        : 0.6,
                  }}
                  eventHandlers={{
                    click: () =>
                      setSelectedRoute(
                        index
                      ),
                  }}
                />

              );
            }
          )}

        </MapContainer>

        {/* MAP LABEL */}

        {fastest && (

          <div className="map-card">

            <div>
              <b>
                ⚡ Rute tercepat
              </b>
            </div>

            <strong>
              {formatTime(
                fastest.duration
              )}
            </strong>

            <span>
              {" "}
              •{" "}
              {formatDistance(
                fastest.distance
              )}
            </span>

          </div>

        )}

      </div>

    </div>
  );
}
