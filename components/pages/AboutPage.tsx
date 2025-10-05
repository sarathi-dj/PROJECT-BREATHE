
import React from 'react';

const AboutPage: React.FC = () => {
  return (
    <div>
      <h1 className="text-4xl font-bold mb-4">About Breathe</h1>
      
      <div className="space-y-6 text-brand-light leading-relaxed">
        <section className="bg-brand-secondary p-6 rounded-2xl shadow-lg">
          <h2 className="text-2xl font-semibold text-brand-text mb-3">Our Mission</h2>
          <p>
            Breathe is a forward-thinking web application designed to address the global challenge of air pollution, a hazard affecting 99% of the world's population according to the World Health Organization. Our mission is to empower individuals, communities, and policymakers with accessible, reliable, and easy-to-understand air quality forecasts. By integrating cutting-edge data from NASA's TEMPO mission, ground-based sensors, and meteorological services, we provide timely alerts and actionable insights to help people limit their exposure to unhealthy air and make informed decisions for better public health.
          </p>
        </section>

        <section className="bg-brand-secondary p-6 rounded-2xl shadow-lg">
          <h2 className="text-2xl font-semibold text-brand-text mb-3">How It Works</h2>
          <p>
            Our platform harmonizes complex datasets to deliver a clear picture of local air quality. Here’s a breakdown of our core components:
          </p>
          <ul className="list-disc list-inside mt-4 space-y-2">
            <li>
              <span className="font-semibold text-brand-text">NASA TEMPO Data:</span> We utilize near real-time data from the Tropospheric Emissions: Monitoring of Pollution (TEMPO) instrument, which provides unprecedented hourly observations of air pollutants like nitrogen dioxide (NO₂) and formaldehyde across North America.
            </li>
            <li>
              <span className="font-semibold text-brand-text">Ground-Based Measurements:</span> To ensure accuracy and local relevance, we integrate data from public networks like OpenAQ, which aggregate measurements from thousands of ground stations worldwide.
            </li>
            <li>
              <span className="font-semibold text-brand-text">Weather Integration:</span> Weather plays a critical role in air quality. Our system analyzes weather data—such as wind speed, temperature, and humidity—to understand how pollutants will disperse or concentrate.
            </li>
             <li>
              <span className="font-semibold text-brand-text">AI-Powered Forecasting:</span> We leverage Google's Gemini AI to synthesize these disparate data streams into a coherent, human-readable forecast. The AI provides not just predictions but also context and personalized health advisories.
            </li>
          </ul>
        </section>

        <section className="bg-brand-secondary p-6 rounded-2xl shadow-lg">
          <h2 className="text-2xl font-semibold text-brand-text mb-3">For Our Stakeholders</h2>
          <p>
            Breathe is built for a diverse audience, from health-sensitive individuals and school administrators to city planners and emergency response teams. We aim to provide a valuable tool for anyone making decisions based on air quality, helping to safeguard public health, optimize outdoor activities, and support clean air initiatives.
          </p>
        </section>

         <section className="bg-brand-secondary p-6 rounded-2xl shadow-lg">
          <h2 className="text-2xl font-semibold text-brand-text mb-3">Data & Resources</h2>
          <p>
            This project is made possible by open data from leading scientific organizations. We encourage you to explore these resources directly:
          </p>
           <ul className="list-disc list-inside mt-4 space-y-2">
            <li>NASA Earthdata</li>
            <li>NASA TEMPO Mission</li>
            <li>OpenAQ Platform</li>
            <li>Pandonia Global Network</li>
          </ul>
        </section>
      </div>
    </div>
  );
};

export default AboutPage;