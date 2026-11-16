import React, { useEffect, useRef } from 'react';
import { Typography } from './typography';

// Import Chart.js and its types correctly
import { Chart as ReactChart } from 'react-chartjs-2';
import 'chart.js/auto';
import Chart from 'chart.js/auto';
import 'chartjs-adapter-date-fns';
import { MeterReading } from '@/types/meter-reading';

// Define ChartType since we can't import it directly
type ChartType = 'line' | 'bar' | 'scatter' | 'bubble' | 'pie' | 'doughnut' | 'polarArea' | 'radar';

type ChartTypeOption = 'line' | 'bar' | 'scatter' | 'daily' | 'hourly' | 'over time';

interface EnergyUsageChartProps {
  meterReadings: MeterReading[];
  title?: string;
  height?: string | number;
  width?: string | number;
  className?: string;
  chartType?: ChartTypeOption;
  showTrendline?: boolean;
  useCumulative?: boolean;
  polynomialOrder?: number;
}

// Define time units for x-axis based on data range
enum TimeUnit {
  DAY = 'day',
  WEEK = 'week',
  MONTH = 'month',
  QUARTER = 'quarter',
  YEAR = 'year'
}

// Move polynomial regression function outside component to avoid recreation on each render
const calculatePolynomialRegression = (data: {x: number, y: number}[], order: number = 3): (x: number) => number => {
  // If we don't have enough points for the order, reduce the order
  if (data.length <= order) {
    order = Math.max(1, data.length - 1);
  }
  
  // Simple linear regression fallback if order is 1
  if (order === 1) {
    const n = data.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    
    for (let i = 0; i < n; i++) {
      sumX += data[i].x;
      sumY += data[i].y;
      sumXY += data[i].x * data[i].y;
      sumXX += data[i].x * data[i].x;
    }
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    return (x: number) => slope * x + intercept;
  }
  
  // For polynomial regression, we'll use matrix operations
  // Normalize x values to prevent numerical issues with large timestamps
  const xValues = data.map(point => point.x);
  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  const rangeX = maxX - minX;
  
  // Normalize x to range [0, 1]
  const normalizedData = data.map(point => ({
    x: (point.x - minX) / rangeX,
    y: point.y
  }));
  

  const X = [];
  for (let i = 0; i < normalizedData.length; i++) {
    const row = [];
    for (let j = 0; j <= order; j++) {
      row.push(Math.pow(normalizedData[i].x, j));
    }
    X.push(row);
  }
  
  const Y = normalizedData.map(point => point.y);
  
  const XT = [];
  for (let i = 0; i <= order; i++) {
    const row = [];
    for (let j = 0; j < X.length; j++) {
      row.push(X[j][i]);
    }
    XT.push(row);
  }
  
  const XTX = [];
  for (let i = 0; i <= order; i++) {
    const row = [];
    for (let j = 0; j <= order; j++) {
      let sum = 0;
      for (let k = 0; k < normalizedData.length; k++) {
        sum += XT[i][k] * X[k][j];
      }
      row.push(sum);
    }
    XTX.push(row);
  }
  

  const XTY = [];
  for (let i = 0; i <= order; i++) {
    let sum = 0;
    for (let j = 0; j < normalizedData.length; j++) {
      sum += XT[i][j] * Y[j];
    }
    XTY.push(sum);
  }
  

  for (let i = 0; i <= order; i++) {
    XTX[i][i] += 0.0001;
  }

  for (let i = 0; i <= order; i++) {
    let maxRow = i;
    for (let j = i + 1; j <= order; j++) {
      if (Math.abs(XTX[j][i]) > Math.abs(XTX[maxRow][i])) {
        maxRow = j;
      }
    }
    
    if (maxRow !== i) {
      [XTX[i], XTX[maxRow]] = [XTX[maxRow], XTX[i]];
      [XTY[i], XTY[maxRow]] = [XTY[maxRow], XTY[i]];
    }
    
    for (let j = i + 1; j <= order; j++) {
      const factor = XTX[j][i] / XTX[i][i];
      for (let k = i; k <= order; k++) {
        XTX[j][k] -= factor * XTX[i][k];
      }
      XTY[j] -= factor * XTY[i];
    }
  }
  
  // Back substitution
  const coefficients = new Array(order + 1).fill(0);
  for (let i = order; i >= 0; i--) {
    let sum = 0;
    for (let j = i + 1; j <= order; j++) {
      sum += XTX[i][j] * coefficients[j];
    }
    coefficients[i] = (XTY[i] - sum) / XTX[i][i];
  }
  
  // Return a function that computes the polynomial value for a given x
  return (x: number) => {
    // Normalize x
    const normalizedX = (x - minX) / rangeX;
    let result = 0;
    for (let i = 0; i <= order; i++) {
      result += coefficients[i] * Math.pow(normalizedX, i);
    }
    return result;
  };
};

