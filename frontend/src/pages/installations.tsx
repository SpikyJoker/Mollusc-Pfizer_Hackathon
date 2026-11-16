import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import axios from "axios";
import { Typography } from "@/components/ui/typography";
import { Step } from "@/components/ui/step-navigation";
import { 
  PropertySelectionStep, 
  ServiceTypeStep, 
  ReviewAndSubmitStep, 
  BookingSuccessPage,
  BookingPageLayout,
  chosenClasses,
  notChosenClasses
} from "@/components/booking-content";
import { Property } from "@/types/property";

// Define types for our installation data
interface InstallationService {
  id: string;
  title: string;
  description: string;
  timeEstimate: string;
  priceRange: string;
  image: string;
}
interface AvailableDay {
  id: string;
  date: Date;
  available: boolean;
}

interface MonthGroup {
  monthYear: string;
  days: AvailableDay[];
}

// Installation service types with descriptions and pricing
const installationServices: InstallationService[] = [
  {
    id: "solar-panels",
    title: "Solar Panel Installation",
    description:
      "Complete solar panel system installation including panels, inverters, and mounting hardware. Our expert team will handle the entire process from assessment to final setup.",
    timeEstimate: "2-3 days",
    priceRange: "£5,000 - £12,000",
    image: "/src/assets/solar-cells.jpg",
  },
  {
    id: "battery-storage",
    title: "Battery Storage System",
    description:
      "Installation of home battery storage systems to store excess energy from your solar panels or from the grid during off-peak hours.",
    timeEstimate: "1-2 days",
    priceRange: "£4,000 - £8,000",
    image: "/src/assets/solar-cells.jpg",
  },
  {
    id: "hems",
    title: "Home Energy Management System",
    description:
      "Smart energy management system installation to monitor and optimize your home's energy usage across all connected devices and systems.",
    timeEstimate: "1 day",
    priceRange: "£1,500 - £3,000",
    image: "/src/assets/solar-cells.jpg",
  },
  {
    id: "ev-charger",
    title: "Electric Vehicle Charging Point",
    description:
      "Installation of EV charging points at your property, making it convenient to charge your electric vehicle at home.",
    timeEstimate: "4-6 hours",
    priceRange: "£800 - £1,500",
    image: "/src/assets/solar-cells.jpg",
  },
];

// Generate available days for the next 60 days (installations need whole days)
const generateAvailableDays = async (): Promise<AvailableDay[]> => {
  try {
    // Calculate date range for the next 60 days
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(today.getDate() + 15); // Start two weeks from now to allow for preparations
    
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 60); // End 60 days from now
    
    console.log('Fetching installation availability from', startDate, 'to', endDate);
    
    // Call the backend API to get availability
    const response = await axios.post("http://localhost:8000/installations/availability/", {
      start_date: startDate.toISOString(),
      end_date: endDate.toISOString()
    });
    
    console.log('Installation availability response:', response.data);
    
    // Convert API response to AvailableDay objects
    return response.data.available_days.map((day: any) => ({
      id: `day-${day.date}`,
      date: new Date(day.date),
      available: day.is_available
    }));
  } catch (error) {
    console.error("Error fetching installation availability:", error);
    
    // Fallback: Generate mock available days if API fails
    const days: AvailableDay[] = [];
    const today = new Date();
    
    for (let i = 1; i <= 60; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      
      // Skip weekends
      if (date.getDay() === 0 || date.getDay() === 6) continue;
      
      days.push({
        id: `day-${date.toISOString()}`,
        date: date,
        available: Math.random() > 0.3 // 70% available
      });
    }
    
    return days;
  }
};


