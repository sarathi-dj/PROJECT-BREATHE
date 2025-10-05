
import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { HistoricalDataPoint } from '../types';

interface HistoricalChartProps {
  data: HistoricalDataPoint[];
}

const HistoricalChart: React.FC<HistoricalChartProps> = ({ data }) => {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={data}
        margin={{
          top: 5,
          right: 30,
          left: 0,
          bottom: 5,
        }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#415A77" />
        <XAxis dataKey="date" stroke="#E0E1DD" />
        <YAxis yAxisId="left" stroke="#E0E1DD" label={{ value: 'AQI', angle: -90, position: 'insideLeft', fill: '#E0E1DD' }} />
        <YAxis yAxisId="right" orientation="right" stroke="#E0E1DD" label={{ value: 'µg/m³ or ppb', angle: 90, position: 'insideRight', fill: '#E0E1DD' }} />
        <Tooltip
          contentStyle={{
            backgroundColor: '#1B263B',
            border: '1px solid #415A77',
            borderRadius: '0.5rem'
          }}
          labelStyle={{ color: '#E0E1DD' }}
        />
        <Legend wrapperStyle={{color: '#E0E1DD'}}/>
        <Line yAxisId="left" type="monotone" dataKey="aqi" name="Overall AQI" stroke="#8884d8" activeDot={{ r: 8 }} strokeWidth={2} />
        <Line yAxisId="right" type="monotone" dataKey="pm25" name="PM2.5 (µg/m³)" stroke="#82ca9d" strokeWidth={2}/>
        <Line yAxisId="right" type="monotone" dataKey="no2" name="NO₂ (ppb)" stroke="#ffc658" strokeWidth={2}/>
        <Line yAxisId="right" type="monotone" dataKey="o3" name="O₃ (ppb)" stroke="#ff7300" strokeWidth={2}/>
      </LineChart>
    </ResponsiveContainer>
  );
};

export default HistoricalChart;
