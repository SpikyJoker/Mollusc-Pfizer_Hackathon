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
// Define types for our consultation data
interface ConsultationType {
  id: string;
  title: string;
  description: string;
  duration: string;
  price: string;
}

interface TimeSlot {
  id: string;
  time: Date;
  available: boolean;
}

interface DateGroup {
  dateStr: string;
  formattedDate: string;
  date: Date;
  slots: TimeSlot[];
}

// New interface for the availability API response
interface AvailabilitySlot {
  datetime: string;
  is_available: boolean;
}

interface AvailabilityResponse {
  available_slots: AvailabilitySlot[];
}

// Consultation types with descriptions and pricing
const consultationTypes: ConsultationType[] = [
  {
    id: "solar-assessment",
    title: "Solar Panel Assessment",
    description:
      "A comprehensive assessment of your property's suitability for solar panel installation, including roof assessment, optimal placement, and potential energy generation.",
    duration: "60 minutes",
    price: "£150",
  },
  {
    id: "energy-efficiency",
    title: "Home Energy Efficiency",
    description:
      "An in-depth analysis of your home's energy usage patterns and identification of potential efficiency improvements to reduce consumption and costs.",
    duration: "90 minutes",
    price: "£200",
  },
  {
    id: "battery-storage",
    title: "Battery Storage Consultation",
    description:
      "Expert advice on integrating battery storage with existing or new solar installations to maximize energy independence.",
    duration: "45 minutes",
    price: "£120",
  },
];

