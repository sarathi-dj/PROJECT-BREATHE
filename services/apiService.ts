import { GoogleGenAI, Type } from "@google/genai";
import { AQIData, GeminiForecast, Location, WeatherData, AQIMeasurement, StationData, HistoricalDataPoint } from '../types';
import { COUNTRIES } from "../constants";

const OPENAQ_API_URL = ((import.meta as any).env?.MODE === 'development') ? '/api/openaq/v3' : 'https://api.openaq.org/v3';
// Vite exposes env vars as import.meta.env.VITE_*, keep backwards fallbacks for other setups
const OPENAQ_API_KEY = (import.meta as any).env?.VITE_OPENAQ_API_KEY || process.env.REACT_APP_OPENAQ_API_KEY || process.env.OPENAQ_API_KEY;
const USE_MOCK = ((import.meta as any).env?.VITE_USE_MOCK === 'true') || (process.env.USE_MOCK === 'true');

const GEMINI_API_KEY = (import.meta as any).env?.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY || process.env.API_KEY;

// Helper that wraps fetch to provide clearer errors for network/CORS failures
async function safeFetch(input: RequestInfo, init?: RequestInit) {
  try {
    return await fetch(input, init);
  } catch (err: any) {
    // Typical browser-side network/CORS failure surfaces as a TypeError with message 'Failed to fetch'
    console.error('Network request failed:', err);
    throw new Error('Network error or blocked by CORS. Check the browser DevTools Network tab and confirm the request to OpenAQ is being sent and that the X-API-Key header is present. If the OpenAQ API does not allow browser requests, proxy the request server-side. Original error: ' + (err && err.message ? err.message : String(err)));
  }
}

export const calculateAqi = (measurements: AQIMeasurement[]): { aqi: number; mainPollutant: string, lastUpdated: string } => {
    const pm25 = measurements.find(m => m.parameter === 'pm25' && m.value >= 0);
    const o3 = measurements.find(m => m.parameter === 'o3' && m.value >= 0);
    const no2 = measurements.find(m => m.parameter === 'no2' && m.value >= 0);

    let aqi = 0;
    let mainPollutant = 'N/A';
    let lastUpdated = new Date().toISOString();

    if (pm25) {
        const value = pm25.value;
        if (value <= 12) aqi = Math.round(value * 4.16);
        else if (value <= 35.4) aqi = Math.round(51 + (value - 12.1) * 2.1);
        else if (value <= 55.4) aqi = Math.round(101 + (value - 35.5) * 2.46);
        else if (value <= 150.4) aqi = Math.round(151 + (value - 55.5) * 0.52);
        else if (value <= 300) aqi = 201 + Math.floor((value - 150.5)/100 * 99);
        else aqi = 301;
        mainPollutant = 'PM2.5';
        lastUpdated = pm25.lastUpdated;
    } else if (o3) { // Logic for o3 as fallback
        const ppb = o3.value * 1000;
        if (ppb <= 54) aqi = Math.round(ppb * 0.92);
        else aqi = 51 + Math.floor((ppb - 55)/15 * 49);
        mainPollutant = 'O₃';
        lastUpdated = o3.lastUpdated;
    } else if (no2) { // Logic for no2 as fallback
        const ppb = no2.value * 1000; 
        if (ppb <= 53) aqi = Math.round(ppb * 0.94);
        else aqi = 51;
        mainPollutant = 'NO₂';
        lastUpdated = no2.lastUpdated;
    }
    
    return { aqi: Math.min(aqi, 500), mainPollutant, lastUpdated };
};

