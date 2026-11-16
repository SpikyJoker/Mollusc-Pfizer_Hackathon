import { cn } from '@/lib/utils';
import React, { useState, useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import axios from 'axios';
import { Container } from '@/components/ui/container';
import { AccountData } from '@/types/account';
import { CustomerTicket, TicketStatus, TicketCategory, TicketPriority } from '@/types/customer-ticket';
// Import the new ticket modal components
import { ViewTicketModal, CreateTicketModal } from '@/components/ui/ticket-modal';
// Import mock customer tickets data
import mockCustomerTickets from '@/assets/customer_tickets.json';
// Import reusable components
import { GenericCardList } from '@/components/ui/generic-card-list';
import { PropertyModal } from '@/components/ui/property-modal';
import { Property } from '@/types/property';
import { BookingModal } from '@/components/ui/booking-modal';
import { Installation } from '@/types/installation';
import { Consultation } from '@/types/consultation';
import {MeterReading} from '@/types/meter-reading';
import { NewsletterSettingsModal, NewsletterSettings } from '@/components/ui/newsletter-settings-modal';
import EnergyUsageChart from '@/components/ui/energy-usage-chart';
import { useNavigate } from 'react-router-dom';
// Import the theme utilities
import { getTheme, setTheme } from '@/theme';
import { useSonner, toast } from 'sonner';


interface AccountContentCardProps {
    variant?: 'account-overview' | 'properties' | 'calculator' | 'bookings' |  'help-and-support' | 'settings'; // renmoved the | 'newsletter' 
    className?: string;
    accountData?: AccountData | null;
}

const extractMeterReadingsFromAccount = (accountData: AccountData): MeterReading[] => {
    if (!accountData.energy_calculations || accountData.energy_calculations.length === 0) {
        return [];
    }
    
    // Process all energy calculations, not just the latest one
    const allReadings: MeterReading[] = [];
    
    // Go through each calculation and extract meter readings
    accountData.energy_calculations.forEach(calculation => {
        if (!calculation.meter_readings) {
            return;
        }
        
        try {
            const readings = typeof calculation.meter_readings === 'string' 
                ? JSON.parse(calculation.meter_readings) 
                : calculation.meter_readings;
                
            // Extract readings array from the JSON structure
            const readingsArray = Array.isArray(readings) ? readings : (readings.readings || []);
            
            // Process each reading and add it to our collection
            readingsArray.forEach((reading: any, index: number) => {
                allReadings.push({
                    calculation_id: `${calculation.calculation_id}_${index}`,
                    reading_id: `${reading.reading_id || index}`,
                    date: reading.date,
                    time: reading.time || undefined,
                    reading: parseFloat(reading.reading)
                });
            });
        } catch (error) {
            // Error parsing meter readings
        }
    });
    
    // Sort all readings chronologically
    allReadings.sort((a, b) => {
        const dateA = new Date(typeof a.date === 'string' ? a.date : a.date);
        const dateB = new Date(typeof b.date === 'string' ? b.date : b.date);
        
        if (a.time && b.time) {
            const fullDateA = new Date(typeof a.date === 'string' ? a.date + ' ' + a.time : a.date);
            const fullDateB = new Date(typeof b.date === 'string' ? b.date + ' ' + b.time : b.date);
            return fullDateA.getTime() - fullDateB.getTime();
        }
        
        return dateA.getTime() - dateB.getTime();
    });
    
    return allReadings;
};

/**
 * Calculates consumption values from cumulative meter readings.
 * Instead of using raw cumulative meter values, this converts them to actual consumption
 * between readings which gives a more accurate view of energy usage over time.
 */
const calculateConsumptionFromReadings = (readings: MeterReading[]): MeterReading[] => {
    if (!readings || readings.length <= 1) {
        return readings;
    }

    // Sort readings chronologically
    const sortedReadings = [...readings].sort((a, b) => {
        const dateA = new Date(typeof a.date === 'string' ? a.date : a.date);
        const dateB = new Date(typeof a.date === 'string' ? a.date : a.date);
        
        if (a.time && b.time) {
            const fullDateA = new Date(typeof a.date === 'string' ? a.date + ' ' + a.time : a.date);
            const fullDateB = new Date(typeof b.date === 'string' ? b.date + ' ' + b.time : b.date);
            return fullDateA.getTime() - fullDateB.getTime();
        }
        
        return dateA.getTime() - dateB.getTime();
    });

    // Calculate consumption between consecutive readings
    const consumptionData: MeterReading[] = [];
    
    for (let i = 1; i < sortedReadings.length; i++) {
        const previousReading = sortedReadings[i-1];
        const currentReading = sortedReadings[i];
        
        // Calculate dates
        const startDate = new Date(typeof previousReading.date === 'string' ? previousReading.date : previousReading.date);
        const endDate = new Date(typeof currentReading.date === 'string' ? currentReading.date : currentReading.date);
        
        // Calculate days between readings
        const daysElapsed = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
        
        // Calculate consumption (difference between the cumulative readings)
        const consumption = currentReading.reading - previousReading.reading;
        
        // Only add valid consumption data (positive consumption and valid date range)
        if (consumption > 0 && daysElapsed > 0) {
            consumptionData.push({
                reading_id: currentReading.reading_id,
                calculation_id: currentReading.calculation_id,
                date: currentReading.date,
                time: currentReading.time,
                reading: consumption // Use the difference (actual consumption) rather than cumulative value
            });
        }
    }
    
    return consumptionData;
};

const AccountContentCard: React.FC<AccountContentCardProps & React.HTMLAttributes<HTMLDivElement>> = ({ 
    variant = 'account-overview', 
    className, 
    accountData,
    ...props 
}) => {
    const navigate = useNavigate();
    const [isEditing, setIsEditing] = useState(false);
    const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
    const [editedUserData, setEditedUserData] = useState({
        first_name: '',
        last_name: '',
        email: '',
        phone_number: ''
    });
    
    // Property management state
    const [showPropertyModal, setShowPropertyModal] = useState(false);
    const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
    const [isSubmittingProperty, setIsSubmittingProperty] = useState(false);
    const [propertyError, setPropertyError] = useState<string>('');
    const [searchPropertyQuery, setSearchPropertyQuery] = useState<string>('');
    
    // Booking management state
    const [showBookingModal, setShowBookingModal] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState<Installation | Consultation | null>(null);
    const [selectedBookingType, setSelectedBookingType] = useState<'installation' | 'consultation'>('installation');
    const [bookingError, setBookingError] = useState<string>('');
    const [isSavingNotes, setIsSavingNotes] = useState(false);
    const [bookingFilter, setBookingFilter] = useState<'all' | 'installations' | 'consultations'>('all');
    
    // Newsletter management state
    const [showNewsletterModal, setShowNewsletterModal] = useState(false);
    const [isSubmittingNewsletter, setIsSubmittingNewsletter] = useState(false);
    const [newsletterError, setNewsletterError] = useState<string>('');
    const [newsletterSuccess, setNewsletterSuccess] = useState<string>('');
    
    // Caclulator state
    const [chartType, setChartType] = useState<'daily' | 'hourly' | 'over time'>('daily');

    // Settings state
    const [darkMode, setDarkMode] = useState<boolean>(() => {
        return getTheme() === "dark";
    });
    const [cookiesEnabled, setCookiesEnabled] = useState(true);
    const [showDeleteVerification, setShowDeleteVerification] = useState(false);
    const [verificationCode, setVerificationCode] = useState('');
    const [verificationError, setVerificationError] = useState('');
    const [verificationSent, setVerificationSent] = useState(false);

    // Ticket management state
    const [displayCount, setDisplayCount] = useState(5);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedStatuses, setSelectedStatuses] = useState<TicketStatus[]>([]);
    const [selectedTicket, setSelectedTicket] = useState<CustomerTicket | null>(null);
    const [showTicketModal, setShowTicketModal] = useState(false);
    const [showResolveConfirmation, setShowResolveConfirmation] = useState(false);
    const [showMobileFilters, setShowMobileFilters] = useState(false);
    const [showCreateTicketModal, setShowCreateTicketModal] = useState(false);
    const [newTicket, setNewTicket] = useState({
        category: TicketCategory.Technical,
        subject: '',
        description: '',
        priority: TicketPriority.Medium
    });
    const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
    const [ticketSubmitError, setTicketSubmitError] = useState('');
    
    const useMockedTickets = false;
    React.useEffect(() => {
        if (accountData?.user) {
            setEditedUserData({
                first_name: accountData.user.first_name || '',
                last_name: accountData.user.last_name || '',
                email: accountData.user.email || '',
                phone_number: accountData.user.phone_number || ''
            });
        }
    }, [accountData]);
    
    const handleEditClick = () => {
        setIsEditing(true);
    };
    
    const handleCancelEdit = () => {
        setIsEditing(false);
        if (accountData?.user) {
            setEditedUserData({
                first_name: accountData.user.first_name || '',
                last_name: accountData.user.last_name || '',
                email: accountData.user.email || '',
                phone_number: accountData.user.phone_number || ''
            });
        }
    };

    accountData?.installations?.forEach((installation) => {
        accountData.properties?.forEach((property) => {
            if (property.property_id === installation.property_id) {
                installation.property = {
                ...installation.property,
                address_line1: property.address_line1 || '',
                address_line2: property.address_line2 || '',
                city: property.city || '',
                postcode: property.postcode || ''
                };
            }
        });
    });
    accountData?.consultations?.forEach((consultation) => {
        accountData.properties?.forEach((property) => {
            if (property.property_id === consultation.property_id) {
                consultation.property = {
                ...consultation.property,
                address_line1: property.address_line1 || '',
                address_line2: property.address_line2 || '',
                city: property.city || '',
                postcode: property.postcode || ''
                };
            }
        });
    });
    
    const handleSaveChanges = async () => {
        if (!accountData?.user?.user_id) {
            alert('Unable to save changes: User ID not found.');
            return;
        }
        const ukPhoneRegex = /^(?:(?:\(?(?:0(?:0|11)\)?[\s-]?\(?|\+)44\)?[\s-]?(?:\(?0\)?[\s-]?)?)|(?:\(?0))(?:(?:\d{5}\)?[\s-]?\d{4,5})|(?:\d{4}\)?[\s-]?(?:\d{5}|\d{3}[\s-]?\d{3}))|(?:\d{3}\)?[\s-]?\d{3}[\s-]?\d{3,4})|(?:\d{2}\)?[\s-]?\d{4}[\s-]?\d{4}))(?:[\s-]?(?:x|ext\.?|\#)\d{3,4})?$/;
        
        if (!ukPhoneRegex.test(editedUserData.phone_number)) {
            console.log("Invalid phone number format");
            toast.error("Please enter a valid UK phone number", {
                description: "Invalid phone number format",
                duration: 5000,
                position: "top-center",
            });
            return;
        }

        try {
            // Show loading state
            const loadingToast = toast.loading(
                "Please wait while your profile is updated.",
                { description: "Saving changes..." }
            );
            
            // Make API call to update user profile
            const response = await axios.put(`http://localhost:8000/users/edit/${accountData.user.user_id}`, {
                first_name: editedUserData.first_name,
                last_name: editedUserData.last_name,
                email: editedUserData.email,
                phone_number: editedUserData.phone_number
            });
            
            // Dismiss loading toast
            toast.dismiss(loadingToast);
            
            if (response.status === 200) {
                // Update was successful
                toast.success(
                    "Your profile has been updated successfully.",
                    { description: "Changes saved" }
                );
                
                // Exit editing mode
                setIsEditing(false);
                
                // Update local account data to reflect changes
                if (accountData && accountData.user) {
                    accountData.user.first_name = editedUserData.first_name;
                    accountData.user.last_name = editedUserData.last_name;
                    accountData.user.email = editedUserData.email;
                    accountData.user.phone_number = editedUserData.phone_number;
                }
            } else {
                // Handle unexpected status codes
                throw new Error(`Unexpected response status: ${response.status}`);
            }
        } catch (error) {
            console.error("Error saving profile changes:", error);
            
            let errorMessage = "Failed to save changes. Please try again.";
            if (axios.isAxiosError(error) && error.response) {
                // Extract error message from API response if available
                errorMessage = error.response.data?.detail || errorMessage;
            }
            

            toast.error(
                errorMessage,
                { description: "Failed to save changes" }
            );
        }
    };
    
    const handleDeleteAccount = () => {
        setShowDeleteConfirmation(true);
    };
    
    const confirmDeleteAccount = () => {
        // Here you would call an API to delete the account
        setShowDeleteConfirmation(false);
    };
    
    const cancelDeleteAccount = () => {
        setShowDeleteConfirmation(false);
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setEditedUserData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    
    
    // Ticket management functions
    const handleLoadMoreTickets = () => {
        setDisplayCount(prev => prev + 5);
    };
    
    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
    };
    
    const toggleMobileFilters = () => {
        setShowMobileFilters(prev => !prev);
    };
    
    const toggleStatusFilter = (status: TicketStatus) => {
        setSelectedStatuses(prev => {
            if (prev.includes(status)) {
                return prev.filter(s => s !== status);
            } else {
                return [...prev, status];
            }
        });
    };
    
    const handleOpenTicketModal = (ticket: CustomerTicket) => {
        setSelectedTicket(ticket);
        setShowTicketModal(true);
    };
    
    const handleCloseTicketModal = () => {
        setShowTicketModal(false);
        setSelectedTicket(null);
        setShowResolveConfirmation(false); // Also clear any confirmation dialogs
    };
    
    const initiateResolveTicket = () => {
        setShowResolveConfirmation(true);
    };
    
    const confirmResolveTicket = async () => {
        if (!selectedTicket) return;
        
        try {
            const response = await axios.put(`http://localhost:8000/tickets/${selectedTicket.ticket_id}`, {
                status: 'resolved'
            });
            
            // Close dialogs
            setShowResolveConfirmation(false);
            handleCloseTicketModal();
            
            // Refresh the page to show updated tickets
            window.location.reload();
        } catch (error) {
            alert('Failed to update ticket status. Please try again.');
        }
    };
    
    const cancelResolveTicket = () => {
        setShowResolveConfirmation(false);
    };
    
    // New ticket creation functions
    const handleOpenCreateTicketModal = () => {
        setShowCreateTicketModal(true);
    };
    
    const handleCloseCreateTicketModal = () => {
        setShowCreateTicketModal(false);
        // Reset the form
        setNewTicket({
            category: TicketCategory.Technical,
            subject: '',
            description: '',
            priority: TicketPriority.Medium
        });
        setTicketSubmitError('');
    };
    
    const handleNewTicketChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setNewTicket(prev => ({
            ...prev,
            [name]: value
        }));
    };
    
    const handleSubmitNewTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!newTicket.subject.trim()) {
            setTicketSubmitError('Please enter a subject for your ticket.');
            return;
        }
        
        if (!newTicket.description.trim()) {
            setTicketSubmitError('Please enter a description for your ticket.');
            return;
        }
        
        setIsSubmittingTicket(true);
        setTicketSubmitError('');
        
        try {
            if (!accountData?.user?.user_id) {
                throw new Error('User ID not found');
            }
            
            const response = await axios.post('http://localhost:8000/tickets/', {
                user_id: accountData.user.user_id,
                category: newTicket.category,
                subject: newTicket.subject,
                description: newTicket.description,
                priority: newTicket.priority
            });
            
            // If we're here, the ticket was created successfully
            
            // Refresh tickets data - in a real app, you'd update the tickets state
            // For now, we'll just close the modal and simulate a refresh by reloading the page
            handleCloseCreateTicketModal();
            window.location.reload();
        } catch (error) {
            setTicketSubmitError('An error occurred while creating your ticket. Please try again.');
        } finally {
            setIsSubmittingTicket(false);
        }
    };
    
    const filterTickets = (tickets: CustomerTicket[]): CustomerTicket[] => {
        return tickets.filter(ticket => {
            // Filter by status if any statuses are selected
            const statusMatch = selectedStatuses.length === 0 || selectedStatuses.includes(ticket.status as TicketStatus);
            
            // Filter by search query
            const searchMatch = searchQuery === '' || 
                ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) || 
                ticket.description.toLowerCase().includes(searchQuery.toLowerCase());
                
            return statusMatch && searchMatch;
        });
    };

    // Property management functions
    const handleOpenPropertyModal = (property: Property | null = null) => {
        setSelectedProperty(property);
        setShowPropertyModal(true);
        setPropertyError('');
    };
    
    const handleClosePropertyModal = () => {
        setShowPropertyModal(false);
        setSelectedProperty(null);
    };
    
    const handleSubmitProperty = async (property: Partial<Property>) => {
        setIsSubmittingProperty(true);
        setPropertyError('');
        
        try {
            if (!accountData?.user?.user_id) {
                throw new Error('User ID not found');
            }
            
            let response;
            if (selectedProperty) {
                // Update existing property
                response = await axios.put(
                    `http://localhost:8000/properties/${selectedProperty.property_id}`, 
                    { ...property, user_id: accountData.user.user_id }
                );
            } else {
                // Create new property
                response = await axios.post(
                    'http://localhost:8000/properties/', 
                    { ...property, user_id: accountData.user.user_id }
                );
            }
            
            // Close modal and refresh data
            handleClosePropertyModal();
            window.location.reload();
        } catch (error) {
            setPropertyError('An error occurred while saving the property. Please try again.');
        } finally {
            setIsSubmittingProperty(false);
        }
    };
    
    const filterProperties = (properties: Property[]): Property[] => {
        if (!searchPropertyQuery || !properties) return properties || [];
        
        return properties.filter(property => 
            property.address_line1.toLowerCase().includes(searchPropertyQuery.toLowerCase()) ||
            (property.address_line2 && property.address_line2.toLowerCase().includes(searchPropertyQuery.toLowerCase())) ||
            property.city.toLowerCase().includes(searchPropertyQuery.toLowerCase()) ||
            property.postcode.toLowerCase().includes(searchPropertyQuery.toLowerCase())
        );
    };
    

   if(!accountData){
        return (
            <div className={cn("account-content-card w-full border-1 border-accent p-2 sm:p-8 rounded-lg", className)} {...props}>
                <Typography variant="h4">You must login to access this page</Typography>
                <Button variant="default" onClick={() => navigate("/login")}>
                    Go to Login
                </Button>
                <Typography variant="p" className="mt-2">
                    If you don't have an account, please register.
                </Typography>
                <Button variant="outline" onClick={() => navigate("/register")}>
                    Register
                </Button>
            </div>
        );
    }
    return (
        <div className={cn("account-content-card w-full border-1 border-accent p-2 sm:p-8 rounded-lg", className)} {...props}>
            {variant === 'account-overview' && (
                <>
                    <Typography variant="h3" className="mb-6">Account Overview</Typography>
                    
                    {showDeleteConfirmation && (
                        <Alert
                            variant="error"
                            className="mb-4"
                            title="Confirm Account Deletion"
                            description="Are you sure you want to delete your account? This action cannot be undone."
                        >
                            <div className="flex justify-end gap-2 mt-4">
                                <Button variant="outline" onClick={cancelDeleteAccount}>Cancel</Button>
                                <Button variant="destructive" onClick={confirmDeleteAccount}>Delete</Button>
                            </div>
                        </Alert>
                    )}
                    
                    <div className='account-content-card__details'> 
                        <div id="account_overview" className="account-content-card_details flex flex-col w-fit gap-4">
                            {/* First Name field */}
                            <div className="flex items-center gap-2">
                                <label className="account-content-card__label text-gray-700 dark:text-gray-300 whitespace-nowrap w-fit">First Name:</label>
                                {isEditing ? (
                                    <Input
                                        type="text"
                                        name="first_name"
                                        value={editedUserData.first_name}
                                        onChange={handleInputChange}
                                        className="min-w-[240px]"
                                    />
                                ) : (
                                    <Typography variant="h6" className="account-content-card__value font-medium">
                                        {accountData.user?.first_name || "—"}
                                    </Typography>
                                )}
                            </div>
                            
                            {/* Last Name field */}
                            <div className="flex items-center gap-2">
                                <label className="account-content-card__label text-gray-700 dark:text-gray-300 whitespace-nowrap w-fit">Last Name:</label>
                                {isEditing ? (
                                    <Input
                                        type="text"
                                        name="last_name"
                                        value={editedUserData.last_name}
                                        onChange={handleInputChange}
                                        className="min-w-[240px]"
                                    />
                                ) : (
                                    <Typography variant="h6" className="account-content-card__value font-medium">
                                        {accountData.user?.last_name || "—"}
                                    </Typography>
                                )}
                            </div>
                            
                            {/* Email field */}
                            <div className="flex items-center gap-2">
                                <label className="account-content-card__label text-gray-700 dark:text-gray-300 whitespace-nowrap w-fit">Email:</label>
                                {isEditing ? (
                                    <Input
                                        type="email"
                                        name="email"
                                        value={editedUserData.email}
                                        onChange={handleInputChange}
                                        className="min-w-[240px]"
                                    />
                                ) : (
                                    <Typography variant="h6" className="account-content-card__value font-medium">
                                        {accountData.user?.email || "—"}
                                    </Typography>
                                )}
                            </div>
                            
                            {/* phone_number field */}
                            <div className="flex items-center gap-2">
                                <label className="account-content-card__label text-gray-700 dark:text-gray-300 whitespace-nowrap w-fit">Phone:</label>
                                {isEditing ? (
                                    <Input
                                        type="tel"
                                        name="phone_number"
                                        value={editedUserData.phone_number}
                                        onChange={handleInputChange}
                                        className="min-w-[240px]"
                                    />
                                ) : (
                                    <Typography variant="h6" className="account-content-card__value font-medium">
                                        {accountData.user?.phone_number || "—"}
                                    </Typography>
                                )}
                            </div>
                        </div>
                    </div>
                    
                    <div className="account-content-card__actions flex justify-end mt-8 gap-4">
                        {isEditing ? (
                            <>
                                <Button variant="outline" onClick={handleCancelEdit}>
                                    Cancel
                                </Button>
                                <Button variant="default" onClick={handleSaveChanges}>
                                    Save Changes
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button variant="outline" onClick={handleEditClick}>
                                    Edit Profile
                                </Button>
                                <Button variant="destructive" onClick={handleDeleteAccount}>
                                    Delete Account
                                </Button>
                            </>
                        )}
                    </div>
                </>
            )}
            {variant === 'properties' && (
                <>
                    <Typography variant="h3" className="mb-6">My Properties</Typography>
                    <GenericCardList
                        items={filterProperties(accountData.properties || [])}
                        title="Properties"
                        onCreateNew={() => handleOpenPropertyModal(null)}
                        onItemClick={(property: Property) => handleOpenPropertyModal(property)}
                        createButtonText="Add a new property"
                        renderItem={(property: Property) => (
                            <div className="flex flex-col">
                                <Typography variant="h4">{property.address_line1}</Typography>
                                {property.address_line2 && <Typography variant="p">{property.address_line2}</Typography>}
                                <Typography variant="p">{property.city}, {property.postcode}</Typography>
                                <div className="flex justify-between items-center mt-2">
                                    <Typography variant="p">Type: {property.property_type}</Typography>
                                    {property.roof_profile && (
                                        <span className="px-2 py-1 rounded-md bg-gray-100 text-xs">
                                            Roof: {property.roof_profile}
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                        searchPlaceholder="Search properties..."
                        searchValue={searchPropertyQuery}
                        onSearchChange={(value) => setSearchPropertyQuery(value)}
                        emptyMessage="No properties registered yet."
                    />
                    
                    {/* Property Modal for Add/Edit */}
                    {showPropertyModal && (
                        <PropertyModal
                            isOpen={showPropertyModal}
                            onClose={handleClosePropertyModal}
                            onSubmit={handleSubmitProperty}
                            isSubmitting={isSubmittingProperty}
                            initialProperty={selectedProperty || undefined}
                            submitError={propertyError}
                        />
                    )}
                </>
            )}
            {variant === 'calculator' && (
                <>
                    <Typography variant="h3" className="mb-6">Energy Usage Summary</Typography>
                    
                    <div className="space-y-8">
                        {/* Energy Usage Chart */}
                        <div>
                            <Typography variant="h5" className="mb-4">Your Energy Usage</Typography>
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
                                              meterReadings={extractMeterReadingsFromAccount(accountData)}
                                              chartType={chartType}
                                              showTrendline={chartType === 'over time'}
                                              height="100%"
                                              title="Energy Usage Analysis (kWh)"
                                            />
                                          </div>
                                        </div>
                        </div>
                        
                        {/* Energy Saving Recommendations */}
                        <div>
                            <Typography variant="h5" className="mb-4">Energy Saving Recommendations</Typography>
                            <div className="space-y-4">
                                <div className="border p-4 rounded-lg bg-green-50 dark:bg-transparent dark:border-green-50">
                                    <Typography variant="h6">Switch to LED Lighting</Typography>
                                    <Typography variant="p">
                                        Energy usage is significantly reduced by switching to LED lighting. This can save you up to 80% on your lighting costs.
                                    </Typography>
                                </div>
                                
                                <div className="border p-4 rounded-lg bg-green-50 dark:bg-transparent dark:border-green-50">
                                    <Typography variant="h6">Installations</Typography>
                                    <Typography variant="p">
                                        You can significantly reduce daytime energy spending with a solar panel installation. Additionally, with a solar battery this can be spread throughout the day. 
                                    </Typography>
                                    <Button 
                                        variant="outline" 
                                        className="mt-3"
                                        onClick={() => navigate("/bookings/installations")}
                                    >
                                        Book Installation Assessment
                                    </Button>
                                </div>
                                <div className="border p-4 rounded-lg bg-green-50 dark:bg-transparent dark:border-green-50">
                                    <Typography variant="h6">Consultations</Typography>
                                    <Typography variant="p">
                                        With our on site consultations we can help you reap the maximum benefit that sustainable tech can bring to your home. Our experts have an array of experience and can find places to improve you would never have thought of.
                                    </Typography>
                                    <Button 
                                        variant="outline" 
                                        className="mt-3"
                                        onClick={() => navigate("/bookings/installations")}
                                    >
                                        Book a consultation
                                    </Button>
                                </div>
                            </div>
                        </div>
                        
                        {/* Add More Data Section */}
                        <div className="border-t pt-4 mt-8">
                            <Typography variant="h5" className="mb-2">Add More Data</Typography>
                            <Typography variant="p" className="text-gray-600 dark:text-gray-300 mb-4">
                                Enter your energy meter readings to get more accurate recommendations and track your usage over time.
                            </Typography>
                            <Button
                                onClick={() => navigate("/calculators/energy-usage")}
                            >
                                Add Meter Reading
                            </Button>
                        </div>
                    </div>
                </>
            )}
            {variant === 'bookings' && (
                <>
                    <Typography variant="h3" className="mb-6">My Bookings</Typography>
                    
                    <div className="space-y-6">
                        {/* Booking Filter Tabs */}
                        <div className="flex flex-wrap gap-2">
                            <Button 
                                variant={bookingFilter === 'all' ? "default" : "outline"} 
                                onClick={() => setBookingFilter('all')}
                            >
                                All Bookings
                            </Button>
                            <Button 
                                variant={bookingFilter === 'installations' ? "default" : "outline"} 
                                onClick={() => setBookingFilter('installations')}
                            >
                                Installations
                            </Button>
                            <Button 
                                variant={bookingFilter === 'consultations' ? "default" : "outline"} 
                                onClick={() => setBookingFilter('consultations')}
                            >
                                Consultations
                            </Button>
                        </div>
                        
                        {/* Installation Bookings - shown if filter is 'all' or 'installations' */}
                        {(bookingFilter === 'all' || bookingFilter === 'installations') && (
                            <div className="mb-8">
                                <Typography variant="h5" className="mb-4">Installation Bookings</Typography>
                                
                                {accountData.installations?.length ? (
                                    <div className="grid gap-4">
                                        {accountData.installations.map((booking: Installation, index: number) => (
                                            <div 
                                                key={booking.installation_id || index} 
                                                className="border rounded-lg p-4 cursor-pointer hover:border-primary-2 transition-colors"
                                                onClick={() => {
                                                    setSelectedBooking(booking);
                                                    setSelectedBookingType('installation');
                                                    setShowBookingModal(true);
                                                }}
                                            >
                                                <div className="flex flex-col sm:flex-row justify-between">
                                                    <div>
                                                        <Typography variant="p" className="text-sm text-gray-600 dark:text-gray-300">
                                                            {new Date(booking.installation_date).toLocaleDateString(undefined, {
                                                                year: 'numeric',
                                                                month: 'long',
                                                                day: 'numeric'
                                                            })}
                                                        </Typography>
                                                    </div>
                                                    
                                                    <span className={`px-2 py-1 h-fit rounded-full text-xs font-medium ${
                                                        booking.status === 'scheduled' ? 'bg-blue-100 text-blue-800' :
                                                        booking.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                                                        booking.status === 'completed' ? 'bg-green-100 text-green-800' :
                                                        'bg-gray-100 text-gray-800'
                                                    }`}>
                                                        {booking.status.charAt(0).toUpperCase() + booking.status.slice(1).replace('_', ' ')}
                                                    </span>
                                                </div>
                                                
                                                {booking.property && (
                                                    <div className="mt-2 text-sm">
                                                        <strong>Location:</strong> {booking.property.address_line1}, {booking.property.city}
                                                    </div>
                                                )}
                                                
                                                {booking.customer_notes && (
                                                    <div className="mt-2 p-2 bg-gray-50 rounded border text-sm">
                                                        <strong>Notes:</strong> {booking.customer_notes?.substring(0, 50)}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center p-6 border rounded-lg bg-gray-50 dark:bg-transparent">
                                        <Typography variant="p" className="text-gray-500 dark:text-gray-400">No installation bookings found.</Typography>
                                        <Button
                                            variant="outline"
                                            className="mt-4"
                                            onClick={() => navigate("/bookings/installations")}
                                        >
                                            Book an Installation
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* Consultation Bookings - shown if filter is 'all' or 'consultations' */}
                        {(bookingFilter === 'all' || bookingFilter === 'consultations') && (
                            <div>
                                <Typography variant="h5" className="mb-4">Consultation Bookings</Typography>
                                
                                {accountData.consultations?.length ? (
                                    <div className="grid gap-4">
                                        {accountData.consultations.map((booking: Consultation, index: number) => (
                                            <div 
                                                key={booking.consultation_id || index} 
                                                className="border rounded-lg p-4 cursor-pointer hover:border-primary-2 transition-colors"
                                                onClick={() => {
                                                    setSelectedBooking(booking);
                                                    setSelectedBookingType('consultation');
                                                    setShowBookingModal(true);
                                                }}
                                            >
                                                <div className="flex flex-col sm:flex-row justify-between">
                                                    <div>
                                                        <Typography variant="p" className="text-sm text-gray-600 dark:text-gray-300">
                                                            {new Date(booking.consultation_date).toLocaleDateString(undefined, {
                                                                year: 'numeric',
                                                                month: 'long',
                                                                day: 'numeric',
                                                                hour: 'numeric',
                                                                minute: 'numeric'
                                                            })}
                                                        </Typography>
                                                    </div>
                                                    
                                                    <span className={`px-2 py-1 h-fit rounded-full text-xs font-medium ${
                                                        booking.status === 'scheduled' ? 'bg-blue-100 text-blue-800' :
                                                        booking.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                                                        booking.status === 'completed' ? 'bg-green-100 text-green-800' :
                                                        'bg-gray-100 text-gray-800'
                                                    }`}>
                                                        {booking.status.charAt(0).toUpperCase() + booking.status.slice(1).replace('_', ' ')}
                                                    </span>
                                                </div>
                                                
                                                {booking.property && (
                                                    <div className="mt-2 text-sm">
                                                        <strong>Location:</strong> {booking.property.address_line1}, {booking.property.city}
                                                    </div>
                                                )}
                                                
                                                {booking.customer_notes && (
                                                    <div className="mt-2 p-2 bg-gray-50 rounded border text-sm">
                                                        <strong>Notes:</strong> {booking.customer_notes?.substring(0, 50)}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center p-6 border rounded-lg bg-gray-50 dark:bg-transparent">
                                        <Typography variant="p" className="text-gray-500 dark:text-gray-400">No consultation bookings found.</Typography>
                                        <Button
                                            variant="outline"
                                            className="mt-4"
                                            onClick={() => navigate("/bookings/consultations")}
                                        >
                                            Book a Consultation
                                        </Button>
                                    </div>
                                )}
                            </div>
                        )}
                        
                        {/* New Booking CTA */}
                        <div className="border-t pt-6 mt-4">
                            <Typography variant="h5" className="mb-3">Make a New Booking</Typography>
                            <div className="flex flex-wrap gap-3">
                                <Button 
                                    variant="default" 
                                    onClick={() => navigate("/bookings/installations")}
                                >
                                    Book Installation
                                </Button>
                                <Button 
                                    variant="outline" 
                                    onClick={() => navigate("/bookings/consultations")}
                                >
                                    Book Consultation
                                </Button>
                            </div>
                        </div>
                    </div>
                    
                    {/* Booking Detail Modal */}
                    {showBookingModal && selectedBooking && (
                        <BookingModal
                            isOpen={showBookingModal}
                            onClose={() => setShowBookingModal(false)}
                            booking={selectedBooking}
                            bookingType={selectedBookingType}
                            onSaveNotes={(notes) => {
                                setIsSavingNotes(true);
                                // In a real app, this would be an API call
                                setTimeout(() => {
                                    setIsSavingNotes(false);
                                    setShowBookingModal(false);
                                    // Refresh page to show updated notes
                                    window.location.reload();
                                }, 1000);
                            }}
                            onRequestReschedule={() => {
                                // Create a support ticket for rescheduling
                                setShowBookingModal(false);
                                // Set up ticket data for rescheduling
                                setNewTicket({
                                    category: TicketCategory.Booking,
                                    subject: `Reschedule Request for ${selectedBookingType.charAt(0).toUpperCase() + selectedBookingType.slice(1)} #${
                                        selectedBookingType === 'installation' 
                                            ? (selectedBooking as Installation).installation_id
                                            : (selectedBooking as Consultation).consultation_id
                                    }`,
                                    description: `I would like to request a reschedule for my ${selectedBookingType} currently scheduled for ${
                                        new Date(
                                            selectedBookingType === 'installation' 
                                                ? (selectedBooking as Installation).installation_date
                                                : (selectedBooking as Consultation).consultation_date
                                        ).toLocaleDateString(undefined, {
                                            year: 'numeric',
                                            month: 'long',
                                            day: 'numeric',
                                            hour: 'numeric',
                                            minute: 'numeric'
                                        })
                                    }.`,
                                    priority: TicketPriority.Medium
                                });
                                // Open create ticket modal
                                setShowCreateTicketModal(true);
                            }}
                            isSaving={isSavingNotes}
                            errorMessage={bookingError}
                        />
                    )}
                </>
            )}
            {variant === 'help-and-support' && (
                <>
                    <Typography variant="h3" className="mb-6">Help and Support</Typography>
                    <Container className="flex flex-col items-start w-full">
                        {(() => {
                            // Determine which data source to use
                            const ticketsData: CustomerTicket[] = useMockedTickets 
                                ? (mockCustomerTickets as CustomerTicket[])
                                : (accountData?.customer_tickets || []);
                            
                            return (
                                <div className="space-y-4 w-full">
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                                        <Typography variant="h5">Your Tickets</Typography>
                                        <Input 
                                            type="text" 
                                            placeholder="Search tickets..." 
                                            value={searchQuery} 
                                            onChange={handleSearchChange} 
                                            className="max-w-full sm:max-w-xs w-full"
                                        />
                                    </div>
                                    
                                    {/* Mobile Filter Toggle Button */}
                                    <div className="sm:hidden flex justify-between items-center">
                                        <Button 
                                            variant="outline" 
                                            onClick={toggleMobileFilters}
                                            className="flex items-center gap-1"
                                        >
                                            <span>{selectedStatuses.length > 0 ? `Filters (${selectedStatuses.length})` : 'Filters'}</span>
                                            <svg 
                                                xmlns="http://www.w3.org/2000/svg" 
                                                className={`h-4 w-4 transition-transform ${showMobileFilters ? 'rotate-180' : ''}`} 
                                                fill="none" 
                                                viewBox="0 0 24 24" 
                                                stroke="currentColor"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </Button>
                                        
                                        {selectedStatuses.length > 0 && (
                                            <Button 
                                                variant="ghost" 
                                                onClick={() => setSelectedStatuses([])}
                                                className="text-xs"
                                            >
                                                Clear All
                                            </Button>
                                        )}
                                    </div>
                                    
                                    {/* Mobile Filter Menu */}
                                    {showMobileFilters && (
                                        <div className="sm:hidden absolute p-2 border rounded-md bg-gray-50 w-fit">
                                            <Typography variant="smallText" className="mb-2 font-medium">Filter by status:</Typography>
                                            <div className="flex flex-col flex-wrap gap-2 w-fit">
                                                {Object.values(TicketStatus).map((status) => (
                                                    <Button 
                                                        key={status}
                                                        size="sm" 
                                                        variant={selectedStatuses.includes(status) ? "default" : "outline"} 
                                                        onClick={() => toggleStatusFilter(status)}
                                                        className="text-xs"
                                                    >
                                                        {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                                                    </Button>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    
                                    {/* Desktop Filter Buttons */}
                                    <div className="hidden sm:flex flex-wrap gap-2">
                                        {Object.values(TicketStatus).map((status) => (
                                            <Button 
                                                key={status} 
                                                variant={selectedStatuses.includes(status) ? "default" : "outline"} 
                                                onClick={() => toggleStatusFilter(status)}
                                                className="text-xs sm:text-sm"
                                            >
                                                {status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ')}
                                            </Button>
                                        ))}
                                        
                                        {selectedStatuses.length > 0 && (
                                            <Button 
                                                variant="ghost" 
                                                onClick={() => setSelectedStatuses([])}
                                            >
                                                Clear
                                            </Button>
                                        )}
                                    </div>
                                    
                                    {/* Display number of tickets shown */}
                                    <div className="text-xs text-gray-500 dark:text-gray-400">
                                        Showing {Math.min(displayCount, filterTickets(ticketsData).length)} of {filterTickets(ticketsData).length} tickets
                                    </div>
                                    
                                    {/* Tickets Display */}
                                    <div className="grid gap-3">
                                        {/* Create New Ticket Box - Always displayed at the top */}
                                        <div 
                                            className="border-dashed border-2 border-gray-300 dark:border-gray-600 rounded-lg p-3 cursor-pointer hover:border-primary-2 transition-all duration-200 flex items-center justify-center"
                                            onClick={handleOpenCreateTicketModal}
                                        >
                                            <div className="flex flex-col items-center gap-2">
                                                <svg 
                                                    xmlns="http://www.w3.org/2000/svg" 
                                                    className="h-6 w-6 text-gray-500 dark:text-gray-400" 
                                                    fill="none" 
                                                    viewBox="0 0 24 24" 
                                                    stroke="currentColor"
                                                >
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                                </svg>
                                                <Typography variant="h6" className="text-center text-gray-600 dark:text-gray-300">Create a new ticket</Typography>
                                            </div>
                                        </div>
                                        
                                        {/* Existing Tickets */}
                                        {filterTickets(ticketsData).slice(0, displayCount).map((ticket) => (
                                            <div 
                                                key={ticket.ticket_id} 
                                                className="border rounded-lg p-3 cursor-pointer hover:border-primary-2 transition-all duration-200"
                                                onClick={() => handleOpenTicketModal(ticket)}
                                            >
                                                <div className="flex justify-between items-start mb-2">
                                                    <Typography variant="h6" className="text-sm sm:text-base line-clamp-1">{ticket.subject}</Typography>
                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ml-2 ${
                                                        ticket.status === 'open' ? 'bg-blue-100 text-blue-800' :
                                                        ticket.status === 'in_progress' ? 'bg-yellow-100 text-yellow-800' :
                                                        ticket.status === 'resolved' ? 'bg-green-100 text-green-800' : 
                                                        'bg-gray-100 text-gray-800'
                                                    }`}>
                                                        {ticket.status === 'in_progress' ? 'In Progress' : 
                                                         ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
                                                    </span>
                                                </div>
                                                
                                                {/* On small screens, show less text */}
                                                <Typography variant="p" className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mb-2 line-clamp-2">
                                                    {ticket.description.length > 60 
                                                        ? `${ticket.description.substring(0, 60)}...` 
                                                        : ticket.description}
                                                </Typography>
                                                
                                                <div className="flex justify-between items-center text-xs text-gray-500 dark:text-gray-400">
                                                    <span className="hidden sm:inline">Ticket #{ticket.ticket_id}</span>
                                                    <span className="sm:hidden">#{ticket.ticket_id}</span>
                                                    <span>{new Date(ticket.created_at).toLocaleDateString()}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    
                                    {/* View More Button */}
                                    {filterTickets(ticketsData).length > displayCount && (
                                        <div className="text-center mt-4">
                                            <Button 
                                                variant="outline" 
                                                onClick={handleLoadMoreTickets} 
                                                className="w-full sm:w-auto"
                                            >
                                                View More Tickets
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </Container>
                </>
            )}
            {variant === 'settings' && (
                <>
                    <Typography variant="h3" className="mb-6">Account Settings</Typography>
                    
                    <div className="space-y-8">
                        {/* Theme Settings */}
                        <div>
                            <Typography variant="h5" className="mb-4">Display Preferences</Typography>
                            <div className="p-4 border rounded-lg">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <Typography variant="h6">Dark Mode</Typography>
                                        <Typography variant="p" className="text-gray-600 dark:text-gray-300">
                                            Enable dark mode for a better viewing experience in low light environments.
                                        </Typography>
                                    </div>
                                    <div className="flex items-center">
                                        <button 
                                            onClick={() => {
                                                const newTheme = darkMode ? "light" : "dark";
                                                setTheme(newTheme);
                                                setDarkMode(!darkMode);
                                            }}
                                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-2 focus-visible:ring-offset-2 ${darkMode ? 'bg-primary-2' : 'bg-gray-200'}`}
                                        >
                                            <span 
                                                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${darkMode ? 'translate-x-6' : 'translate-x-1'}`} 
                                            />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        {/* Cookie Preferences */}
                        <div>
                            <Typography variant="h5" className="mb-4">Privacy Settings</Typography>
                            <div className="p-4 border rounded-lg">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <Typography variant="h6">Cookie Preferences</Typography>
                                        <Typography variant="p" className="text-gray-600 dark:text-gray-300">
                                            Allow cookies to enhance your browsing experience and personalize content.
                                        </Typography>
                                    </div>
                                    <div className="flex items-center">
                                        <button 
                                            onClick={() => setCookiesEnabled(!cookiesEnabled)}
                                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-2 focus-visible:ring-offset-2 ${cookiesEnabled ? 'bg-primary-2' : 'bg-gray-200'}`}
                                        >
                                            <span 
                                                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${cookiesEnabled ? 'translate-x-6' : 'translate-x-1'}`} 
                                            />
                                        </button>
                                    </div>
                                </div>
                                
                                <Typography variant="smallText" className="text-gray-500 dark:text-gray-400">
                                    Some features may not work properly if cookies are disabled. We never share your data with third parties.
                                </Typography>
                            </div>
                        </div>
                        
                        {/* Password Change */}
                        <div>
                            <Typography variant="h5" className="mb-4">Security</Typography>
                            <div className="p-4 border rounded-lg">
                                <Typography variant="h6" className="mb-2">Password Management</Typography>
                                <Button variant="outline" onClick={() => alert('Password reset link would be sent in a real implementation')}>
                                    Change Password
                                </Button>
                            </div>
                        </div>
                        
                        {/* Account Deletion */}
                        <div className='flex flex-col items-start gap-4'>
                            <Typography variant="h5" className="mb-4">Account Management</Typography>
                            <Button 
                                variant="destructive" 
                                onClick={() => {
                                    // Clear local storage/session data
                                    localStorage.clear();
                                    sessionStorage.clear();
                                    // Redirect to login
                                    window.location.href = '/login';
                                }}
                            >
                                Sign Out
                            </Button>
                            <div className="p-4 border rounded-lg">
                                <Typography variant="h6" className="mb-2 text-red-600">Delete Account</Typography>
                                <Typography variant="p" className="text-gray-600 dark:text-gray-300 mb-4">
                                    Permanently delete your account and all associated data. This action cannot be undone.
                                </Typography>
                                
                                {!showDeleteVerification ? (
                                    <Button 
                                        variant="destructive" 
                                        onClick={() => {
                                            setShowDeleteVerification(true);
                                            setVerificationSent(true);
                                        }}
                                    >
                                        Request Account Deletion
                                    </Button>
                                ) : (
                                    <div className="space-y-4">
                                        {verificationError && (
                                            <Alert variant="error" className="mb-4">
                                                {verificationError}
                                            </Alert>
                                        )}
                                        
                                        {verificationSent && (
                                            <Alert variant="default" className="mb-4">
                                                A verification code has been sent to your email address. Please enter it below to confirm account deletion.
                                            </Alert>
                                        )}
                                        
                                        <div className="flex items-end gap-4">
                                            <div className="flex-1">
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Verification Code
                                                </label>
                                                <Input
                                                    type="text"
                                                    value={verificationCode}
                                                    onChange={(e) => setVerificationCode(e.target.value)}
                                                    placeholder="Enter the 6-digit code"
                                                    className="w-full"
                                                />
                                            </div>
                                            <Button 
                                                variant="destructive" 
                                                onClick={() => {
                                                    if (verificationCode === '123456') { // Mock verification code
                                                        // In a real app, this would delete the account
                                                        alert('Account has been deleted');
                                                        window.location.href = '/';
                                                    } else {
                                                        setVerificationError('Invalid verification code. Please try again.');
                                                    }
                                                }}
                                            >
                                                Confirm Deletion
                                            </Button>
                                        </div>
                                        
                                        <div className="text-right">
                                            <Button 
                                                variant="ghost" 
                                                onClick={() => {
                                                    setShowDeleteVerification(false);
                                                    setVerificationSent(false);
                                                    setVerificationCode('');
                                                    setVerificationError('');
                                                }}
                                            >
                                                Cancel
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
            
            {/* Ticket Modal */}
            {showTicketModal && selectedTicket && (
                <ViewTicketModal
                    ticket={selectedTicket}
                    isOpen={showTicketModal}
                    onClose={handleCloseTicketModal}
                    onResolve={initiateResolveTicket}
                    showResolveConfirmation={showResolveConfirmation}
                    onConfirmResolve={confirmResolveTicket}
                    onCancelResolve={cancelResolveTicket}
                />
            )}
            
            {/* Create Ticket Modal */}
            {showCreateTicketModal && (
                <CreateTicketModal
                    isOpen={showCreateTicketModal}
                    onClose={handleCloseCreateTicketModal}
                    ticketData={newTicket}
                    onChange={handleNewTicketChange}
                    onSubmit={handleSubmitNewTicket}
                    isSubmitting={isSubmittingTicket}
                    submitError={ticketSubmitError}
                />
            )}
        </div>
    );
};

export default AccountContentCard;
export type { AccountContentCardProps };

/**
variant === 'newsletter' && (
                <>
                    <Typography variant="h3" className="mb-6">Newsletter Preferences</Typography>
                    
                    <div className="space-y-8">
                        {/* Current Subscription Status
                        <div className="bg-gray-50 dark:border-gray-50 dark:bg-transparent border rounded-lg p-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <Typography variant="h5" className="mb-2">Your Subscription</Typography>
                                    <Typography variant="p" className="text-gray-600 dark:text-gray-300">
                                        {accountData.newsletter?.status === 'active' ? (
                                            <>You are currently subscribed to our newsletter.</>
                                        ) : (
                                            <>You are not currently subscribed to our newsletter.</>
                                        )}
                                    </Typography>
                                </div>
                                <div>
                                    {accountData.newsletter?.status === 'active' ? (
                                        <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm">Active</span>
                                    ) : (
                                        <span className="bg-gray-100 text-gray-800 px-3 py-1 rounded-full text-sm">Inactive</span>
                                    )}
                                </div>
                            </div>
                            
                            {accountData.newsletter?.status === 'active' && (
                                <div className="mt-4">
                                    <Typography variant="h6" className="text-sm">Current preferences:</Typography>
                                    <ul className="mt-2 space-y-1 text-sm">
                                        <li className="flex items-center gap-2">
                                            <span className="font-medium">Frequency:</span> 
                                            <span className="capitalize">{accountData.newsletter.frequency || 'Fortnightly'}</span>
                                        </li>
                                        {accountData.newsletter.excluded_tags && accountData.newsletter.excluded_tags.length > 0 && (
                                            <li className="flex items-center gap-2">
                                                <span className="font-medium">Excluded topics:</span> 
                                                <span>{accountData.newsletter.excluded_tags.length} topics excluded</span>
                                            </li>
                                        )}
                                        <li className="flex items-center gap-2">
                                            <span className="font-medium">Subscribed since:</span> 
                                            <span>{new Date(accountData.newsletter.created_at || new Date()).toLocaleDateString()}</span>
                                        </li>
                                    </ul>
                                </div>
                            )}
                            
                            <div className="mt-6">
                                <Button
                                    onClick={() => {
                                        setShowNewsletterModal(true);
                                        setNewsletterError('');
                                        setNewsletterSuccess('');
                                    }}
                                >
                                    {accountData.newsletter?.status === 'active' 
                                        ? 'Change Preferences' 
                                        : 'Subscribe to Newsletter'}
                                </Button>
                            </div>
                        </div>
                        
                        {/* Recent Newsletters 
                        <div>
                            <Typography variant="h5" className="mb-4">Recent Newsletters</Typography>
                            
                            <div className="space-y-4">
                                {/* Mock newsletter entries
                                <div className="border rounded-lg p-4 border-accent hover:border-primary-2 transition-all duration-200">
                                    <Typography variant="h6">April 2025 Newsletter</Typography>
                                    <Typography variant="p" className="text-gray-600 dark:text-gray-300 mt-1">
                                        Latest
                                        Latest updates on solar technology and energy efficiency tips for the spring season.
                                    </Typography>
                                    <div className="flex items-center gap-3 mt-3">
                                        <Typography variant="smallText" className="text-gray-500 dark:text-gray-400">
                                            Sent: April 10, 2025
                                        </Typography>
                                        <Button variant="outline" size="sm" className="text-xs py-1">
                                            View in Browser
                                        </Button>
                                    </div>
                                </div>
                                
                                <div className="border rounded-lg p-4 hover:border-primary-2 transition-all duration-200">
                                    <Typography variant="h6">March 2025 Newsletter</Typography>
                                    <Typography variant="p" className="text-gray-600 dark:text-gray-300 mt-1">
                                        New government incentives for renewable energy and our latest case studies.
                                    </Typography>
                                    <div className="flex items-center gap-3 mt-3">
                                        <Typography variant="smallText" className="text-gray-500 dark:text-gray-400">
                                            Sent: March 15, 2025
                                        </Typography>
                                        <Button variant="outline" size="sm" className="text-xs py-1">
                                            View in Browser
                                        </Button>
                                    </div>
                                </div>
                                
                                <div className="border rounded-lg p-4 hover:border-primary-2 transition-all duration-200">
                                    <Typography variant="h6">February 2025 Newsletter</Typography>
                                    <Typography variant="p" className="text-gray-600 dark:text-gray-300 mt-1">
                                        Winter energy saving tips and upcoming webinars on home energy management.
                                    </Typography>
                                    <div className="flex items-center gap-3 mt-3">
                                        <Typography variant="smallText" className="text-gray-500 dark:text-gray-400">
                                            Sent: February 15, 2025
                                        </Typography>
                                        <Button variant="outline" size="sm" className="text-xs py-1">
                                            View in Browser
                                        </Button>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="mt-4 text-center">
                                <Button variant="outline">
                                    View All Newsletters
                                </Button>
                            </div>
                        </div>
                    </div>
                    
                    {/* Newsletter Settings Modal
                    {showNewsletterModal && (
                        <NewsletterSettingsModal
                            isOpen={showNewsletterModal}
                            onClose={() => setShowNewsletterModal(false)}
                            isNewSubscription={accountData.newsletter?.status !== 'active'}
                            initialSettings={{
                                email: accountData.user?.email || '',
                                frequency: accountData.newsletter?.frequency as any || 'fortnightly',
                                excludedTags: accountData.newsletter?.excluded_tags || []
                            }}
                            onSubmit={(settings) => {
                                setIsSubmittingNewsletter(true);
                                // In a real app, this would be an API call
                                setTimeout(() => {
                                    setIsSubmittingNewsletter(false);
                                    setShowNewsletterModal(false);
                                    setNewsletterSuccess('Your newsletter preferences have been updated successfully.');
                                    // Refresh page to show updated settings
                                    window.location.reload();
                                }, 1000);
                            }}
                            onUnsubscribe={() => {
                                // In a real app, this would be an API call
                                setTimeout(() => {
                                    setIsSubmittingNewsletter(false);
                                    setShowNewsletterModal(false);
                                    setNewsletterSuccess('You have been successfully unsubscribed from our newsletter.');
                                    // Refresh page to show updated subscription status
                                    window.location.reload();
                                }, 1000);
                            }}
                            isSubmitting={isSubmittingNewsletter}
                            errorMessage={newsletterError}
                            successMessage={newsletterSuccess}
                        />
                    )}
                </>
            )}
            **/