// DateTimeSelectionStep component (specific to consultations)
const DateTimeSelectionStep = ({
  selectedTimeSlot,
  setSelectedTimeSlot,
  availableTimeSlots,
  validator
}: {
  selectedTimeSlot: string | null;
  setSelectedTimeSlot: (id: string | null) => void;
  availableTimeSlots: TimeSlot[];
  validator?: () => boolean;
}) => {
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const formatDate = (date: Date): string => {
    const options: Intl.DateTimeFormatOptions = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    return date.toLocaleDateString(undefined, options);
  };

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getDateGroups = (): DateGroup[] => {
    const dateMap: { [key: string]: TimeSlot[] } = {};

    availableTimeSlots.forEach((slot) => {
      const dateStr = slot.time.toDateString();
      if (!dateMap[dateStr]) {
        dateMap[dateStr] = [];
      }
      dateMap[dateStr].push(slot);
    });

    return Object.keys(dateMap).map((dateStr) => {
      const date = new Date(dateStr);
      return {
        dateStr,
        formattedDate: formatDate(date),
        date,
        slots: dateMap[dateStr].sort((a, b) => a.time.getTime() - b.time.getTime()),
      };
    }).sort((a, b) => a.date.getTime() - b.date.getTime());
  };

  const handleDateSelection = (date: string): void => {
    setSelectedDate(date);
    setSelectedTimeSlot(null); // Reset time slot when date changes
  };

  return (
    <Step stepIndex={3} validator={validator}>
      <div className="grid gap-6">
        <Typography variant="p" className="mb-2">
          Select a date and time for your consultation:
        </Typography>

        {isLoading ? (
          <div className="flex justify-center items-center h-40">
            <p>Loading available time slots...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Date selection */}
            <div className="border rounded-lg p-4">
              <Typography variant="h4" className="mb-4">
                Available Dates
              </Typography>
              <div className="grid gap-2 max-h-[400px] overflow-y-auto">
                {getDateGroups().map((dateGroup) => (
                  <div
                    key={dateGroup.dateStr}
                    className={`border rounded p-3 cursor-pointer transition-all ${
                      selectedDate === dateGroup.dateStr
                        ? chosenClasses
                        : "hover:border-gray-300"
                    }`}
                    onClick={() => handleDateSelection(dateGroup.dateStr)}
                  >
                    {dateGroup.formattedDate}
                    <div className="text-xs mt-1 text-gray-500">
                      {dateGroup.slots.filter(s => s.available).length} available slots
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Time slot selection */}
            {selectedDate && (
              <div className="border rounded-lg p-4">
                <Typography variant="h4" className="mb-4">
                  Available Times
                </Typography>
                <div className="grid grid-cols-2 gap-2 max-h-[400px] overflow-y-auto">
                  {getDateGroups()
                    .find((dateGroup) => dateGroup.dateStr === selectedDate)
                    ?.slots.map((slot) => (
                      <div
                        key={slot.id}
                        className={`border rounded p-3 transition-all ${
                          selectedTimeSlot === slot.id
                            ? chosenClasses
                            : slot.available 
                              ? "hover:border-gray-300 cursor-pointer" 
                              : "bg-gray-100 text-gray-400 cursor-not-allowed"
                        }`}
                        onClick={() => {
                          if (slot.available) {
                            console.log("Setting selected time slot to:", slot.id);
                            setSelectedTimeSlot(slot.id);
                          }
                        }}
                      >
                        {formatTime(slot.time)}
                        {!slot.available && (
                          <div className="text-xs mt-1">Unavailable</div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Step>
  );
};

const Consultations = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bookingSuccess, setBookingSuccess] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [redirectProgress, setRedirectProgress] = useState<number>(0);
  
  // State for each step
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | null>(null);
  const [selectedConsultationType, setSelectedConsultationType] = useState<ConsultationType | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [contactPhone, setContactPhone] = useState<string>("");
  const [additionalNotes, setAdditionalNotes] = useState<string>("");
  const [availableTimeSlots, setAvailableTimeSlots] = useState<TimeSlot[]>([]);

  // Create a property ID setter function that handles both string and number types
  const handleSetSelectedPropertyId = (id: string | number) => {
    console.log('Consultation: Setting property ID to:', id);
    // Convert string IDs to numbers if needed
    const numericId = typeof id === 'string' ? parseInt(id, 10) : id;
    console.log('Consultation: Converted property ID:', numericId);
    setSelectedPropertyId(numericId);
  };

  // Get the selected property and time slot objects
  const selectedPropertyObj = properties.find(p => {
    const match = p.property_id === selectedPropertyId;
    console.log(`Checking property ${p.property_id} against selected ${selectedPropertyId}: ${match}`);
    return match;
  });
  
  const selectedTimeSlotObj = selectedTimeSlot ? 
    availableTimeSlots.find(slot => slot.id === selectedTimeSlot) : null;

  console.log('Selected time slot object:', selectedTimeSlotObj);
  console.log('Selected time slot ID:', selectedTimeSlot);
  console.log('Available time slots count:', availableTimeSlots.length);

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
          navigate("/account/bookings");
        }
      }, interval);
    }
    
    return () => {
      if (intervalId) {
        window.clearInterval(intervalId);
      }
    };
  }, [bookingSuccess, navigate]);

  // Fetch available time slots from the backend
  useEffect(() => {
    const fetchAvailableTimeSlots = async () => {
      setLoading(true);
      try {
        // Calculate date range for the next 14 days
        const today = new Date();
        const startDate = new Date(today);
        startDate.setDate(today.getDate() + 1); // Start from tomorrow
        
        const endDate = new Date(today);
        endDate.setDate(today.getDate() + 14); // End 14 days from now
        
        console.log('Fetching consultation availability from', startDate, 'to', endDate);
        
        // Call the backend API to get availability
        const response = await axios.post('http://localhost:8000/consultations/availability/', {
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString()
        });
        
        const availabilityData: AvailabilityResponse = response.data;
        console.log('Availability data:', availabilityData);
        
        // Convert API response to TimeSlot objects
        const timeSlots: TimeSlot[] = availabilityData.available_slots.map(slot => ({
          id: `slot-${slot.datetime}`,
          time: new Date(slot.datetime),
          available: slot.is_available
        }));
        
        setAvailableTimeSlots(timeSlots);
        console.log(`Loaded ${timeSlots.length} time slots, ${timeSlots.filter(s => s.available).length} available`);
      } catch (error) {
        console.error('Error fetching consultation availability:', error);
        setErrorMessage('Failed to load available consultation times. Please try again later.');
        
        // Fallback to generated slots if the API fails
        const generatedSlots = generateFallbackTimeSlots();
        setAvailableTimeSlots(generatedSlots);
      } finally {
        setLoading(false);
      }
    };
    
    // Generate fallback time slots for error cases
    const generateFallbackTimeSlots = () => {
      const timeSlots: TimeSlot[] = [];
      const today = new Date();
      
      // Generate slots for the next 14 days
      for (let i = 1; i <= 14; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        
        // Skip weekends
        if (date.getDay() === 0 || date.getDay() === 6) continue;
        
        // Generate slots for this day
        for (let hour = 9; hour <= 16; hour++) {
          const slotTime = new Date(date);
          slotTime.setHours(hour, 0, 0);
          
          timeSlots.push({
            id: `slot-${slotTime.toISOString()}`,
            time: slotTime,
            available: Math.random() > 0.3 // 70% available (random fallback)
          });
        }
      }
      
      return timeSlots;
    };
    
    fetchAvailableTimeSlots();
  }, []);
  
  // Fetch user properties on component mount
  useEffect(() => {
    const fetchProperties = async () => {
      if (!user) return;
      
      try {
        console.log('Fetching properties for user:', user.user_id);
        const response = await axios.get(`http://localhost:8000/properties/${user.user_id}`);
        console.log('Properties response:', response.data);
        
        // Map properties and ensure property_id is set correctly
        setProperties(response.data.map((prop: any) => ({
          ...prop,
          id: prop.property_id || prop.id
        })));
        
        console.log('Properties set:', properties);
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
    console.log('Validating service step:', { selectedConsultationType });
    if (!selectedConsultationType) {
      console.log('Service validation failed: No consultation type selected');
      return false;
    }
    console.log('Service validation passed');
    return true;
  };

  const validateDateTimeStep = () => {
    console.log('Validating date/time step:', { selectedTimeSlot });
    if (!selectedTimeSlot) {
      console.log('Date/time validation failed: No time slot selected');
      return false;
    }
    console.log('Date/time validation passed');
    return true;
  };

  const handleSubmit = async (e?: React.FormEvent): Promise<void> => {
    if (e) e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    if (!user || !selectedPropertyObj || !selectedConsultationType || !selectedTimeSlot || !selectedTimeSlotObj) {
      console.error("Missing required booking information");
      setErrorMessage("Missing required booking information. Please complete all fields.");
      setLoading(false);
      return;
    }

    try {
      // Prepare the consultation data
      const consultationData = {
        property_id: selectedPropertyId,
        consultation_date: selectedTimeSlotObj.time.toISOString(),
        status: "scheduled",
        consultation_notes: selectedConsultationType.title,
        customer_notes: additionalNotes,
        created_at: new Date().toISOString()
      };
      
      console.log("Sending consultation data:", consultationData);
      const response = await axios.post("http://localhost:8000/consultations/", consultationData);
      console.log("Consultation response:", response.data);
      setBookingSuccess(true);
      
      // Redirect is handled by the useEffect with progress bar
    } catch (error: any) {
      console.error("Error booking consultation:", error);
      
      // Extract error message from response if available
      let errorMsg = "Failed to book consultation. Please try again later.";
      
      if (error.response) {
        if (error.response.status === 409) {
          // Handle conflict error specifically
          errorMsg = "This time slot is no longer available. Please select a different time.";
          
          // Clear the time slot without triggering validation
          setTimeout(() => {
            setSelectedTimeSlot(null);
          }, 0);
          
          // Navigate back to the time selection step (step 3)
          const timeSelectionStep = document.querySelector('[data-step-index="3"]');
          if (timeSelectionStep) {
            (timeSelectionStep as HTMLElement).click();
          }
        } else if (error.response.data?.detail) {
          errorMsg = error.response.data.detail;
        }
      }
      
      setErrorMessage(errorMsg);
      setLoading(false);
    }
  };

  if (bookingSuccess) {
    return (
      <BookingSuccessPage
        title="Booking Successful!"
        message="Your consultation has been successfully booked. You will receive a confirmation email shortly."
        additionalMessage={
          <div className="mt-4">
            <p>Redirecting to your bookings in {Math.ceil((100 - redirectProgress) / (100/3))} seconds...</p>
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

  // Render the consultation type service details
  const renderConsultationDetails = (consultation: ConsultationType) => (
    <div className="flex-shrink-1">
      <Typography variant="h3" className="mb-2">
        {consultation.title}
      </Typography>
      <Typography variant="p" className="mb-4">
        {consultation.description}
      </Typography>
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
        <Typography variant="p" className="font-semibold">
          Duration: {consultation.duration}
        </Typography>
        <Typography variant="p" className="font-semibold">
          Price: {consultation.price}
        </Typography>
      </div>
    </div>
  );

  // Prepare summary items for the review step
  const summaryItems = [
    { 
      label: "Property", 
      value: selectedPropertyObj?.address_line1 + ", " + selectedPropertyObj?.address_line2 || "Not selected" 
    },
    { 
      label: "Consultation Type", 
      value: selectedConsultationType?.title || "Not selected" 
    },
    { 
      label: "Date & Time", 
      value: selectedTimeSlotObj ? 
        new Date(selectedTimeSlotObj.time).toLocaleString(undefined, {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }) : "Not selected" 
    },
    { 
      label: "Price", 
      value: selectedConsultationType?.price || "Not selected" 
    }
  ];

  return (
    <BookingPageLayout
      title="Book a Consultation"
      steps={[
        "Select Consultation Type",
        "Select Property",
        "Choose Date & Time",
        "Review & Confirm",
      ]}
      onSubmit={handleSubmit}
      formType="consultation"
    >
      <ServiceTypeStep
        services={consultationTypes}
        selectedService={selectedConsultationType}
        setSelectedService={setSelectedConsultationType}
        renderServiceDetails={renderConsultationDetails}
        validator={validateServiceStep}
        title="Select the type of consultation you need:"
      />
      <PropertySelectionStep
        properties={properties}
        selectedPropertyId={selectedPropertyId}
        setSelectedPropertyId={handleSetSelectedPropertyId}
        validator={validatePropertyStep}
      />
      <DateTimeSelectionStep
        selectedTimeSlot={selectedTimeSlot}
        setSelectedTimeSlot={setSelectedTimeSlot}
        availableTimeSlots={availableTimeSlots} // Pass the available time slots here
        validator={validateDateTimeStep}
      />
      <ReviewAndSubmitStep
        title="Consultation Summary"
        summaryItems={summaryItems}
        contactPhone={contactPhone}
        setContactPhone={setContactPhone}
        additionalInfoLabel="Additional Notes"
        additionalInfo={additionalNotes}
        setAdditionalInfo={setAdditionalNotes}
        termsText="and understand that my consultation is subject to availability and confirmation."
      />
    </BookingPageLayout>
  );
};

export default Consultations;