export const getStationsByLocationQuery = async (locationQuery: string): Promise<StationData[]> => {
  if (!OPENAQ_API_KEY) {
    throw new Error('OpenAQ API key is not configured. Please set VITE_OPENAQ_API_KEY or REACT_APP_OPENAQ_API_KEY in your .env.local');
  }
  const country = COUNTRIES.find(c => c.name.toLowerCase() === locationQuery.toLowerCase());
  const queryParam = country ? `country=${country.code}` : `city=${encodeURIComponent(locationQuery)}`;

  // First fetch locations for the city or country
  const isUsingProxy = OPENAQ_API_URL.startsWith('/api/openaq');
  const headers: Record<string, string> = { 'accept': 'application/json' };
  if (!isUsingProxy && OPENAQ_API_KEY) headers['X-API-Key'] = OPENAQ_API_KEY;

  const locationsUrl = `${OPENAQ_API_URL}/locations?${queryParam}&limit=100`;
  console.debug('[OpenAQ] Fetching locations:', locationsUrl);
  const locResp = await safeFetch(locationsUrl, { headers });
  if (!locResp.ok) {
    const text = await locResp.text().catch(() => '');
    throw new Error(`Failed to fetch locations for ${locationQuery}. (${locResp.status}) ${text}`);
  }
  const locData = await locResp.json();
  if (!locData.results || locData.results.length === 0) {
    throw new Error(`No monitoring locations found for ${locationQuery}. Try a nearby major city.`);
  }

  // For each location, fetch recent measurements (group latest per parameter)
  const locations = locData.results as any[];
  const maxLocations = 50;
  const selected = locations.slice(0, maxLocations);

  // Limit concurrency
  const concurrency = 6;
  const batches: any[] = [];
  for (let i = 0; i < selected.length; i += concurrency) {
    batches.push(selected.slice(i, i + concurrency));
  }

  const stations: StationData[] = [];
  for (const batch of batches) {
    const promises = batch.map(async (loc: any) => {
      const locId = loc.id;
      const measurementsUrl = `${OPENAQ_API_URL}/measurements?location_id=${locId}&limit=50&order_by=datetime&sort=desc`;
      try {
        const mResp = await safeFetch(measurementsUrl, { headers });
        if (!mResp.ok) return null;
        const mData = await mResp.json();
        const raw = mData.results || [];

        // group latest measurement per parameter
        const grouped: Record<string, any> = {};
        for (const item of raw) {
          if (!grouped[item.parameter]) {
            grouped[item.parameter] = item;
          }
        }

        const measurements = Object.values(grouped).map((it: any) => ({
          parameter: it.parameter,
          value: it.value,
          unit: it.unit || it.parameterUnit || '',
          lastUpdated: it.date ? it.date.utc || it.date.local || '' : ''
        }));

        return {
          id: locId,
          name: loc.name || loc.location || `Location ${locId}`,
          measurements,
          coordinates: loc.coordinates || { latitude: loc.latitude, longitude: loc.longitude }
        } as StationData;
      } catch (e) {
        console.debug('Failed to fetch measurements for location', loc.id, e);
        return null;
      }
    });

    const results = await Promise.all(promises);
    for (const r of results) if (r && r.measurements && r.measurements.length > 0) stations.push(r);
  }

  if (stations.length === 0) {
    // If configured to use mock data, return a small deterministic sample so the UI stays usable during dev
    if (USE_MOCK) {
      console.warn('OpenAQ data unavailable — returning mock station data because VITE_USE_MOCK=true');
      return [
        {
          id: 999999,
          name: `${locationQuery} Central (Mock)`,
          coordinates: { latitude: 0, longitude: 0 },
          measurements: [
            { parameter: 'pm25', value: 35.2, unit: 'µg/m³', lastUpdated: new Date().toISOString() },
            { parameter: 'no2', value: 0.02, unit: 'ppm', lastUpdated: new Date().toISOString() },
            { parameter: 'o3', value: 0.03, unit: 'ppm', lastUpdated: new Date().toISOString() },
          ]
        }
      ];
    }

    // Graceful fallback: return locations (without recent measurements) so the UI can still show station list.
    console.warn(`No recent measurements found for ${locationQuery}; returning locations without measurements.`);
    return locations.map(loc => ({
      id: loc.id,
      name: loc.name || loc.location || `Location ${loc.id}`,
      measurements: [],
      coordinates: loc.coordinates || { latitude: loc.latitude || 0, longitude: loc.longitude || 0 }
    } as StationData));
  }

  return stations;
};

export const getCountryAqi = async (countryCode: string): Promise<number | null> => {
  // Mock mode: return deterministic sample AQI so global dashboard has values during dev
  if (USE_MOCK) {
    // deterministic pseudo-random but stable per countryCode
    const seed = countryCode.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
    const base = 50 + (seed % 150); // range 50-199
    return Math.min(500, Math.max(1, Math.round(base)));
  }

  if (!OPENAQ_API_KEY) return null;

  const isUsingProxy2 = OPENAQ_API_URL.startsWith('/api/openaq');
  const headers2: Record<string, string> = { 'accept': 'application/json' };
  if (!isUsingProxy2 && OPENAQ_API_KEY) headers2['X-API-Key'] = OPENAQ_API_KEY;

  // Use measurements endpoint to fetch latest pm25 reading for the country
  const url = `${OPENAQ_API_URL}/measurements?country=${countryCode}&parameter=pm25&limit=1&order_by=datetime&sort=desc`;
  const response = await safeFetch(url, { headers: headers2 });
  if (!response.ok) return null;
  const data = await response.json();
  if (!data.results || data.results.length === 0) return null;

  const m = data.results[0];
  const pm25 = typeof m.value === 'number' ? m.value : parseFloat(m.value) || 0;
  const { aqi } = calculateAqi([{ parameter: 'pm25', value: pm25, unit: m.unit || 'µg/m³', lastUpdated: m.date ? m.date.utc || m.date.local || '' : '' }]);
  return aqi;
};

