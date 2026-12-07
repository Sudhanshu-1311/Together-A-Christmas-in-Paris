import { CloudRain, CloudSnow, Compass, Moon, Sun, Sunrise, Sunset, X } from 'lucide-react';
import type { TimeOfDay, WeatherType } from '../types/game';
import { PARIS_WAYPOINTS } from '../world/parisWorld';

interface WorldPanelProps {
  activeArea: string;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  onSelectTime: (time: TimeOfDay) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onTravel: (waypointId: string) => void;
  onClose: () => void;
}

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
  { id: 'morning', label: 'Morning', icon: Sunrise },
  { id: 'afternoon', label: 'Afternoon', icon: Sun },
  { id: 'sunset', label: 'Sunset', icon: Sunset },
  { id: 'night', label: 'Night', icon: Moon },
];

const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string; icon: typeof Sun }> = [
  { id: 'clear', label: 'Clear', icon: Sun },
  { id: 'snowfall', label: 'Snowfall', icon: CloudSnow },
  { id: 'heavy_snowfall', label: 'Heavy Snow', icon: CloudSnow },
  { id: 'rain', label: 'Rain', icon: CloudRain },
];

/**
 * Compact Paris World Guide & Weather/Time drawer:
 * Lets players switch Paris time-of-day, weather, or stroll/fast-travel directly to any
 * connected district or their Private House.
 */
export function WorldPanel({
  activeArea,
  timeOfDay,
  weather,
  onSelectTime,
  onSelectWeather,
  onTravel,
  onClose,
}: WorldPanelProps) {
  return (
    <div
      className="fixed inset-0 z-35 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 22, 0.72)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="world-panel-title"
        className="w-full max-w-lg rounded-xl border border-[#f4c97a]/35 p-6 text-[#f8f3ea] max-h-[88vh] overflow-y-auto"
        style={{ backgroundColor: '#0e172b', boxShadow: '0 22px 54px rgba(0,0,0,0.68)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-[#f4c97a]" />
              <h2 id="world-panel-title" className="font-display text-3xl font-semibold text-[#fff7e8]">
                Paris World & Weather
              </h2>
            </div>
            <div className="text-xs text-[#b8c4d9] mt-1">Current Area: {activeArea}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Paris World panel"
            className="w-9 h-9 rounded-lg bg-[#172442] hover:bg-[#22355e] flex items-center justify-center text-[#f4e8d2] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Time of Day */}
        <section className="mt-5">
          <div className="text-xs text-[#d6c8b2] mb-2">Time of Day</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = timeOfDay === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectTime(opt.id)}
                  aria-pressed={active}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e8b863] text-[#141926] border-[#f4c97a]'
                      : 'bg-[#16233f] text-[#d5ddec] border-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Weather */}
        <section className="mt-5">
          <div className="text-xs text-[#d6c8b2] mb-2">Paris Weather</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WEATHER_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = weather === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectWeather(opt.id)}
                  aria-pressed={active}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e8b863] text-[#141926] border-[#f4c97a]'
                      : 'bg-[#16233f] text-[#d5ddec] border-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Connected Paris Districts & Private House */}
        <section className="mt-5">
          <div className="text-xs text-[#d6c8b2] mb-2">
            Connected Paris Districts <span className="text-[#9fa9bd]">· Walk freely or jump directly</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PARIS_WAYPOINTS.map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => {
                  onTravel(wp.id);
                  onClose();
                }}
                className="text-left p-3 rounded-lg bg-[#16233f] hover:bg-[#1f3159] border border-[#f4c97a]/20 transition-colors cursor-pointer"
              >
                <div className="font-display text-base font-semibold text-[#fff5e2] leading-tight">
                  {wp.name}
                </div>
                <div className="text-[11px] text-[#b8c4d9] mt-0.5">{wp.subtitle}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
