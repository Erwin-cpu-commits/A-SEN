import { useState } from 'react';
import { Calendar, Check, MapPin } from 'lucide-react';
import { COMMUNITY_EVENTS } from '../data/catalog';

interface EventsViewProps {
  city: string;
  rsvpedEventIds: string[];
  onToggleRsvp: (eventId: string) => void;
  onEditCity: () => void;
}

const EVENT_FILTERS = ['All', 'Clean-up', 'Planting', 'Collection', 'Workshop'] as const;

export function EventsView({
  city,
  rsvpedEventIds,
  onToggleRsvp,
  onEditCity,
}: EventsViewProps) {
  const [filter, setFilter] = useState<(typeof EVENT_FILTERS)[number]>('All');

  const events =
    filter === 'All'
      ? COMMUNITY_EVENTS
      : COMMUNITY_EVENTS.filter((e) => e.category === filter);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#e2e8e2]">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-[#111d15]">
            Events near {city || 'your area'}
          </h1>
          <p className="text-[#526056] mt-2 text-[15px] leading-relaxed">
            Community clean-ups, plantings, and workshops are for local awareness. Attending events does not award eco points.
          </p>
        </div>
        <button
          type="button"
          onClick={onEditCity}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#eef2ee] hover:bg-[#e1e8e2] text-[#111d15] text-xs font-medium transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          {city ? 'Change city' : 'Set your city'}
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#eef2ee] rounded-lg w-fit overflow-x-auto max-w-full">
        {EVENT_FILTERS.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === cat
                ? 'bg-white text-[#111d15] shadow-sm'
                : 'text-[#526056] hover:text-[#111d15]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-[#e2e8e2] divide-y divide-[#edf1ed]">
        {events.map((ev) => {
          const isGoing = rsvpedEventIds.includes(ev.id);
          return (
            <div
              key={ev.id}
              className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
            >
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs text-[#526056]">
                  {ev.category} · {ev.schedule}
                </p>
                <h2 className="text-lg font-semibold text-[#111d15]">
                  {ev.title}
                </h2>
                <p className="text-sm text-[#526056] max-w-2xl leading-relaxed">
                  {ev.description}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#526056]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {ev.schedule}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {ev.venue}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleRsvp(ev.id)}
                className={`min-h-[42px] px-5 py-2 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isGoing
                    ? 'bg-[#e8f3eb] text-[#115a34] hover:bg-[#d9ecde]'
                    : 'bg-[#111d15] text-white hover:bg-[#203326]'
                }`}
              >
                {isGoing && <Check className="w-4 h-4" />}
                <span>{isGoing ? 'Going' : 'RSVP'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
