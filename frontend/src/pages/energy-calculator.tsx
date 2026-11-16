import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Container } from "@/components/ui/container";
import { Typography } from "@/components/ui/typography";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MeterReadingModal } from "@/components/ui/meter-reading-modal";
import { Alert } from "@/components/ui/alert";
import { DismissibleAlert } from "@/components/ui/dismissible-alert";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";
import EnergyUsageChart from "@/components/ui/energy-usage-chart";
import { v4 as uuidv4 } from 'uuid';
import { MeterReading } from "@/types/meter-reading";

const EnergyCalculator = () => {

  // Interface for consumption data derived from meter readings
  interface EnergyConsumption {
    id: string | number;
    startDate: string;
    endDate: string;
    startTime?: string;
    endTime?: string;
    consumption: number; // kWh consumed between readings
    daysElapsed: number; // Days between readings
  }

  const { user, isAuthenticated } = useAuth();
  const [annualUsage, setAnnualUsage] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [meterReadings, setMeterReadings] = useState<MeterReading[] | null>([]);
  const [energyConsumption, setEnergyConsumption] = useState<EnergyConsumption[] | null>([]);
  const [ledLightbulbs, setLedLightbulbs] = useState(false);
  const [energySource, setEnergySource] = useState("");
  const [heatingPercentage, setHeatingPercentage] = useState<number | null>(null);
  // Chart visualization state
  const [chartType, setChartType] = useState<'daily' | 'hourly' | 'over time'>('over time');
  
  // Refs for scrolling
  const resultsSectionRef = useRef<HTMLDivElement>(null);
  
  // Add modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  // Modified state to include pagination and loading states
  const [savedMeterReadings, setSavedMeterReadings] = useState<MeterReading[]>([]);
  const [isLoadingReadings, setIsLoadingReadings] = useState(false);
  // Flag to show if user has loaded previous readings
  const [usePreviousReadings, setUsePreviousReadings] = useState(false);
  
  const chosenClasses = "border-primary-2 bg-primary-2 text-white";
  const notChosenClasses = "border-accent bg-background text-accent";

  // Load meter readings with improved error handling and timeout
  useEffect(() => {
    const fetchSavedReadings = async () => {
      if (isAuthenticated && user?.user_id) {
        try {
          setIsLoadingReadings(true);
          setErrorMessage(null);
          
          const response = await axios.get(
            `http://localhost:8000/energy-calculations/readings/${user.user_id}`,
            { 
              timeout: 8000  // Longer single timeout
            }
          );
          
          if (response.data && Array.isArray(response.data.meter_readings)) {
            const readings = response.data.meter_readings;
            
            
            
            // Sort readings by date
            readings.sort((a: MeterReading, b: MeterReading) => {
              const dateA = new Date(a.date + (a.time ? ` ${a.time}` : ''));
              const dateB = new Date(b.date + (b.time ? ` ${b.time}` : ''));
              return dateA.getTime() - dateB.getTime();
            });
            
            setSavedMeterReadings(readings);
          } else {
            setSavedMeterReadings([]);
          }
        } catch (error) {
          setErrorMessage("Error loading meter readings. Please try again later.");
        } finally {
          setIsLoadingReadings(false);
        }
      }
    };
    
    fetchSavedReadings();
  }, [isAuthenticated, user]);

  // Simplified function to handle loading previous readings
  const handleLoadPreviousReadings = useCallback(() => {
    if (savedMeterReadings.length > 0) {
      setMeterReadings(savedMeterReadings);
      setUsePreviousReadings(true);
      setSuccessMessage(`Loaded ${savedMeterReadings.length} previous readings.`);
    } else {
      setErrorMessage("No previous readings available to load.");
    }
  }, [savedMeterReadings]);

  // Calculate energy consumption from cumulative meter readings
  useEffect(() => {
    if (!meterReadings || meterReadings.length <= 1) {
      setEnergyConsumption([]);
      return;
    }

    // Sort readings by date and time
    const sortedReadings = [...meterReadings].sort((a, b) => {
      const dateA = new Date(a.date + (a.time ? ` ${a.time}` : ''));
      const dateB = new Date(b.date + (b.time ? ` ${b.time}` : ''));
      return dateA.getTime() - dateB.getTime();
    });

    // Calculate consumption between consecutive readings
    const consumptionData: EnergyConsumption[] = [];
    
    for (let i = 1; i < sortedReadings.length; i++) {
      const previousReading = sortedReadings[i-1];
      const currentReading = sortedReadings[i];
      
      // Calculate dates
      const startDate = new Date(previousReading.date + (previousReading.time ? ` ${previousReading.time}` : ''));
      const endDate = new Date(currentReading.date + (currentReading.time ? ` ${currentReading.time}` : ''));
      
      // Calculate days between readings
      const daysElapsed = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
      
      // Calculate consumption (difference between the cumulative readings)
      const consumption = currentReading.reading - previousReading.reading;
      
      // Only add valid consumption data (positive consumption and valid date range)
      if (consumption > 0 && daysElapsed > 0) {
        consumptionData.push({
          id: uuidv4(),
          startDate: previousReading.date,
          endDate: currentReading.date,
          startTime: previousReading.time,
          endTime: currentReading.time,
          consumption,
          daysElapsed
        });
      }
    }
    
    setEnergyConsumption(consumptionData);
  }, [meterReadings]);

  // Handle calculation and save data
  const handleCalculate = async () => {
    if (!meterReadings || meterReadings.length <= 1) {
      setErrorMessage("Please add at least two meter readings to calculate consumption.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      // Don't proceed if there's no consumption data
      if (!energyConsumption || energyConsumption.length === 0) {
        setErrorMessage("Could not calculate consumption. Please ensure you have multiple readings with increasing values.");
        setIsLoading(false);
        return;
      }

      // Calculate daily average consumption
      let totalConsumption = 0;
      let totalDays = 0;
      
      energyConsumption.forEach(item => {
        totalConsumption += item.consumption;
        totalDays += item.daysElapsed;
      });
      
      // Calculate daily average
      const dailyAverage = totalDays > 0 ? totalConsumption / totalDays : 0;
      
      // Calculate annual usage (daily average * 365)
      const calculatedAnnualUsage = dailyAverage * 365;
      
      setAnnualUsage(calculatedAnnualUsage);
      
      // Save to backend if user is authenticated
      if (isAuthenticated && user) {        
        try {
          // Create a properly formatted meter readings array compatible with backend expectations
          const validatedReadings = meterReadings.map(reading => ({
            reading_id: reading.reading_id,
            date: reading.date,
            time: reading.time || null,
            reading: parseFloat(String(reading.reading))
          }));
          
          // Post as a stringified object to ensure proper serialization
          const response = await axios.post('http://localhost:8000/energy-calculations/', {
            user_id: user.user_id,
            property_id: null,
            meter_readings: validatedReadings
          }, {
            headers: {
              'Content-Type': 'application/json'
            }
          });
          
          if (response.status === 200 || response.status === 201) {
            setSuccessMessage("Calculation saved to your account!");
          } else {
            throw new Error(`Unexpected response status: ${response.status}`);
          }
        } catch (error: any) {
          console.error("Error saving calculation:", error);
          
          // Extract error details - handle both string and object responses
          let errorDetail = '';
          if (error.response?.data) {
            if (typeof error.response.data === 'object') {
              errorDetail = error.response.data.detail || JSON.stringify(error.response.data);
            } else {
              errorDetail = error.response.data;
            }
          }
          
          setErrorMessage(`Your calculation was completed but could not be saved to your account. ${errorDetail}`);
        }
      }
      
      // Scroll to results section
      setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 300);
      
    } catch (error) {
      setErrorMessage("An error occurred while calculating your energy usage.");
    } finally {
      setIsLoading(false);
    }
  };

  // Memoize the button to load previous readings to avoid unnecessary re-renders
  const loadPreviousReadingsButton = useMemo(() => {
    if (isAuthenticated && !isLoadingReadings) {
      return (
        <Button
          variant="outline"
          onClick={handleLoadPreviousReadings}
          className="mb-2"
          disabled={usePreviousReadings || isLoadingReadings || savedMeterReadings.length === 0}
        >
          {isLoadingReadings ? "Loading readings..." : 
           usePreviousReadings ? "Using Previous Readings" : 
           savedMeterReadings.length > 0 ? `Load Previous Readings (${savedMeterReadings.length})` : 
           "No Previous Readings"}
        </Button>
      );
    }
    return null;
  }, [isAuthenticated, savedMeterReadings, usePreviousReadings, isLoadingReadings, handleLoadPreviousReadings]);

  return (
    <Container className="min-h-screen flex flex-col items-center gap-8 p-8">
      <Typography variant="h1" className="text-center my-8">
        Energy Usage Calculator
      </Typography>
      
      {/* Help text explaining cumulative readings */}
      <div className="p-4 rounded-lg max-w-3xl mb-4">
        <Typography variant="h6" className="mb-2">How to Use This Calculator</Typography>
        <Typography variant="p">
          Enter multiple meter readings taken over time. Each reading should be the <strong>cumulative value</strong> shown on your electricity meter.
          The calculator will determine your energy consumption between readings and estimate your annual usage.
        </Typography>
      </div>
      
      <section
        className="grid grid-rows-[min-content] md:grid-cols-2 md:grid-rows-2 items-center gap-2"
        id="Energy-Calculator"
      >
        <div className="flex flex-col items-center mb-4" id="Reading-Controls">
          <Button
            variant="default"
            onClick={() => setIsModalOpen(true)}
            className="mb-2"
          >
            Add Meter Reading
          </Button>
          
          {/* Button to load previous readings if user is authenticated and has saved readings */}
          {loadPreviousReadingsButton}
          
          {/* Button to clear all readings and start fresh */}
          {usePreviousReadings && (
            <Button
              variant="destructive"
              onClick={() => {
                setMeterReadings([]);
                setUsePreviousReadings(false);
              }}
              className="mb-2"
            >
              Clear Readings & Start Fresh
            </Button>
          )}
        </div>
        <div
          className="flex flex-col items-center mb-4 p-2 sm:p-8 rounded-xl border-2 border-accent max-h-[300px] overflow-y-scroll md:row-start-1"
          id="Meter-Readings"
        >
          {meterReadings && meterReadings.length > 0 ? (
            meterReadings.map((reading: MeterReading, index: number) => (
              <div key={reading.reading_id} className="mb-2 flex gap-2 items-center">
                <Typography variant="largeText">
                  {`Reading ${index + 1}: ${reading.reading} kWh on ${reading.date}${reading.time ? ' at ' + reading.time : ''}`}
                </Typography>
                <Button
                  variant={"destructive"}
                  onClick={() =>
                    setMeterReadings(
                      (prevReadings) =>
                        prevReadings?.filter((r) => r.reading_id !== reading.reading_id) ||
                        null,
                    )
                  }
                >
                  Delete
                </Button>
              </div>
            ))
          ) : (
            <Typography variant="largeText" className="text-center">
              No meter readings available.
            </Typography>
          )}
        </div>
        <div className="flex flex-col items-center mb-4">
          <Button
            variant="default"
            onClick={handleCalculate}
            className="mb-2"
            disabled={isLoading}
          >
            {isLoading ? "Calculating..." : "Calculate Annual Usage"}
          </Button>
        </div>
      </section>

      {/* Results section with ref for scrolling */}
      <div ref={resultsSectionRef}>
        {errorMessage && (
          <DismissibleAlert 
            variant="error" 
            title="Error" 
            description={errorMessage} 
            onClose={() => setErrorMessage(null)}
          />
        )}
        
        {successMessage && (
          <DismissibleAlert 
            variant="success" 
            title="Success" 
            description={successMessage} 
            onClose={() => setSuccessMessage(null)}
          />
        )}
        
        {annualUsage !== null && (
          <div className="flex flex-col items-center gap-4 mt-8 w-full">
            <Typography variant="h2" className="text-center">
              Your Annual Energy Usage: {annualUsage.toFixed(2)} kWh
            </Typography>
            
            {isAuthenticated ? (
              <Typography variant="largeText" className="text-center text-primary-2">
                This calculation has been saved to your account.
              </Typography>
            ) : (
              <Typography variant="largeText" className="text-center text-accent">
                Create an account or log in to save your calculations.
              </Typography>
            )}
            
            {/* Chart visualization controls */}
            <div className="mt-8 w-full max-w-3xl">
              <div className="flex justify-center gap-4 mb-4">
                <Button 
                  variant={chartType === 'daily' ? 'default' : 'outline'} 
                  size="sm" 
                  onClick={() => setChartType('daily')}
                >
                  Daily
                </Button>
                <Button 
                  variant={chartType === 'hourly' ? 'default' : 'outline'} 
                  size="sm" 
                  onClick={() => setChartType('hourly')}
                >
                  Hourly
                </Button>
                <Button 
                  variant={chartType === 'over time' ? 'default' : 'outline'} 
                  size="sm" 
                  onClick={() => setChartType('over time')}
                >
                  Over Time
                </Button>
              </div>
              
              {/* Chart container */}
              <div className="h-96 w-full bg-accent rounded-lg p-4">
                <EnergyUsageChart 
                  meterReadings={meterReadings || []}
                  chartType={chartType}
                  showTrendline={chartType === 'over time'}
                  height="100%"
                  title="Energy Usage Analysis (kWh)"
                />
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Meter Reading Modal */}
      <MeterReadingModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={(reading) => {
          // Convert the reading to our local format and add it to the list
          const newReading: MeterReading = {
            reading_id: uuidv4(), // Use UUID instead of custom generator
            date: reading.date.toISOString().split('T')[0],
            reading: reading.reading,
            time: reading.date.toLocaleTimeString()
          };
          
          setMeterReadings((prevReadings) => [...(prevReadings || []), newReading]);
          setIsModalOpen(false);
          console.log("New reading added:", newReading);
        }}
      />
    </Container>
  );
};

export default EnergyCalculator;
