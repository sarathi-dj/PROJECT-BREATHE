import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { getCityByCoords } from '../services/apiService';
import { ICONS } from '../constants';
import { Location } from '../types';


const Header: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/location/${searchQuery.trim()}`);
      setSearchQuery('');
    }
  };
  
  const handleLocateMe = () => {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
          async (position) => {
              try {
                  const newLocation: Location = {
                      latitude: position.coords.latitude,
                      longitude: position.coords.longitude,
                  };
                  const city = await getCityByCoords(newLocation);
                  navigate(`/location/${city}`);
              } catch (err: any) {
                  alert(err.message || "Could not find a city near you.");
              } finally {
                  setIsLocating(false);
              }
          },
          (err) => {
              alert("Geolocation is required. Please enable it in your browser settings.");
              setIsLocating(false);
          },
      );
  };

  return (
    <header className="bg-brand-surface/80 backdrop-blur-sm shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-8">
            <NavLink to="/" className="text-2xl font-bold text-brand-primary tracking-wider flex-shrink-0">
              Breathe
            </NavLink>
            <nav className="hidden md:flex items-center space-x-6">
              <NavLink to="/" className={({ isActive }) => `text-sm font-semibold transition-colors ${isActive ? 'text-brand-primary' : 'text-brand-secondary hover:text-brand-text'}`}>
                  Home
              </NavLink>
              <NavLink to="/explore" className={({ isActive }) => `text-sm font-semibold transition-colors ${isActive ? 'text-brand-primary' : 'text-brand-secondary hover:text-brand-text'}`}>
                  Explore with AI
              </NavLink>
              <NavLink to="/about" className={({ isActive }) => `text-sm font-semibold transition-colors ${isActive ? 'text-brand-primary' : 'text-brand-secondary hover:text-brand-text'}`}>
                  About
              </NavLink>
            </nav>
          </div>

          <div className="flex-1 flex justify-center px-2 lg:ml-6 lg:mr-6">
            <form onSubmit={handleSearch} className="max-w-md w-full">
              <label htmlFor="search" className="sr-only">Search any Location, City, State or Country</label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 pl-3 flex items-center">
                   <svg className="h-5 w-5 text-brand-secondary" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
                  </svg>
                </div>
                <input
                  id="search"
                  name="search"
                  className="block w-full bg-brand-bg border border-brand-border rounded-full py-2 pl-10 pr-3 text-sm placeholder-brand-secondary text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Search any Location..."
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </form>
          </div>

          <div className="flex items-center space-x-4">
             <button
                onClick={handleLocateMe}
                disabled={isLocating}
                className="hidden sm:flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-brand-primary/20 text-brand-primary hover:bg-brand-primary/30 rounded-md transition-colors disabled:opacity-50 disabled:cursor-wait"
            >
                {ICONS.LOCATE}
                {isLocating ? 'Locating...' : 'My Location'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;