export const getHistoricalData = async (locationId: number): Promise<HistoricalDataPoint[]> => {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    const dateFrom = date.toISOString().split('T')[0];

    if (!OPENAQ_API_KEY) return [];
    const url = `${OPENAQ_API_URL}/averages?location=${locationId}&spatial=location&temporal=day&date_from=${dateFrom}&limit=8`;
    const isUsingProxy3 = OPENAQ_API_URL.startsWith('/api/openaq');
    const headers3: Record<string, string> = { 'accept': 'application/json' };
    if (!isUsingProxy3 && OPENAQ_API_KEY) headers3['X-API-Key'] = OPENAQ_API_KEY;
    const response = await safeFetch(url, { headers: headers3 });
    if (!response.ok) return [];
    const data = await response.json();
    if (!data.results || data.results.length === 0) return [];
    
    return data.results.map((day: any) => {
        const measurements = day.measurements;
        const pm25 = measurements.find((m: any) => m.parameter === 'pm25')?.average ?? 0;
        const no2 = measurements.find((m: any) => m.parameter === 'no2')?.average ?? 0;
        const o3 = measurements.find((m: any) => m.parameter === 'o3')?.average ?? 0;
        const { aqi } = calculateAqi([{ parameter: 'pm25', value: pm25, unit: 'µg/m³', lastUpdated: '' }]);

        const dayDate = new Date(day.day);
        const dayOfMonth = dayDate.getDate();
        const month = dayDate.toLocaleString('default', { month: 'short' });
        
        return {
            date: `${month} ${dayOfMonth}`,
            aqi: aqi,
            pm25: pm25,
            no2: (no2 * 1000), // convert to ppb for chart
            o3: (o3 * 1000), // convert to ppb for chart
        };
    }).reverse();
};

export const getCityByCoords = async (location: Location): Promise<string> => {
    const url = `${OPENAQ_API_URL}/latest?coordinates=${location.latitude},${location.longitude}&radius=50000&order_by=distance&limit=1`;
  const isUsingProxy4 = OPENAQ_API_URL.startsWith('/api/openaq');
  const headers4: Record<string, string> = { 'accept': 'application/json' };
  if (!isUsingProxy4 && OPENAQ_API_KEY) headers4['X-API-Key'] = OPENAQ_API_KEY;
  const response = await safeFetch(url, { headers: headers4 });
    
    if (!response.ok) throw new Error("Could not find city for your location.");
    const data = await response.json();
    if (!data.results || !data.results[0] || !data.results[0].city) {
        throw new Error("Could not determine city from your location. Please search manually.");
    }
    return data.results[0].city;
};

export const getMeasurementsForLocation = async (locationId: number) : Promise<AQIMeasurement[]> => {
  const isUsingProxy4 = OPENAQ_API_URL.startsWith('/api/openaq');
  const headers4: Record<string, string> = { 'accept': 'application/json' };
  if (!isUsingProxy4 && OPENAQ_API_KEY) headers4['X-API-Key'] = OPENAQ_API_KEY;

  const url = `${OPENAQ_API_URL}/measurements?location_id=${locationId}&limit=100&order_by=datetime&sort=desc`;
  try {
    const response = await safeFetch(url, { headers: headers4 });
    if (!response.ok) return [];
    const data = await response.json();
    const raw = data.results || [];
    const grouped: Record<string, any> = {};
    for (const item of raw) {
      if (!grouped[item.parameter]) grouped[item.parameter] = item;
    }

    return Object.values(grouped).map((it: any) => ({
      parameter: it.parameter,
      value: it.value,
      unit: it.unit || it.parameterUnit || '',
      lastUpdated: it.date ? it.date.utc || it.date.local || '' : ''
    }));
  } catch (e) {
    console.debug('getMeasurementsForLocation failed', e);
    return [];
  }
};

export const getWeatherData = async (location: Location): Promise<WeatherData> => {
  // This is a mock function that provides realistic data for the UI.
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({
        temperature: 29,
        humidity: 62,
        windSpeed: 8,
        uvIndex: 11,
        description: 'Partly cloudy',
        icon: '☁️',
      });
    }, 300);
  });
};

