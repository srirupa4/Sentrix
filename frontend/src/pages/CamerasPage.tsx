import React, { useEffect, useRef } from 'react';
import { useData } from '../context/DataContext';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Video, Info } from 'lucide-react';

export const CamerasPage: React.FC = () => {
  const { cameras, incidents } = useData();
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;
    if (!leafletRef.current) {
      const map = L.map(mapRef.current, { center: [12.9716, 77.5946], zoom: 15 });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      leafletRef.current = map;
    }

    const map = leafletRef.current;
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker) map.removeLayer(layer);
    });

    const icon = L.divIcon({
      className: 'safegrid-cam-pin',
      html: `<div style="background:#0A0F1E;border:2px solid #3B82F6;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;color:#60A5FA;font-weight:bold;font-size:10px;">CAM</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    cameras.forEach((cam) => {
      const count = incidents.filter((i) => i.camera_id === cam.id).length;
      L.marker([cam.latitude, cam.longitude], { icon })
        .addTo(map)
        .bindPopup(
          `<strong>${cam.id}: ${cam.name}</strong><br/>${cam.location_label}<br/>Zone: ${cam.zone}<br/>Candidates: ${count}`
        );
    });
  }, [cameras, incidents]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Camera Sources</h1>
        <p className="text-xs text-slate-400 mt-1">
          Registered surveillance camera feeds and station coordinates (demo station metadata).
        </p>
      </div>

      <div className="bg-[#111827] border border-[#1E293B] rounded-lg p-3.5 text-xs text-slate-300 flex items-center gap-2.5">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
        <span>
          Coordinates represent mounted camera station locations (demo data), never an individual&apos;s identity or location.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-2.5">
          {cameras.map((cam) => (
            <div key={cam.id} className="bg-[#111827] border border-[#1E293B] rounded-lg p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-400 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5" /> {cam.id}
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 text-[10px] font-bold">
                  {cam.status}
                </span>
              </div>
              <div className="font-semibold text-white">{cam.name}</div>
              <div className="text-slate-400">{cam.location_label}</div>
              <div className="text-[11px] text-slate-500 font-mono">
                {cam.latitude.toFixed(4)}, {cam.longitude.toFixed(4)}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-2 bg-[#111827] border border-[#1E293B] rounded-lg p-3 overflow-hidden">
          <div ref={mapRef} className="w-full h-[460px] rounded-md z-10" />
        </div>
      </div>
    </div>
  );
};