// DateSelectionStep component (specific to installations)
const DateSelectionStep = ({
  selectedDate,
  setSelectedDate,
  availableDays,
  validator
}: {
  selectedDate: string | null;
  setSelectedDate: (id: string | null) => void;
  availableDays: AvailableDay[];
  validator?: () => boolean;
}) => {
  // Group available days by month for better UI organization
  const getMonthlyDays = (): MonthGroup[] => {
    const monthMap: { [key: string]: AvailableDay[] } = {};

    availableDays.forEach((day) => {
      const monthYear = day.date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
      if (!monthMap[monthYear]) {
        monthMap[monthYear] = [];
      }
      monthMap[monthYear].push(day);
    });

    return Object.keys(monthMap).map((monthYear) => ({
      monthYear,
      days: monthMap[monthYear],
    }));
  };

  return (
    <Step stepIndex={3} validator={validator}>
      <div className="grid gap-6">
        <Typography variant="p" className="mb-4">
          Select a preferred start date for your installation:
        </Typography>
        <Typography variant="smallText" className="text-gray-500 mb-6">
          Note: Installation services typically require several days to
          complete. Our installer will contact you to confirm exact times and
          discuss specific requirements.
        </Typography>

        <div className="border rounded-lg p-6">
          {getMonthlyDays().map((monthGroup) => (
            <div key={monthGroup.monthYear} className="mb-6">
              <Typography variant="h4" className="mb-4">
                {monthGroup.monthYear}
              </Typography>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {monthGroup.days.map((day) => (
                  <div
                    key={day.id}
                    className={`border p-3 rounded-md text-center ${
                      day.available
                        ? `cursor-pointer hover:transition-colors ${
                            selectedDate === day.id
                              ? chosenClasses
                              : notChosenClasses
                          }`
                        : "opacity-50 cursor-not-allowed bg-gray-100"
                    }`}
                    onClick={() => {
                      if (day.available) {
                        setSelectedDate(day.id);
                      }
                    }}
                  >
                    <Typography
                      variant="p"
                      className={`${selectedDate === day.id ? "font-semibold" : ""}`}
                    >
                      {day.date.toLocaleDateString("en-US", {
                        day: "numeric",
                        weekday: "short",
                      })}
                    </Typography>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Step>
  );
};

const Installations = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bookingSuccess, setBookingSuccess] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [redirectProgress, setRedirectProgress] = useState<number>(0);
  
  // State for each step
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);
  const [selectedService, setSelectedService] = useState<InstallationService | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [contactPhone, setContactPhone] = useState<string>("");
  const [additionalRequirements, setAdditionalRequirements] = useState<string>("");
  const [availableDays, setAvailableDays] = useState<AvailableDay[]>([]);

  // Create a property ID setter function that handles both string and number types
  const handleSetSelectedPropertyId = (id: string | number) => {
    // Convert string IDs to numbers if needed
    const numericId = typeof id === 'string' ? parseInt(id, 10) : id;
    setSelectedPropertyId(numericId);
  };

  // Get the selected property and date objects
  const selectedPropertyObj = properties.find(p => {
    const match = p.property_id === selectedPropertyId;
    return match;
  });
  
  const selectedDayObj = selectedDate ? 
    availableDays.find(day => day.id === selectedDate) : null;


  // Generate available days once on component mount
  useEffect(() => {
    const fetchAvailableDays = async () => {
      const days = await generateAvailableDays();
      setAvailableDays(days);
    };
    fetchAvailableDays();
  }, []);
  

  useEffect(() => {
    const fetchProperties = async () => {
      if (!user) return;
      
      try {
        const response = await axios.get(`http://localhost:8000/properties/${user.user_id}`);
        setProperties(response.data.map((prop: any) => ({
          ...prop,
          id: prop.property_id || prop.id
        })));
      } catch (error) {
        console.error("Error fetching properties:", error);
      }
    };

    fetchProperties();
  }, [user]);

  const validatePropertyStep = () => {
    console.log('Validating property step:', { selectedPropertyId });
    if (!selectedPropertyId) {
      console.log('Property validation failed: No property selected');
      return false;
    }
    console.log('Property validation passed');
    return true;
  };

  const validateServiceStep = () => {
    if (!selectedService) {
      return false;
    }
    return true;
  };

  const validateDateStep = () => {
    if (!selectedDate) {
      return false;
    }
    return true;
  };

  const handleSubmit = async (e?: React.FormEvent): Promise<void> => {
    if (e) e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    if (!user || !selectedPropertyObj || !selectedService || !selectedDate || !selectedDayObj) {
      console.error("Missing required booking information");
      setErrorMessage("Missing required booking information. Please complete all fields.");
      setLoading(false);
      return;
    }

    try {
      // Prepare the installation data
      const installationData = {
        property_id: selectedPropertyObj.property_id,
        installation_date: selectedDayObj.date,
        status: "scheduled",
        installation_notes: selectedService.title,
        customer_notes: additionalRequirements,
      };
      console.log("Booking installation with data:", installationData);

      await axios.post("http://localhost:8000/installations/", installationData);
      setBookingSuccess(true);
      
      // Redirect is handled by the useEffect with progress bar
    } catch (error: any) {
      console.error("Error booking installation:", error);
      
      // Extract error message from response if available
      const errorMsg = error.response?.data?.detail || 
                      "Failed to book installation. Please try again later.";
      setErrorMessage(errorMsg);
      setLoading(false);
    }
  };

  // Handle redirect countdown after successful booking
  useEffect(() => {
    let intervalId: number;
    
    if (bookingSuccess) {
      const duration = 3000; // 3 seconds
      const interval = 50; // Update every 50ms for smooth progress
      let elapsed = 0;
      
      intervalId = window.setInterval(() => {
        elapsed += interval;
        const progress = Math.min((elapsed / duration) * 100, 100);
        setRedirectProgress(progress);
        
        if (elapsed >= duration) {
          navigate("/bookings");
        }
      }, interval);
    }
    
    return () => {
      if (intervalId) {
        window.clearInterval(intervalId);
      }
    };
  }, [bookingSuccess, navigate]);

  // Render the success page if booking is successful
  if (bookingSuccess) {
    return (
      <BookingSuccessPage
        title="Installation Booking Successful!"
        message="Your installation service has been successfully scheduled. You will receive a confirmation email with details shortly."
        additionalMessage={
          <div className="mt-4">
            <p>One of our installation experts will contact you within 48 hours to discuss specific requirements.</p>
            <p className="mt-3">Redirecting to your bookings in {Math.ceil((100 - redirectProgress) / (100/3))} seconds...</p>
            <div className="w-full bg-gray-200 rounded-full h-2.5 mt-2">
              <div 
                className="bg-primary-2 h-2.5 rounded-full transition-all duration-50" 
                style={{ width: `${redirectProgress}%` }}
              ></div>
            </div>
          </div>
        }
      />
    );
  }

  // Render the installation service details
  const renderServiceDetails = (service: InstallationService) => (
    <>
      <div className="md:w-1/4">
        <img
          src={service.image}
          alt={service.title}
          className="w-full h-40 object-cover rounded-lg"
        />
      </div>
      <div className="md:w-3/4">
        <Typography variant="h3" className="mb-2">
          {service.title}
        </Typography>
        <Typography variant="p" className="mb-2">
          {service.description}
        </Typography>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-4">
          <Typography variant="p" className="font-semibold">
            Estimated time: {service.timeEstimate}
          </Typography>
          <Typography variant="p" className="font-semibold">
            {service.priceRange}
          </Typography>
        </div>
      </div>
    </>
  );
  // Prepare summary items for the review step
  const summaryItems = [
    { 
      label: "Service", 
      value: selectedService?.title || "Not selected" 
    },
    { 
      label: "Property", 
      value: selectedPropertyObj?.address_line1 + ", " + selectedPropertyObj?.address_line2 + ", " + selectedPropertyObj?.postcode || "Not selected" 
    },
    { 
      label: "Start Date", 
      value: selectedDayObj ? 
        selectedDayObj.date.toLocaleDateString(undefined, {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric"
        }) : "Not selected" 
    },
    { 
      label: "Estimated Duration", 
      value: selectedService?.timeEstimate || "Not selected" 
    },
    { 
      label: "Estimated Cost", 
      value: selectedService?.priceRange || "Not selected" 
    }
  ];

  return (
    <BookingPageLayout
      title="Book an Installation"
      steps={[
        "Select Property",
        "Select Service",
        "Select Date",
        "Review & Submit",
      ]}
      onSubmit={handleSubmit}
      formType="installation"
    >
      <PropertySelectionStep
        properties={properties}
        selectedPropertyId={selectedPropertyId}
        setSelectedPropertyId={handleSetSelectedPropertyId}
        validator={validatePropertyStep}
      />
      <ServiceTypeStep
        services={installationServices}
        selectedService={selectedService}
        setSelectedService={setSelectedService}
        renderServiceDetails={renderServiceDetails}
        validator={validateServiceStep}
        title="Select the type of installation you need:"
      />
      <DateSelectionStep
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        availableDays={availableDays}
        validator={validateDateStep}
      />
      <ReviewAndSubmitStep
        title="Installation Summary"
        summaryItems={summaryItems}
        contactPhone={contactPhone}
        setContactPhone={setContactPhone}
        additionalInfoLabel="Additional Requirements"
        additionalInfo={additionalRequirements}
        setAdditionalInfo={setAdditionalRequirements}
        termsText="and acknowledge that a site assessment may be required before installation can begin. Final pricing will be provided after assessment."
      />
    </BookingPageLayout>
  );
};

export default Installations;
