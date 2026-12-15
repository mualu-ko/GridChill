import { fallbackWeather, type Weather } from "./sim";

export const LOCATIONS = {
  naivasha: { id: "naivasha", label: "Naivasha (Cut Roses)", lat: -0.7167, lon: 36.4333, commodity: "cut_roses" },
  tatu: { id: "tatu", label: "Tatu City, Kiambu (Hass Avocados)", lat: -1.1453, lon: 36.9036, commodity: "hass_avocado" },
  industrial: { id: "industrial", label: "Industrial Area, Nairobi (Frozen Meat)", lat: -1.3086, lon: 36.8456, commodity: "frozen_meat" },
} as const;
export type LocationId = keyof typeof LOCATIONS;

export interface WeatherResult extends Weather { live: boolean }

export async function fetchWeather(id: LocationId): Promise<WeatherResult> {
  const loc = LOCATIONS[id];
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&hourly=temperature_2m,direct_radiation&forecast_days=1&timezone=Africa%2FNairobi`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const j = (await res.json()) as { hourly?: { temperature_2m?: number[]; direct_radiation?: number[] } };
    const temp = j.hourly?.temperature_2m?.slice(0, 24) ?? [];
    const solar = j.hourly?.direct_radiation?.slice(0, 24) ?? [];
    if (temp.length < 24) throw new Error("short");
    return { temp, solar, live: true };
  } catch {
    return { ...fallbackWeather(loc.lat), live: false };
  }
}
