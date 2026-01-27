import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { ViolenceEvent } from '../types';
import L from 'leaflet';

// Fix for default marker icon in React-Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapProps {
    events: ViolenceEvent[];
}

export function Map({ events }: MapProps) {
    return (
        <MapContainer center={[46.603354, 1.888334]} zoom={6} className="h-full w-full rounded-lg shadow-lg">
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {events.map((event) => (
                <Marker key={event.id} position={[event.latitude, event.longitude]}>
                    <Popup>
                        <div className="p-2">
                            <h3 className="font-bold text-lg">{event.title}</h3>
                            <p className="text-sm text-gray-600">{event.date}</p>
                            <p className="my-2">{event.description}</p>
                            <div className="mt-2">
                                <span className={`px-2 py-1 rounded text-xs font-semibold ${event.severity > 3 ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                                    }`}>
                                    Niveau {event.severity}
                                </span>
                                <a href={event.source_url} target="_blank" rel="noopener noreferrer" className="ml-2 text-blue-500 text-xs hover:underline">
                                    Source
                                </a>
                            </div>
                        </div>
                    </Popup>
                </Marker>
            ))}
        </MapContainer>
    );
}
