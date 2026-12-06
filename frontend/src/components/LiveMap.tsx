import { useEffect, useState } from 'react'; import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet'; import L from 'leaflet'; import 'leaflet/dist/leaflet.css';
type P = { lat: number; lng: number };
const dot = (c: string) => L.divIcon({ className: '', html: `<div style="width:18px;height:18px;border-radius:50%;background:${c};border:3px solid #fff;box-shadow:0 0 0 2px ${c}55"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
function Fit({ pts }: { pts: P[] }) { const map = useMap(); useEffect(() => { if (pts.length) map.fitBounds(pts.map(p => [p.lat, p.lng] as [number, number]), { padding: [40, 40], maxZoom: 16 }); }, [pts.map(p => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join('|')]); return null; }
function Resize() { const map = useMap(); useEffect(() => { const fix = () => map.invalidateSize(); const t = setTimeout(fix, 400); const ro = new ResizeObserver(fix); ro.observe(map.getContainer()); window.addEventListener('resize', fix); return () => { clearTimeout(t); ro.disconnect(); window.removeEventListener('resize', fix); }; }, [map]); return null; }
export default function LiveMap({ hospital, donors }: { hospital: P; donors: P[] }) {
  const [route, setRoute] = useState<[number, number][] | null>(null); const [info, setInfo] = useState(''); const d = donors[0]; const key = d ? `${d.lat.toFixed(3)},${d.lng.toFixed(3)}` : '';
  useEffect(() => {
    if (!d) { setRoute(null); setInfo(''); return; }
    fetch(`https://router.project-osrm.org/route/v1/driving/${d.lng},${d.lat};${hospital.lng},${hospital.lat}?overview=full&geometries=geojson`)
      .then(r => r.json()).then(j => { const rt = j.routes?.[0]; if (!rt) throw 0; setRoute(rt.geometry.coordinates.map((c: number[]) => [c[1], c[0]])); setInfo(`Road route: ${(rt.distance / 1000).toFixed(1)} km, ~${Math.round(rt.duration / 60)} min (OSRM, no live traffic)`); })
      .catch(() => { setRoute([[d.lat, d.lng], [hospital.lat, hospital.lng]]); setInfo('Route service unavailable. Showing straight line.'); });
  }, [key, hospital.lat, hospital.lng]);
  return (<div><div className="h-72 overflow-hidden rounded-2xl border border-ua-border"><MapContainer center={[hospital.lat, hospital.lng]} zoom={13} className="h-full w-full">
    <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Marker position={[hospital.lat, hospital.lng]} icon={dot('#DC202B')}><Tooltip permanent direction="top" offset={[0, -10]}>Hospital</Tooltip></Marker>{donors.map((p, i) => <Marker key={i} position={[p.lat, p.lng]} icon={dot('#2563EB')}><Tooltip permanent direction="top" offset={[0, -10]}>Donor</Tooltip></Marker>)}
    {route && <Polyline positions={route} pathOptions={{ color: '#2563EB', weight: 4 }} />}<Resize /><Fit pts={[hospital, ...donors]} /></MapContainer></div>
    <p className="mt-1 text-xs text-slate-500">Red: hospital · Blue: donor. {info}</p></div>);
}
