import React, { useState, useEffect, ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Typography } from "@/components/ui/typography";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import StepNavigationContainer, {
  Step,
  useStepNavigation,
} from "@/components/ui/step-navigation";
import { Property } from "@/types/property";
import axios from "axios";
import { AccountData } from "@/types/account";
export const chosenClasses = "border-primary-2 bg-background-active";
export const notChosenClasses = "hover:bg-background-hover";


export interface BaseTimeSlot {
  id: string;
  date: Date;
  available: boolean;
}

// Reusable PropertySelectionStep component
export const PropertySelectionStep = ({ 
  properties = [],
  selectedPropertyId = "",
  setSelectedPropertyId,
  validator
}: {
  properties: Property[];
  selectedPropertyId: string | number | null;
  setSelectedPropertyId: (id: string | number) => void;
  validator?: () => boolean;
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Debugging: Log when component renders and with what props
  console.log('PropertySelectionStep rendering:', { 
    propertyCount: properties.length, 
    selectedPropertyId,
    properties
  });

  const handleSelectProperty = (id: string | number) => {
    console.log('Property selected:', id);
    setSelectedPropertyId(id);
  };

  // Redirect to login if no user
  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <Typography variant="p" className="mb-4">
          You need to be logged in to make a booking.
        </Typography>
        <Button variant="default" onClick={() => navigate("/login")}>
          Log In
        </Button>
      </div>
    );
  }

  return (
    <Step stepIndex={1} validator={validator}>
      <div className="grid gap-6">
        <Typography variant="p" className="mb-2">
          Select a property:
        </Typography>

        {properties.length === 0 ? (
          <div className="border rounded-lg p-4 text-center">
            <Typography variant="p" className="mb-4">
              You haven't added any properties yet.
            </Typography>
            <Button
              variant="default"
              onClick={() => navigate("/account/properties")}
            >
              Add a Property
            </Button>
          </div>
        ) : (
          <>
            {properties.map((property) => {
              // Convert IDs to strings for comparison
              const propId = String(property.property_id);
              const selectedPropId = selectedPropertyId !== null ? String(selectedPropertyId) : "";
              
              return (
                <div
                  key={propId}
                  className={`border rounded-lg p-4 cursor-pointer transition-all ${
                    selectedPropId === propId
                      ? chosenClasses
                      : notChosenClasses
                  }`}
                  onClick={() => handleSelectProperty(property.property_id)}
                >
                  <div className="flex items-start gap-4">
                    <input
                      type="radio"
                      id={`property-${propId}`}
                      name="property"
                      value={propId}
                      checked={selectedPropId === propId}
                      onChange={() => handleSelectProperty(property.property_id)}
                      className="h-4 w-4 mt-1 text-primary-2 focus:ring-primary-2 border-gray-300"
                    />
                    <div className="flex-1">
                      <label
                        htmlFor={`property-${propId}`}
                        className="flex-1 cursor-pointer font-medium"
                      >
                        {property.address_line1 && (
                          <span>{property.address_line1}</span>
                        )}
                        {property.address_line2 && (
                          <span>, {property.address_line2}</span>
                        )}
                        {property.city && <span>, {property.city}</span>}
                        {property.postcode && (
                          <span>, {property.postcode}</span>
                        )}
                      </label>
                      
                      {/* Additional property information */}
                      {(property.property_type || property.roof_profile || property.roof_size) && (
                        <div className="mt-2 grid gap-1 text-sm text-gray-600">
                          {property.property_type && (
                            <div className="flex items-center gap-2">
                              <span className="font-medium">Type:</span> 
                              <span>{property.property_type}</span>
                            </div>
                          )}
                          {property.roof_profile && (
                            <div className="flex items-center gap-2">
                              <span className="font-medium">Roof:</span> 
                              <span>{property.roof_profile}</span>
                            </div>
                          )}
                          {property.roof_size && (
                            <div className="flex items-center gap-2">
                              <span className="font-medium">Size:</span> 
                              <span>{property.roof_size} m²</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>
    </Step>
  );
};

// Generic ServiceTypeStep component that can be used for both consultation types and installation services
export const ServiceTypeStep = <T extends { id: string; title: string; description: string }>({ 
  services,
  selectedService,
  setSelectedService,
  renderServiceDetails,
  validator,
  title
}: {
  services: T[];
  selectedService: T | null;
  setSelectedService: (service: T | null) => void;
  renderServiceDetails: (service: T) => React.ReactNode;
  validator?: () => boolean;
  title: string;
}) => {
  return (
    <Step stepIndex={2} validator={validator}>
      <div className="grid gap-6">
        <Typography variant="p" className="mb-2">
          {title}
        </Typography>

        {services.map((service) => (
          <div
            key={service.id}
            className={`border rounded-lg p-4 hover:border-primary-2 cursor-pointer transition-all ${
              selectedService?.id === service.id
                ? chosenClasses + " shadow-md scale-[98%]"
                : notChosenClasses
            }`}
            onClick={() => {
              if (selectedService?.id === service.id) {
                setSelectedService(null);
              } else {
                setSelectedService(service);
              }
            }}
          >
            <div className="flex flex-col md:flex-row gap-4">
              {renderServiceDetails(service)}
            </div>
          </div>
        ))}
      </div>
    </Step>
  );
};

// Generic ReviewAndSubmitStep component
export const ReviewAndSubmitStep = ({
  title,
  summaryItems,
  additionalInfoLabel,
  additionalInfo,
  setAdditionalInfo,
  extraContent,
  termsText
}: {
  title: string;
  summaryItems: { label: string; value: string }[];
  contactPhone: string;
  setContactPhone: (phone_number: string) => void;
  additionalInfoLabel: string;
  additionalInfo: string;
  setAdditionalInfo: (info: string) => void;
  extraContent?: React.ReactNode;
  termsText: string;
}) => {
  const { setAgreeTOC } = useStepNavigation();
  const { user, isAuthenticated } = useAuth(); // Get user from auth context
  const navigate = useNavigate();
  
  const [inputPhone, setInputPhone] = useState<string>('');
  const [autofilledPhone, setAutofilledPhone ] = useState<boolean>(false);   
  useEffect(() => {
      if (!isAuthenticated) {
          navigate("/login");
          return;
      }
      
      const fethcPhoneNumber = async () => {
              try {
                  const userId = user?.user_id;

                  const response = await axios.get<AccountData>(`http://localhost:8000/account/${userId}`);

                  setInputPhone(response.data?.user?.phone_number || '');
                  setAutofilledPhone(!!response.data?.user?.phone_number);
              } 
              catch (error) {
                  console.error("Error fetching user data:", error);
              }
          };
      
      fethcPhoneNumber();
  }, [isAuthenticated, navigate, user]);
  
  // Update parent state when input changes
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputPhone(newValue);
    setAutofilledPhone(false);
  };
  
  return (
    <Step stepIndex={4}>
      <div className="grid gap-6">
        <Typography variant="h4" className="mb-4">
          {title}
        </Typography>

        <div className="border rounded-lg p-4 bg-background-darker">
          <div className="grid gap-2">
            {summaryItems.map((item, index) => (
              <div key={index} className="flex justify-between border-b pb-2 flex-col sm:flex-row">
                <Typography variant="h5">{item.label}:</Typography>
                <Typography variant="p">{item.value}</Typography>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <Typography variant="h4" className="mb-2">
            Contact Information
          </Typography>
          <div className="mb-4">
            <label
              htmlFor="contact-phone"
              className="block text-sm font-medium mb-1"
            >
              Phone Number*
              {autofilledPhone && (
                <span className="text-gray-500 ml-2">
                  (Auto-filled from your account)
                </span>
              )}
            </label>
            <Input
              id="contact-phone"
              type="tel"
              placeholder="Enter your contact phone number"
              value={inputPhone}
              onChange={handlePhoneChange}
              required
              className="w-full"
            />
          </div>
        </div>

        {extraContent}

        <div className="mt-4">
          <Typography variant="h4" className="mb-2">
            {additionalInfoLabel}
          </Typography>
          <textarea
            id="additional-info"
            placeholder={`Any specific requirements or information?`}
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            className="w-full border rounded-md p-2 min-h-[100px]"
          />
        </div>

        <div className="mt-4 flex items-start gap-2">
          <input
            type="checkbox"
            id="agree-toc"
            onChange={(e) => setAgreeTOC(e.target.checked)}
            className="mt-1 h-4 w-4 text-primary-2 focus:ring-primary-2 border-gray-300"
            required
          />
          <label htmlFor="agree-toc" className="text-sm">
            I agree to the{" "}
            <a href="/terms" className="text-primary-2 underline">
              Terms and Conditions
            </a>{" "}
            {termsText}
          </label>
        </div>
      </div>
    </Step>
  );
};

// Success page component
export const BookingSuccessPage = ({
  title,
  message,
  additionalMessage
}: {
  title: string;
  message: string;
  additionalMessage?: ReactElement;
}) => {
  const navigate = useNavigate();
  
  return (
    <Container className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-2xl p-6 text-center border rounded-xl shadow-sm">
        <Typography variant="h2" className="mb-6 text-green-600">
          {title}
        </Typography>
        <Typography variant="p" className="mb-6">
          {message}
        </Typography>
        {additionalMessage && (
          <Typography variant="p" className="mb-6">
            {additionalMessage}
          </Typography>
        )}
        <Button
          variant="default"
          onClick={() => navigate("/bookings")}
          className="mx-auto"
        >
          View My Bookings
        </Button>
      </div>
    </Container>
  );
};

// Common booking form container
export const BookingPageLayout = ({
  title,
  steps,
  children,
  onSubmit,
  formType
}: {
  title: string;
  steps: string[];
  children: React.ReactNode;
  onSubmit: (e?: React.FormEvent) => Promise<void>;
  formType: 'consultation' | 'installation';
}) => {
  return (
    <Container className="min-h-screen flex flex-col items-center gap-8 p-2 sm:p-8">
      <Typography variant="h1" className="text-center my-8">
        {title}
      </Typography>

      <StepNavigationContainer
        steps={steps}
        onSubmit={onSubmit}
        formType={formType}
      >
        {children}
      </StepNavigationContainer>
    </Container>
  );
};

