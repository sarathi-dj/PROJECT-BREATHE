export interface Location {
  latitude: number;
  longitude: number;
}

export interface AQIMeasurement {
  parameter: string;
  value: number;
  unit: string;
  lastUpdated: string;
}

export interface AQIData {
  location: string;
  stationName?: string;
  country?: string;
  aqi: number;
  measurements: AQIMeasurement[];
  mainPollutant: string;
  lastUpdated: string;
}

export interface StationData {
  id: number;
  name: string;
  measurements: AQIMeasurement[];
  coordinates: {
    latitude: number;
    longitude: number;
  }
}

export interface WeatherData {
  temperature: number;
  humidity: number;
  windSpeed: number;
  uvIndex: number;
  description: string;
  icon: string;
}

export interface GeminiForecast {
  summary: string;
  healthAdvisory: string;
  forecast: string;
  // Optional human-readable error message when the AI call failed or returned unexpected data
  error?: string;
}

export interface HistoricalDataPoint {
  date: string;
  aqi: number;
  pm25: number;
  no2: number;
  o3: number;
}