export const generateAIForecast = async (aqiData: AQIData, weatherData: WeatherData): Promise<GeminiForecast> => {
  const apiKey = GEMINI_API_KEY;
  if (!apiKey) {
    return {
      summary: "AI analysis is currently unavailable.",
      healthAdvisory: "Based on the AQI, sensitive groups should reduce prolonged or heavy exertion outdoors.",
      forecast: "Weather conditions suggest pollutants may linger. Monitor local AQI for real-time changes.",
      error: 'Gemini API key is not configured. Set VITE_GEMINI_API_KEY or GEMINI_API_KEY in your environment.'
    }
  }

  const prompt = `
    As an expert environmental health advisor for 'Breathe', provide a concise, easy-to-understand forecast for ${aqiData.location} based on this data. The tone should be helpful and reassuring.

    Data:
    - AQI: ${aqiData.aqi}
    - Main Pollutant: ${aqiData.mainPollutant}
    - Pollutant Details: ${aqiData.measurements.map(m => `${m.parameter}: ${m.value.toFixed(2)} ${m.unit}`).join(', ')}
    - Weather: ${weatherData.temperature}°C, ${weatherData.humidity}% humidity, Wind ${weatherData.windSpeed} km/h

    Provide your response in the specified JSON format.
  `;

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const response = await aiClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: '1-2 sentence summary of current air quality.' },
            healthAdvisory: { type: Type.STRING, description: 'Actionable health advice for general and sensitive groups.' },
            forecast: { type: Type.STRING, description: 'Brief 24-hour forecast considering weather.' },
          },
          required: ["summary", "healthAdvisory", "forecast"],
        },
      },
    });
    try {
      return JSON.parse(response.text) as GeminiForecast;
    } catch (parseErr) {
      console.error('Failed to parse Gemini response as JSON:', parseErr, 'raw:', response.text);
      return {
        summary: "AI analysis produced an unexpected response.",
        healthAdvisory: "Please rely on the AQI value and local health guidance.",
        forecast: "No forecast available.",
        error: 'AI returned an unexpected response format.'
      } as GeminiForecast;
    }
  } catch (error) {
    console.error("Error generating AI forecast:", error);
    // Return a friendly GeminiForecast with an error field so UI can show an actionable message
    const message = (error && (error as any).message) ? (error as any).message : 'Unknown error while contacting Gemini API.';
    return {
      summary: "AI analysis is currently unavailable.",
      healthAdvisory: "Based on the AQI, sensitive groups should reduce prolonged or heavy exertion outdoors.",
      forecast: "Weather conditions suggest pollutants may linger. Monitor local AQI for real-time changes.",
      error: `Failed to generate AI forecast: ${message}`
    } as GeminiForecast;
  }
};

// Use Gemini to estimate a real-time AQI when direct measurements are missing or stale.
// Returns an object with aqi (number | null), mainPollutant and optional error.
export const estimateRealTimeAqi = async (station: { id?: number; name?: string; measurements?: any[] } | null, weatherData: WeatherData | null, locationName: string): Promise<{ aqi: number | null; mainPollutant?: string; error?: string }> => {
  const apiKey = GEMINI_API_KEY;
  if (!apiKey) {
    return { aqi: null, error: 'Gemini API key is not configured.' };
  }

  // Build a compact context for the model
  const measurementsText = (station && station.measurements && station.measurements.length > 0)
    ? station.measurements.map((m: any) => `${m.parameter}: ${m.value} ${m.unit || ''}`).join('; ')
    : 'No recent measurements available.';

  const prompt = `You are an environmental scientist. Given the following context, estimate the current AQI (US scale, integer 0-500) for the location and name the most likely main pollutant. Provide ONLY a JSON object with properties: aqi (integer), mainPollutant (string). Context: Location: ${locationName}; Station: ${station?.name || 'unknown'}; Measurements: ${measurementsText}; Weather: ${weatherData ? `${weatherData.temperature}C, ${weatherData.humidity}% humidity, wind ${weatherData.windSpeed} km/h` : 'unknown'}; Provide a best-effort estimate and prefer PM2.5 when in doubt.`;

  try {
    const aiClient = new GoogleGenAI({ apiKey });
    const response = await aiClient.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            aqi: { type: Type.NUMBER, description: 'Estimated AQI on US scale (0-500)' },
            mainPollutant: { type: Type.STRING, description: 'Most likely primary pollutant' }
          },
          required: ['aqi', 'mainPollutant']
        }
      }
    });

    try {
      const parsed = JSON.parse(response.text);
      const aqiNum = typeof parsed.aqi === 'number' ? Math.max(0, Math.min(500, Math.round(parsed.aqi))) : null;
      return { aqi: aqiNum, mainPollutant: parsed.mainPollutant };
    } catch (parseErr) {
      console.error('Failed to parse AI AQI estimate:', parseErr, 'raw:', response.text);
      return { aqi: null, error: 'AI returned unexpected format for AQI estimate.' };
    }
  } catch (err: any) {
    console.error('AI AQI estimation failed:', err);
    const msg = err && err.message ? err.message : 'Unknown error from AI service.';
    return { aqi: null, error: `Failed to estimate AQI via AI: ${msg}` };
  }
};