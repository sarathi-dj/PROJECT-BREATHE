import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="bg-brand-surface mt-auto py-6">
      <div className="container mx-auto px-4 text-center text-brand-secondary text-sm">
        <p className="font-bold mb-2 text-brand-text">Breathe Air Quality Forecaster</p>
        <p className="mb-2">
          &copy; {new Date().getFullYear()}. All rights reserved. 
        </p>
        <div className="border-t border-brand-border w-1/4 mx-auto my-4"></div>
        <p className="font-semibold text-brand-text">Data Sources:</p>
        <div className="flex justify-center space-x-4 mt-1">
          <a href="https://earthdata.nasa.gov/" target="_blank" rel="noopener noreferrer" className="hover:text-brand-primary transition-colors">NASA Earthdata</a>
          <a href="https://openaq.org/" target="_blank" rel="noopener noreferrer" className="hover:text-brand-primary transition-colors">OpenAQ</a>
          <a href="https://ai.google.dev/" target="_blank" rel="noopener noreferrer" className="hover:text-brand-primary transition-colors">Google Gemini</a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;