import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { COUNTRIES, getAqiInfo } from '../../constants';
import { getCountryAqi } from '../../services/apiService';

const CountryCard: React.FC<{ country: { name: string; code: string }, index: number }> = ({ country, index }) => {
    const [aqi, setAqi] = useState<number | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        const fetchAqi = async () => {
            try {
                const countryAqi = await getCountryAqi(country.code);
                setAqi(countryAqi);
            } catch (error) {
                console.error(`Failed to fetch AQI for ${country.name}`, error);
            } finally {
                setLoading(false);
            }
        };
        
        // Stagger API calls to avoid rate limiting
        const timeoutId = setTimeout(() => {
            fetchAqi();
        }, index * 400); // 400ms delay per card

        return () => clearTimeout(timeoutId); // Cleanup timeout on unmount
    }, [country, index]);

    const aqiInfo = aqi ? getAqiInfo(aqi) : null;

    return (
        <Link 
            to={`/location/${country.name}`} 
            className="bg-brand-surface rounded-lg shadow-lg p-4 flex flex-col items-center justify-center text-center hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
        >
            <img 
                src={`https://flagcdn.com/w80/${country.code.toLowerCase()}.png`} 
                alt={`${country.name} flag`}
                className="w-20 h-auto mb-3 object-contain"
                style={{minHeight: '54px'}}
            />
            <h3 className="font-bold text-lg text-brand-text mb-2 h-14 flex items-center">{country.name}</h3>
            {loading ? (
                 <div className="h-10 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brand-primary"></div>
                </div>
            ) : aqiInfo ? (
                <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 text-sm font-bold rounded-full ${aqiInfo.color} text-slate-900`}>
                        {aqi}
                    </span>
                    <span className={`text-sm font-semibold ${aqiInfo.textColor}`}>
                        {aqiInfo.label}
                    </span>
                </div>
            ) : (
                <p className="text-sm text-brand-secondary">No Data</p>
            )}
        </Link>
    );
};


const HomePage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');

  const displayedCountries = useMemo(() => {
    const filtered = COUNTRIES.filter(country =>
      country.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    // If there's no search term, show a default curated list. Otherwise, show all filtered results.
    if (!searchTerm) {
        const defaultCodes = ['US', 'IN', 'CN', 'BR', 'NG', 'DE', 'GB', 'AU', 'CA', 'JP', 'ZA', 'MX', 'FR', 'IT', 'ES', 'KR', 'RU', 'ID', 'PK', 'AR', 'EG', 'SE', 'NZ', 'KE'];
        return defaultCodes.map(code => COUNTRIES.find(c => c.code === code)).filter(Boolean) as { name: string, code: string }[];
    }

    return filtered;
  }, [searchTerm]);

  return (
    <div>
      <div className="text-center mb-8">
        <h1 className="text-4xl font-extrabold text-brand-text tracking-tight sm:text-5xl">
          Global Air Quality Index
        </h1>
        <p className="mt-4 text-xl text-brand-secondary">
          Select a country or use the filter to explore air quality data worldwide.
        </p>
      </div>

      <div className="mb-8 max-w-xl mx-auto">
          <input
            type="text"
            placeholder="Filter countries..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="block w-full bg-brand-surface border border-brand-border rounded-full py-3 px-6 text-md placeholder-brand-secondary text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        {displayedCountries.map((country, index) => (
          <CountryCard key={country.code} country={country} index={index} />
        ))}
      </div>
    </div>
  );
};

export default HomePage;