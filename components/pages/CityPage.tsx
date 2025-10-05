import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { WeatherData, StationData, Location, HistoricalDataPoint, GeminiForecast } from '../../types';
import { getStationsByLocationQuery, getWeatherData, getCityByCoords, calculateAqi, getHistoricalData, generateAIForecast, getMeasurementsForLocation, estimateRealTimeAqi } from '../../services/apiService';
import LoadingSpinner from '../LoadingSpinner';
import DashboardCard from '../DashboardCard';
import { getAqiInfo } from '../../constants';
import HistoricalChart from '../HistoricalChart';

const MapComponent: React.FC<{ stations: StationData[], activeStationId: number | null, onStationClick: (station: StationData) => void }> = ({ stations, activeStationId, onStationClick }) => {
    const [bounds, setBounds] = useState({ minLat: 90, maxLat: -90, minLon: 180, maxLon: -180 });

    useEffect(() => {
        if (stations.length > 0) {
            let minLat = stations[0].coordinates.latitude;
            let maxLat = stations[0].coordinates.latitude;
            let minLon = stations[0].coordinates.longitude;
            let maxLon = stations[0].coordinates.longitude;

            stations.forEach(s => {
                minLat = Math.min(minLat, s.coordinates.latitude);
                maxLat = Math.max(maxLat, s.coordinates.latitude);
                minLon = Math.min(minLon, s.coordinates.longitude);
                maxLon = Math.max(maxLon, s.coordinates.longitude);
            });
            const latPadding = (maxLat - minLat) * 0.2 || 0.1;
            const lonPadding = (maxLon - minLon) * 0.2 || 0.1;
            
            setBounds({
                minLat: minLat - latPadding,
                maxLat: maxLat + latPadding,
                minLon: minLon - lonPadding,
                maxLon: maxLon + lonPadding,
            });
        }
    }, [stations]);

    const getPosition = (lat: number, lon: number) => {
        const percentX = Math.max(0, Math.min(100, ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 100));
        const percentY = Math.max(0, Math.min(100, 100 - (((lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 100)));
        return { left: `${percentX}%`, top: `${percentY}%` };
    };

    return (
        <div className="relative h-96 w-full bg-brand-surface bg-map-texture overflow-hidden rounded-lg shadow-lg">
             {stations.map(station => {
                const { aqi } = calculateAqi(station.measurements);
                if (isNaN(aqi)) return null;
                const aqiInfo = getAqiInfo(aqi);
                const pos = getPosition(station.coordinates.latitude, station.coordinates.longitude);
                const isActive = station.id === activeStationId;

                return (
                    <button
                        key={station.id}
                        className={`absolute transform -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full text-white font-bold text-sm shadow-lg transition-all duration-200 z-10 ${isActive ? 'scale-125 ring-4 ring-brand-primary' : 'hover:scale-110'}`}
                        style={{ ...pos, width: '40px', height: '40px', backgroundColor: aqiInfo.color.replace('bg-','').replace('-500','').replace('-800','') }}
                        onClick={() => onStationClick(station)}
                    >
                        {aqi}
                    </button>
                )
            })}
        </div>
    );
};


const CityPage: React.FC = () => {
    const { locationQuery } = useParams<{ locationQuery: string }>();
    const [stations, setStations] = useState<StationData[]>([]);
    const [selectedStation, setSelectedStation] = useState<StationData | null>(null);
    const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
    const [historicalData, setHistoricalData] = useState<HistoricalDataPoint[]>([]);
    const [geminiForecast, setGeminiForecast] = useState<GeminiForecast | null>(null);
    const [isForecastLoading, setIsForecastLoading] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const handleStationSelect = useCallback(async (station: StationData) => {
        setSelectedStation(station);
        setIsForecastLoading(true);
        setGeminiForecast(null);
        try {
            const [weather, history] = await Promise.all([
                getWeatherData(station.coordinates),
                getHistoricalData(station.id)
            ]);
            setWeatherData(weather);
            setHistoricalData(history);
            
            if (weather) {
                // If station has measurements, compute AQI. Otherwise, ask AI to estimate current AQI using weather + whatever measurements exist.
                const calc = calculateAqi(station.measurements || []);
                let aqiValue = calc.aqi;
                let usedMain = calc.mainPollutant;

                if (isNaN(aqiValue) || aqiValue === 0) {
                    // Ask AI to estimate a best-effort AQI
                    const estimate = await estimateRealTimeAqi(station, weather, locationQuery || station.name || 'Unknown');
                    if (estimate && estimate.aqi !== null) {
                        aqiValue = estimate.aqi;
                        usedMain = estimate.mainPollutant || usedMain;
                        // synthesize a small measurements list to show in the UI
                        const synthesizedMeasurements = station.measurements && station.measurements.length > 0 ? station.measurements : [{ parameter: usedMain?.toLowerCase() || 'pm25', value: aqiValue, unit: 'AQI-est', lastUpdated: new Date().toISOString() }];
                        station = { ...station, measurements: synthesizedMeasurements };
                        setSelectedStation(station);
                        setStations(prev => prev.map(s => s.id === station.id ? station : s));
                    }
                }

                const currentAqiData = {
                    ...{ aqi: aqiValue, mainPollutant: usedMain, lastUpdated: new Date().toISOString() },
                    location: locationQuery || station.name,
                    stationName: station.name,
                    measurements: station.measurements,
                } as any;

                try {
                    const forecast = await generateAIForecast(currentAqiData, weather);
                    setGeminiForecast(forecast);
                } catch (forecastError) {
                    console.error("Failed to generate AI forecast", forecastError);
                    setGeminiForecast({
                        summary: "AI analysis could not be loaded at this time.",
                        healthAdvisory: "Please rely on the current AQI value for health guidance.",
                        forecast: "The AI-powered forecast is temporarily unavailable."
                    });
                }
            }
        } catch (err) {
            console.error("Failed to fetch ancillary data", err);
            setWeatherData(null);
            setHistoricalData([]);
        } finally {
            setIsForecastLoading(false);
        }
    }, [locationQuery]);

    const handleLoadMeasurements = useCallback(async (station: StationData) => {
        try {
            const measurements = await getMeasurementsForLocation(station.id);
            if (measurements && measurements.length > 0) {
                const updated: StationData = { ...station, measurements };
                setSelectedStation(updated);
                setStations(prev => prev.map(s => s.id === station.id ? updated : s));
                // auto-run the ancillary data fetch for the newly-loaded station
                await handleStationSelect(updated);
            } else {
                // no measurements; leave as-is
                console.warn('No measurements available for', station.id);
            }
        } catch (e) {
            console.error('Failed to load measurements for station', station.id, e);
        }
    }, [handleStationSelect]);

    useEffect(() => {
        const fetchCityData = async () => {
            if (!locationQuery) return;
            setLoading(true);
            setError(null);
            setStations([]);
            setSelectedStation(null);
            try {
                const stationData = await getStationsByLocationQuery(locationQuery);
                setStations(stationData);
                if (stationData.length > 0) {
                    await handleStationSelect(stationData[0]);
                } else {
                    setError(`No stations found for ${locationQuery}.`);
                }
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchCityData();
    }, [locationQuery, handleStationSelect]);
    
    const aqiData = selectedStation ? {
        ...calculateAqi(selectedStation.measurements),
        location: locationQuery || 'Unknown',
        stationName: selectedStation.name,
        measurements: selectedStation.measurements,
    } : null;

    if (loading) {
        return <div className="flex items-center justify-center h-full"><LoadingSpinner message={`Loading data for ${locationQuery}...`} /></div>
    }

    if (error) {
         const isNoStationError = error.includes("No monitoring stations found");

         return (
             <div className="text-center p-8 bg-brand-surface rounded-lg shadow-xl max-w-2xl mx-auto">
                <h2 className="text-2xl font-bold mb-2 text-red-400 capitalize">
                    {isNoStationError ? `No Data for ${locationQuery}` : "An Error Occurred"}
                </h2>
                <p className="text-brand-secondary mb-6">{error}</p>
                
                {isNoStationError && (
                    <div className="border-t border-brand-border pt-4">
                        <p className="text-brand-text font-semibold mb-3">
                            You can check these external resources for more information:
                        </p>
                        <div className="flex justify-center flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
                            <a 
                                href={`https://www.aqi.in/search/${locationQuery}`} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="bg-brand-primary/20 text-brand-primary font-semibold px-4 py-2 rounded-md hover:bg-brand-primary/30 transition-colors"
                            >
                                Check AQI.in
                            </a>
                            <a 
                                href="https://www.airnow.gov/" 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="bg-brand-secondary/20 text-brand-secondary font-semibold px-4 py-2 rounded-md hover:bg-brand-secondary/30 transition-colors"
                            >
                                Check AirNow.gov
                            </a>
                        </div>
                    </div>
                )}
             </div>
         );
    }

    return (
        <div className="space-y-8">
            <MapComponent stations={stations} activeStationId={selectedStation?.id || null} onStationClick={handleStationSelect} />

            {aqiData && weatherData && (
                <DashboardCard 
                    aqiData={aqiData} 
                    weatherData={weatherData}
                    geminiForecast={geminiForecast}
                    isForecastLoading={isForecastLoading}
                />
            )}

            {historicalData.length > 0 && (
                 <div className="bg-brand-surface p-4 sm:p-6 rounded-2xl shadow-lg">
                    <h3 className="text-xl font-semibold text-brand-text mb-4">Historical Air Quality Trends (Last 7 Days)</h3>
                    <div className="h-96">
                        <HistoricalChart data={historicalData} />
                    </div>
                </div>
            )}

            {stations.length > 0 && selectedStation && selectedStation.measurements.length === 0 && (
                <div className="bg-brand-surface p-4 sm:p-6 rounded-2xl shadow-lg">
                    <h3 className="text-xl font-semibold text-brand-text mb-4">Stations for {locationQuery}</h3>
                    <ul className="space-y-2">
                        {stations.map(s => (
                            <li key={s.id} className="flex items-center justify-between bg-brand-bg/10 p-3 rounded">
                                <div className="text-brand-text">{s.name}</div>
                                <div>
                                    <button onClick={() => handleLoadMeasurements(s)} className="bg-brand-primary text-slate-900 px-3 py-1 rounded">Load measurements</button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default CityPage;