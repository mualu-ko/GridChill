/** Open-Meteo hourly ambient temperature (no API key required). */

export const NAIROBI = { latitude: -1.2921, longitude: 36.8219 } as const;

interface OpenMeteoResponse {
  hourly?: { time?: string[]; temperature_2m?: (number | null)[] };
}

/** Returns 24 values (index = local hour, Africa/Nairobi) for today. */
export async function fetchAmbientHourlyC(
  coords: { latitude: number; longitude: number } = NAIROBI,
  fetchImpl: typeof fetch = fetch,
): Promise<number[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}` +
    `&longitude=${coords.longitude}&hourly=temperature_2m` +
    `&timezone=Africa%2FNairobi&forecast_days=1`;
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`Open-Meteo request failed: ${res.status}`);
  const data = (await res.json()) as OpenMeteoResponse;
  const temps = data.hourly?.temperature_2m;
  if (!temps || temps.length < 24) throw new Error("Open-Meteo returned no hourly data");
  return temps.slice(0, 24).map((t, i) => {
    if (t == null) throw new Error(`Missing temperature for hour ${i}`);
    return t;
  });
}
