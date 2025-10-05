import React, { useState } from 'react';
import { AQIData, WeatherData, GeminiForecast } from '../types';
import { getAqiInfo, ICONS } from '../constants';

const AqiScale = () => {
    const levels = ['Good', 'Moderate', 'Unhealthy for Sensitive', 'Unhealthy', 'Very Unhealthy', 'Hazardous'];
    const colors = ['bg-aqi-good', 'bg-aqi-moderate', 'bg-aqi-unhealthy-sensitive', 'bg-aqi-unhealthy', 'bg-aqi-very-unhealthy', 'bg-aqi-hazardous'];
    const stops = [50, 100, 150, 200, 300];

    return (
        <div className="w-full mt-4">
            <div className="flex w-full h-2 rounded-full overflow-hidden">
                {colors.map((color, index) => (
                    <div key={color} className={`h-full ${color}`} style={{ width: `${index === 0 ? 16.66 : 16.66}%` }}></div>
                ))}
            </div>
            <div className="flex justify-between text-xs text-brand-secondary mt-1 relative">
                <span>0</span>
                {stops.map(stop => <span key={stop} className="absolute" style={{ left: `calc(${(stop/300)*83.33}% - 10px)` }}>{stop}</span>)}
                <span>301+</span>
            </div>
        </div>
    );
};

interface DashboardCardProps {
    aqiData: AQIData;
    weatherData: WeatherData;
    geminiForecast: GeminiForecast | null;
    isForecastLoading: boolean;
}

const DashboardCard: React.FC<DashboardCardProps> = ({ aqiData, weatherData, geminiForecast, isForecastLoading }) => {
    const [activeTab, setActiveTab] = useState('aqi');
    const aqiInfo = getAqiInfo(aqiData.aqi);

    const lastUpdatedDate = new Date(aqiData.lastUpdated);
    const minutesAgo = Math.round((new Date().getTime() - lastUpdatedDate.getTime()) / 60000);

    const mainPollutants = aqiData.measurements.filter(m => ['pm10', 'pm25'].includes(m.parameter));

    return (
        <div className="bg-brand-surface/90 backdrop-blur-lg rounded-2xl shadow-2xl p-4 sm:p-6 text-brand-text overflow-hidden">
            
            <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-4">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold capitalize">{aqiData.location}</h1>
                    <p className="text-sm text-brand-secondary">
                        <span className="font-semibold">Station:</span> {aqiData.stationName}
                    </p>
                    <p className="text-xs sm:text-sm text-brand-secondary">Last Updated: {minutesAgo} minutes ago (Local Time)</p>
                </div>
                 <div className="flex items-center">
                    <button onClick={() => setActiveTab('aqi')} className={`px-4 py-2 rounded-l-lg text-sm font-semibold flex items-center transition-colors ${activeTab === 'aqi' ? 'bg-brand-primary text-slate-900' : 'bg-brand-bg hover:bg-brand-border'}`}>
                        {ICONS.AQI_TAB} AQI
                    </button>
                    <button onClick={() => setActiveTab('weather')} className={`px-4 py-2 rounded-r-lg text-sm font-semibold flex items-center transition-colors ${activeTab === 'weather' ? 'bg-brand-primary text-slate-900' : 'bg-brand-bg hover:bg-brand-border'}`}>
                         {ICONS.WEATHER_TAB} Weather
                    </button>
                    {/* AI status badge */}
                    <div className="ml-3">
                        {isForecastLoading ? (
                            <span className="inline-flex items-center px-3 py-1 rounded-full bg-yellow-100 text-yellow-800 text-xs font-medium">Analyzing AI...</span>
                        ) : geminiForecast ? (
                            geminiForecast.error ? (
                                <span title={geminiForecast.error} className="inline-flex items-center px-3 py-1 rounded-full bg-red-100 text-red-800 text-xs font-medium">AI Error</span>
                            ) : (
                                <span className="inline-flex items-center px-3 py-1 rounded-full bg-green-100 text-green-800 text-xs font-medium">AI Ready</span>
                            )
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="flex flex-col lg:flex-row mt-4 gap-6">
                {/* Left side */}
                <div className="flex-1">
                    <div className="flex items-center gap-4">
                        <div>
                            <p className="text-sm text-brand-secondary flex items-center"><span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span> Live AQI</p>
                            <p className="text-7xl font-bold">{aqiData.aqi}</p>
                            <p className="text-xs text-brand-secondary">(AQI-US)</p>
                        </div>
                        <div className="text-center">
                            <p className="text-sm text-brand-secondary">Air Quality is</p>
                            <p className={`font-bold text-xl px-4 py-1 rounded-full ${aqiInfo.color} text-slate-900`}>{aqiInfo.label}</p>
                        </div>
                    </div>

                    <div className="flex gap-4 mt-4">
                        {mainPollutants.map(p => (
                            <div key={p.parameter}>
                                <span className="font-bold uppercase text-sm">{p.parameter}: </span>
                                <span className="text-lg font-semibold">{p.value.toFixed(1)}</span>
                                <span className="text-xs text-brand-secondary ml-1">µg/m³</span>
                            </div>
                        ))}
                    </div>

                    <AqiScale />
                </div>

                {/* Right side */}
                <div className="flex-1 lg:max-w-md items-center gap-6">
                     <div className="bg-brand-bg/50 p-4 rounded-xl">
                        <div className="flex items-center gap-3">
                            <span className="text-4xl">{weatherData.icon}</span>
                            <div>
                                <p className="text-3xl font-bold">{weatherData.temperature}°C</p>
                                <p className="text-brand-secondary">{weatherData.description}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4 text-sm">
                            <div className="flex items-center gap-2"><span className="text-brand-primary">{ICONS.HUMIDITY}</span> Humidity <span className="font-bold">{weatherData.humidity}%</span></div>
                            <div className="flex items-center gap-2"><span className="text-brand-primary">{ICONS.WIND}</span> Wind <span className="font-bold">{weatherData.windSpeed} km/h</span></div>
                            <div className="flex items-center gap-2"><span className="text-brand-primary">{ICONS.UV}</span> UV Index <span className="font-bold">{weatherData.uvIndex}</span></div>
                        </div>
                    </div>
                </div>
            </div>

            {(isForecastLoading || geminiForecast) && (
                <div className="mt-6 border-t border-brand-border pt-4">
                    <h3 className="text-lg font-semibold flex items-center gap-2 mb-3">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-brand-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
                        AI-Powered Analysis
                    </h3>
                    {isForecastLoading ? (
                        <div className="flex items-center gap-3 bg-brand-bg p-4 rounded-lg">
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brand-primary"></div>
                            <p className="text-brand-secondary">Gemini is analyzing the data...</p>
                        </div>
                    ) : geminiForecast && (
                        <div className="space-y-4">
                            <div className="bg-brand-bg p-4 rounded-lg">
                                <h4 className="font-semibold text-brand-primary mb-1">Summary</h4>
                                <p className="text-sm text-brand-secondary/90">{geminiForecast.summary}</p>
                            </div>
                             <div className="bg-brand-bg p-4 rounded-lg">
                                <h4 className="font-semibold text-aqi-moderate mb-1">Health Advisory</h4>
                                <p className="text-sm text-brand-secondary/90">{geminiForecast.healthAdvisory}</p>
                            </div>
                             <div className="bg-brand-bg p-4 rounded-lg">
                                <h4 className="font-semibold text-brand-primary mb-1">24-Hour Forecast</h4>
                                <p className="text-sm text-brand-secondary/90">{geminiForecast.forecast}</p>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default DashboardCard;