const EnergyUsageChart: React.FC<EnergyUsageChartProps> = ({
  meterReadings,
  title = "Energy Usage Over Time",
  height = 300,
  width = "100%",
  className,
  chartType = 'line',
  showTrendline = true,
  useCumulative = false,
  polynomialOrder = 3
}) => {
  // Create a unique ID for each instance/render of the chart
  const chartIdRef = useRef(`chart-${Math.random().toString(36).substring(2)}`);
  // Use useRef instead of useState for remountKey to avoid re-renders
  const remountKeyRef = useRef(0);
  // Create chart instance reference for proper cleanup
  const chartRef = useRef<Chart | null>(null);
  
  // Clean up chart instance on unmount and before rerendering
  useEffect(() => {
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, []);
  
  // Update chart when chart type or data changes
  useEffect(() => {
    remountKeyRef.current += 1;
    // Cleanup previous chart instance before creating a new one
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
  }, [chartType, meterReadings]);

  // Process the meter readings - memoized to prevent recalculations
  const processedReadings = React.useMemo(() => {
    if (!meterReadings || meterReadings.length === 0) {
      return [];
    }

    // Deep clone to avoid mutations
    let readings = JSON.parse(JSON.stringify(meterReadings)) as MeterReading[];

    // If we need to transform cumulative readings to consumption
    if (!useCumulative && readings.length > 1) {
      // Sort chronologically first
      readings.sort((a, b) => {
        const dateA = new Date(typeof a.date === 'string' ? a.date : a.date);
        const dateB = new Date(typeof b.date === 'string' ? b.date : b.date);
        return dateA.getTime() - dateB.getTime();
      });

      // Convert to consumption
      const consumptionData: MeterReading[] = [];
      for (let i = 1; i < readings.length; i++) {
        const prevReading = readings[i-1];
        const currReading = readings[i];
        
        const consumption = currReading.reading - prevReading.reading;
        if (consumption > 0) {
          consumptionData.push({
            ...currReading,
            reading: consumption
          });
        }
      }
      return consumptionData;
    }

    return readings;
  }, [meterReadings, useCumulative]);

  // Determine time unit based on data - memoized to prevent recalculations
  const timeUnit = React.useMemo(() => {
    if (processedReadings.length < 2) return TimeUnit.DAY;
    
    let firstDate: Date, lastDate: Date;
    
    if (typeof processedReadings[0].date === 'string') {
      firstDate = new Date(processedReadings[0].date);
    } else {
      firstDate = new Date(processedReadings[0].date);
    }
    
    const lastItem = processedReadings[processedReadings.length - 1];
    if (typeof lastItem.date === 'string') {
      lastDate = new Date(lastItem.date);
    } else {
      lastDate = new Date(lastItem.date);
    }
    
    const daysDiff = Math.abs(lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24);
    
    if (daysDiff < 14) return TimeUnit.DAY;
    if (daysDiff < 60) return TimeUnit.WEEK;
    if (daysDiff < 365) return TimeUnit.MONTH;
    if (daysDiff < 730) return TimeUnit.QUARTER;
    return TimeUnit.YEAR;
  }, [processedReadings]);

  // Define a consistent text color for all chart elements
  const chartTextColor = 'rgba(255, 255, 255, 0.9)';
  const chartGridColor = 'rgba(255, 255, 255, 0.1)';

  // Generate chart configuration based on chart type - memoized to prevent recalculations
  const chartConfig = React.useMemo(() => {
    if (processedReadings.length === 0) {
      return null;
    }

    // Common options shared by all chart types
    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top' as const,
          labels: {
            color: chartTextColor, // Consistent white text
          }
        },
        title: {
          display: !!title,
          text: title,
          color: chartTextColor, // Consistent white text
        },
      },
      scales: {
        x: {
          grid: {
            color: chartGridColor, // Subtle grid lines
          },
          ticks: {
            color: chartTextColor, // Consistent white text
          },
          title: {
            color: chartTextColor, // Consistent white text
          }
        },
        y: {
          grid: {
            color: chartGridColor, // Subtle grid lines
          },
          ticks: {
            color: chartTextColor, // Consistent white text
          },
          title: {
            color: chartTextColor, // Consistent white text
          }
        }
      }
    };

    switch (chartType) {
      case 'daily': {
        const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const dayTotals = Array(7).fill(0);
        const dayDurations = Array(7).fill(0);

        for (let i = 1; i < processedReadings.length; i++) {
          const prev = processedReadings[i - 1];
          const curr = processedReadings[i];

          const start = new Date(`${prev.date}T${prev.time}`);
          const end = new Date(`${curr.date}T${curr.time}`);
          const diffMs = end.getTime() - start.getTime();
          const diffHours = diffMs / (1000 * 60 * 60);
          const usage = curr.reading - prev.reading;

          if (diffHours <= 0 || usage < 0) continue;

          const usagePerHour = usage / diffHours;

          const stepTime = new Date(start);
          while (stepTime < end) {
            const nextHour = new Date(stepTime);
            nextHour.setHours(stepTime.getHours() + 1, 0, 0, 0);
            const intervalEnd = nextHour < end ? nextHour : end;
            const intervalMs = intervalEnd.getTime() - stepTime.getTime();
            const intervalHours = intervalMs / (1000 * 60 * 60);

            const dayIndex = stepTime.getDay();
            dayTotals[dayIndex] += usagePerHour * intervalHours;
            dayDurations[dayIndex] += intervalHours;

            stepTime.setTime(stepTime.getTime() + intervalMs);
          }
        }

        // Convert from total usage to average per weekday
        const usagePerDayOfWeek = dayTotals.map((total, i) => dayDurations[i] === 0 ? 0 : total / dayDurations[i] * 24);

        return {
          type: 'bar' as ChartType,
          data: {
            labels: daysOfWeek,
            datasets: [
              {
                label: 'Average Energy Usage (kWh)',
                data: usagePerDayOfWeek,
                backgroundColor: 'rgba(75, 192, 192, 0.7)',
                borderColor: '#4BC0C0',
                borderWidth: 1
              }
            ],
          },
          options: {
            ...commonOptions,
            scales: {
              y: {
                ...commonOptions.scales.y,
                beginAtZero: true,
                title: {
                  ...commonOptions.scales.y.title,
                  display: true,
                  text: 'Energy Usage (kWh)'
                }
              },
              x: {
                ...commonOptions.scales.x,
              }
            }
          }
        };
      }
      
      case 'hourly': {
        // Aggregate data by hour of day
        const hourLabels = [
          '12am-2am', '2am-4am', '4am-6am', '6am-8am', '8am-10am', '10am-12pm',
          '12pm-2pm', '2pm-4pm', '4pm-6pm', '6pm-8pm', '8pm-10pm', '10pm-12am'
        ];
        const hourTotals = Array(12).fill(0); // 12 slots for 2-hour intervals (0-1, 2-3, ...)
        const hourDurations = Array(12).fill(0);

        for (let i = 1; i < processedReadings.length; i++) {
          const prev = processedReadings[i - 1];
          const curr = processedReadings[i];

          const start = new Date(`${prev.date}T${prev.time}`);
          const end = new Date(`${curr.date}T${curr.time}`);
          const diffMs = end.getTime() - start.getTime();
          const diffHours = diffMs / (1000 * 60 * 60);
          const usage = curr.reading - prev.reading;

          if (diffHours <= 0 || usage < 0) continue;

          const usagePerHour = usage / diffHours;

          const stepTime = new Date(start);
          while (stepTime < end) {
            const nextHour = new Date(stepTime);
            nextHour.setHours(stepTime.getHours() + 1, 0, 0, 0);
            const intervalEnd = nextHour < end ? nextHour : end;
            const intervalMs = intervalEnd.getTime() - stepTime.getTime();
            const intervalHours = intervalMs / (1000 * 60 * 60);

            const hour = stepTime.getHours();
            const hourIndex = Math.floor(hour / 2); // 2-hour intervals
            hourTotals[hourIndex] += usagePerHour * intervalHours;
            hourDurations[hourIndex] += intervalHours;

            stepTime.setTime(stepTime.getTime() + intervalMs);
          }
        }

        const usagePer2HourSlot = hourTotals.map((total, i) => hourDurations[i] === 0 ? 0 : total / hourDurations[i] * 2);

        return {
          type: 'bar' as ChartType,
          data: {
            labels: hourLabels,
            datasets: [
              {
                label: 'Average Energy Usage (kWh)',
                data: usagePer2HourSlot,
                backgroundColor: 'rgba(54, 162, 235, 0.7)',
                borderColor: '#36A2EB',
                borderWidth: 1
              }
            ],
          },
          options: {
            ...commonOptions,
            scales: {
              y: {
                ...commonOptions.scales.y,
                beginAtZero: true,
                title: {
                  ...commonOptions.scales.y.title,
                  display: true,
                  text: 'Energy Usage (kWh)'
                }
              },
              x: {
                ...commonOptions.scales.x,
              }
            }
          }
        };
      }
      
      case 'over time': {
        // Format data for time series scatter plot
        const scatterData = processedReadings.map(reading => {
          let date: Date;
          
          if (typeof reading.date === 'string') {
            date = new Date(reading.date);
          } else {
            date = new Date(reading.date);
          }
          
          if (reading.time) {
            const timeParts = reading.time.split(':');
            date.setHours(
              parseInt(timeParts[0], 10),
              parseInt(timeParts[1] || '0', 10)
            );
          }
          
          return {
            x: date,
            y: reading.reading
          };
        });
        
        // Calculate trendline if enabled and we have enough data
        const trendlineDatasets = [];
        
        if (showTrendline && scatterData.length >= 2) {
          // Convert date objects to timestamp numbers for calculation
          const numericData = scatterData.map(point => ({
            x: point.x.getTime(),
            y: point.y
          }));
          
          try {
            // Calculate polynomial regression
            const polynomialFunc = calculatePolynomialRegression(numericData, polynomialOrder);
            
            // Create trendline points (generate a smooth curve with many points)
            const firstTime = numericData[0].x;
            const lastTime = numericData[numericData.length - 1].x;
            const step = (lastTime - firstTime) / 50; // 50 points for smooth curve
            
            const trendData = [];
            for (let i = 0; i <= 50; i++) {
              const x = firstTime + i * step;
              trendData.push({
                x: new Date(x),
                y: polynomialFunc(x)
              });
            }
            
            trendlineDatasets.push({
              label: 'Trend',
              data: trendData,
              backgroundColor: 'rgba(255, 99, 132, 0.2)',
              borderColor: 'rgba(255, 99, 132, 1)',
              showLine: true,
              borderDash: [5, 5],
              pointRadius: 0,
              borderWidth: 2,
              tension: 0.4 // Add curve tension for smoother line
            });
          } catch (e) {
            console.error("Error calculating polynomial regression:", e);
            // Silently fail if there's an error - don't show trendline
          }
        }
        
        return {
          type: 'scatter' as ChartType,
          data: {
            datasets: [
              {
                label: 'Energy Usage (kWh)',
                data: scatterData,
                backgroundColor: 'rgb(112, 216, 182)',
                showLine: true
              },
              ...trendlineDatasets
            ],
          },
          options: {
            ...commonOptions,
            scales: {
              ...commonOptions.scales,
              x: {
                ...commonOptions.scales.x,
                type: 'time',
                time: {
                  unit: timeUnit,
                  tooltipFormat: 'PP',
                  displayFormats: {
                    day: 'MMM d',
                    week: 'MMM d',
                    month: 'MMM yyyy',
                    quarter: 'QQQ yyyy',
                    year: 'yyyy'
                  }
                },
                title: {
                  ...commonOptions.scales.x.title,
                  display: true,
                  text: `Date (${timeUnit})`
                }
              },
              y: {
                ...commonOptions.scales.y,
                beginAtZero: true,
                title: {
                  ...commonOptions.scales.y.title,
                  display: true,
                  text: 'Energy Usage (kWh)'
                }
              }
            }
          }
        };
      }
      
      case 'line':
      default: {
        // Format data for line chart
        const timeData = processedReadings.map(reading => {
          let date: Date;
          
          if (typeof reading.date === 'string') {
            date = new Date(reading.date);
          } else {
            date = new Date(reading.date);
          }
          
          if (reading.time) {
            const timeParts = reading.time.split(':');
            date.setHours(
              parseInt(timeParts[0], 10),
              parseInt(timeParts[1] || '0', 10)
            );
          }
          
          return {
            x: date,
            y: reading.reading
          };
        });
        
        // Calculate trendline if enabled and we have enough data
        const trendlineDatasets = [];
        
        if (showTrendline && timeData.length >= 2) {
          // Convert date objects to timestamp numbers for calculation
          const numericData = timeData.map(point => ({
            x: point.x.getTime(),
            y: point.y
          }));
          
          try {
            // Calculate polynomial regression
            const polynomialFunc = calculatePolynomialRegression(numericData, polynomialOrder);
            
            // Create trendline points (generate a smooth curve with many points)
            const firstTime = numericData[0].x;
            const lastTime = numericData[numericData.length - 1].x;
            const step = (lastTime - firstTime) / 50; // 50 points for smooth curve
            
            const trendData = [];
            for (let i = 0; i <= 50; i++) {
              const x = firstTime + i * step;
              trendData.push({
                x: new Date(x),
                y: polynomialFunc(x)
              });
            }
            
            trendlineDatasets.push({
              label: 'Trend',
              data: trendData,
              backgroundColor: 'transparent',
              borderColor: 'rgba(255, 99, 132, 1)',
              pointRadius: 0,
              borderWidth: 2,
              borderDash: [5, 5],
              tension: 0.4 // Add curve tension for smoother line
            });
          } catch (e) {
            console.error("Error calculating polynomial regression:", e);
            // Silently fail if there's an error - don't show trendline
          }
        }
        
        return {
          type: 'line' as ChartType,
          data: {
            datasets: [
              {
                label: 'Energy Usage (kWh)',
                data: timeData,
                borderColor: 'rgb(75, 192, 192)',
                tension: 0.3,
                fill: false
              },
              ...trendlineDatasets
            ],
          },
          options: {
            ...commonOptions,
            scales: {
              ...commonOptions.scales,
              x: {
                ...commonOptions.scales.x,
                type: 'time',
                time: {
                  unit: timeUnit,
                  tooltipFormat: 'PP',
                  displayFormats: {
                    day: 'MMM d',
                    week: 'MMM d',
                    month: 'MMM yyyy',
                    quarter: 'QQQ yyyy',
                    year: 'yyyy'
                  }
                },
                title: {
                  ...commonOptions.scales.x.title,
                  display: true,
                  text: `Date (${timeUnit})`
                }
              },
              y: {
                ...commonOptions.scales.y,
                beginAtZero: true,
                title: {
                  ...commonOptions.scales.y.title,
                  display: true,
                  text: 'Energy Usage (kWh)'
                }
              }
            }
          }
        };
      }
    }
  }, [processedReadings, chartType, showTrendline, timeUnit, title, polynomialOrder]);

  // Render the chart with proper error boundary
  if (processedReadings.length === 0) {
    return (
      <div className={`w-full ${className}`} style={{ height, width }}>
        <div className="h-full w-full flex items-center justify-center bg-background rounded-lg border">
          <Typography variant="p" className="text-accent">No energy usage data available</Typography>
        </div>
      </div>
    );
  }

  if (!chartConfig) {
    return (
      <div className={`w-full ${className}`} style={{ height, width }}>
        <div className="h-full w-full flex items-center justify-center bg-background rounded-lg border">
          <Typography variant="p" className="text-accent">Could not generate chart configuration</Typography>
        </div>
      </div>
    );
  }

  // Use key combination to force React to unmount and remount the component
  return (
    <div className={`w-full ${className}`} style={{ height, width }}>
      <ReactChart
        key={`${chartIdRef.current}-${chartType}-${remountKeyRef.current}`}
        type={chartConfig.type}
        data={chartConfig.data}
        options={chartConfig.options}
        ref={(reference) => {
          if (reference) {
            chartRef.current = reference.chartInstance;
          }
        }}
      />
    </div>
  );
};

// Use React.memo to prevent unnecessary re-renders
export default React.memo(EnergyUsageChart);