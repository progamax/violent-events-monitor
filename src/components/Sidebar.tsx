import type { ViolenceEvent } from '../types';
import { Search, ShieldAlert, ExternalLink } from 'lucide-react';

interface SidebarProps {
    events: ViolenceEvent[];
    onFilterChange: (type: string) => void;
}

export function Sidebar({ events, onFilterChange }: SidebarProps) {
    const categories = ['Emeute', 'Agression', 'Manifestation', 'Autre'];

    return (
        <div className="w-96 bg-white shadow-xl h-full flex flex-col z-[1000] relative">
            <div className="p-4 border-b bg-slate-900 text-white flex items-center gap-3">
                <ShieldAlert className="h-8 w-8 text-red-500" />
                <div>
                    <h1 className="text-xl font-bold">Vigilance Violence</h1>
                    <p className="text-xs text-slate-400">Veille géopolitique temps réel</p>
                </div>
            </div>

            <div className="p-4 border-b">
                <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Rechercher..."
                        className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                    <span className="text-xs font-semibold text-gray-500 uppercase w-full mb-1">Filtrer par type</span>
                    <button
                        onClick={() => onFilterChange('All')}
                        className="px-3 py-1 text-xs rounded-full bg-slate-100 hover:bg-slate-200"
                    >
                        Tous
                    </button>
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => onFilterChange(cat)}
                            className="px-3 py-1 text-xs rounded-full bg-slate-100 hover:bg-slate-200"
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto">
                <h2 className="px-4 py-3 text-sm font-bold text-gray-500 bg-gray-50 sticky top-0">
                    Derniers évènements ({events.length})
                </h2>
                {events.map((event) => (
                    <div key={event.id} className="p-4 border-b hover:bg-gray-50 cursor-pointer transition-colors">
                        <div className="flex justify-between items-start mb-1">
                            <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${event.severity > 3 ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'
                                }`}>
                                {event.category}
                            </span>
                            <span className="text-xs text-gray-400">{new Date(event.date).toLocaleDateString()}</span>
                        </div>
                        <h3 className="font-semibold text-sm text-slate-900 mb-1">{event.title}</h3>
                        <p className="text-xs text-gray-500 line-clamp-2">{event.description}</p>
                        <div className="mt-2 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-400">{event.location_name}</span>
                                <a
                                    href={event.source_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-slate-400 hover:text-blue-500 transition-colors"
                                    onClick={(e) => e.stopPropagation()}
                                    title="Voir la source"
                                >
                                    <ExternalLink className="h-3 w-3" />
                                </a>
                            </div>
                            <div className="flex gap-1" title={`Gravité: ${event.severity}/5`}>
                                {[...Array(5)].map((_, i) => (
                                    <div key={i} className={`h-1.5 w-1.5 rounded-full ${i < event.severity ? 'bg-red-500' : 'bg-gray-200'}`} />
                                ))}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="p-3 border-t text-center text-xs text-gray-400">
                Données collectées via IA • Mis à jour il y a 5m
            </div>
        </div>
    );
}
