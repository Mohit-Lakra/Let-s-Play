import { useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMapEvents,
} from "react-leaflet";
function Picker({ choose }) {
  useMapEvents({ click: (e) => choose([e.latlng.lng, e.latlng.lat]) });
  return null;
}
export default function Area({ coords, onChange, players = [] }) {
  const [error, setError] = useState("");
  function locate() {
    if (!navigator.geolocation) {
      setError("Select a point on the map.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        onChange([p.coords.longitude, p.coords.latitude]);
        setError("");
      },
      () => setError("Location unavailable. Tap the map to choose your area."),
      { timeout: 10000 },
    );
  }
  const center = coords ? [coords[1], coords[0]] : [28.61, 77.21];
  return (
    <div>
      <div className="row">
        <strong>
          {coords ? "Search area selected" : "Choose a search area"}
        </strong>
        <button type="button" className="quiet" onClick={locate}>
          Use my location
        </button>
      </div>
      <p>Tap the map to choose an area or public venue.</p>
      <MapContainer
        key={coords?.join(",") || "initial"}
        center={center}
        zoom={12}
        className="area-map"
      >
        <TileLayer
          attribution="© OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Picker choose={onChange} />
        {coords && <CircleMarker center={center} radius={8} />}
        {players.map((p) => (
          <CircleMarker
            key={p.userId._id}
            center={[p.area[1], p.area[0]]}
            radius={12}
            pathOptions={{ color: "#eb9c44" }}
          >
            <Popup>{p.userId.name} · approximate area</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      {error && <p role="status">{error}</p>}
    </div>
  );
}
