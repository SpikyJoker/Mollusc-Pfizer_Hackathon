import React, { useState, useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  LucideSearch, 
  LucideCalendar, 
  LucideEdit, 
  LucideCheck, 
  LucideX,
  LucideTrash,
  LucideArrowRight,
  LucideChevronLeft,
  LucideChevronRight
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { logAdminChange } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { Alert } from '@/components/ui/alert';
import { AdminContentProps } from '../types/AdminContent';
import { Consultation, ConsultationStatus } from '@/types/consultation';
import { Installation, InstallationStatus } from '@/types/installation';
import { Property } from '@/types/property';
import { User } from '@/types/user';

// Mock data
import mockConsultations from '@/assets/consultations.json';
import mockInstallations from '@/assets/installations.json';
import mockUsers from '@/assets/accounts.json';
import mockProperties from '@/assets/properties.json';
import { ChangeType } from '@/types/admin-change';
import { Employee } from '@/types/employee';

// Interface for employee with user data
interface EmployeeWithUser {
  employee_id: string;
  user_id: string;
  position: string;
  status: string;
  user: Omit<User, 'password'>; // Exclude password from user data
}

const BookingManagement: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [installations, setInstallations] = useState<Installation[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('consultations');
  const [selectedConsultation, setSelectedConsultation] = useState<Consultation | null>(null);
  const [selectedInstallation, setSelectedInstallation] = useState<Installation | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesWithUsers, setEmployeesWithUsers] = useState<EmployeeWithUser[]>([]);
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [editNotes, setEditNotes] = useState('');

  // Fetch bookings data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // In a real application, we would make API calls:
        const consultResponse = await axios.get('http://localhost:8000/admin/consultations');
        const installResponse = await axios.get('http://localhost:8000/admin/installations');
        setConsultations(consultResponse.data);
        setInstallations(installResponse.data);
        
        try {
          // Fetch real employee data from API
          const employeeResponse = await axios.get('http://localhost:8000/admin/employees/');
          const propertyResponse = await axios.get('http://localhost:8000/admin/properties/');
          console.log('Fetched properties from API:', propertyResponse.data);
          const employeesData = employeeResponse.data as Employee[];
          setEmployees(employeesData);
          
          // Initialize arrays for employee and user data
          let employeesWithUserData: EmployeeWithUser[] = [];
          let users: User[] = [];

          // Set properties first
          setProperties(propertyResponse.data);
          
          // Fetch users for properties
          for (const property of propertyResponse.data) {
            try {
              if (users.find(u => u.user_id === property.user_id)) continue;
              const userResponse = await axios.get(`http://localhost:8000/users/${property.user_id}`);
              const userData = userResponse.data;
              
              // Remove sensitive data
              const { password_hash, password, ...safeUserData } = userData;
              users.push(safeUserData);
            } catch (error) {
              console.error(`Failed to fetch user data for property ${property.property_id}:`, error);
            }
          }
          for (const employee of employeesData) {
            try {
              const userResponse = await axios.get(`http://localhost:8000/users/${employee.user_id}`);
              const userData = userResponse.data;
              
              // Remove sensitive data
              const { password_hash, password, ...safeUserData } = userData;
              
              // Add to employeeWithUserData
              employeesWithUserData.push({
                ...employee,
                user: safeUserData
              });
            } catch (error) {
              console.error(`Failed to fetch user data for employee ${employee.employee_id}:`, error);
            }
          }
          
          // Set all users at once to avoid multiple state updates
          setUsers(users);
          
          // Set employeesWithUsers
          setEmployeesWithUsers(employeesWithUserData);
        } catch (error) {
          console.error('Error fetching employee data:', error);
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Error fetching booking data:', error);
        setChangeError('Failed to load booking data');
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  // Filter consultations based on search term
  const filteredConsultations = consultations.filter(consultation => {
    const property = properties.find(p => p.property_id === consultation.property_id);
    const user = property ? users.find(u => u.user_id === property.user_id) : null;
    return (
      (property && (
        property.address_line1.toLowerCase().includes(searchTerm.toLowerCase()) ||
        property.city.toLowerCase().includes(searchTerm.toLowerCase())
      )) ||
      (user && (
        `${user.first_name} ${user.last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
      )) ||
      consultation.consultation_id.toString().includes(searchTerm)
    );
  });
  
  // Filter installations based on search term
  const filteredInstallations = installations.filter(installation => {
    const property = properties.find(p => p.property_id === installation.property_id);
    const user = property ? users.find(u => u.user_id === property.user_id) : null;
        console.log('Filtered users:',user);
    
    // Search in property address or user name if available
    return (
      (property && (
        property.address_line1.toLowerCase().includes(searchTerm.toLowerCase()) ||
        property.city.toLowerCase().includes(searchTerm.toLowerCase())
      )) ||
      (user && (
        `${user.first_name} ${user.last_name}`.toLowerCase().includes(searchTerm.toLowerCase())
      )) ||
      installation.installation_id.toString().includes(searchTerm)
    );
  });
  
  // Pagination helpers
  const paginatedConsultations = filteredConsultations.slice(
    (page - 1) * perPage,
    page * perPage
  );
  
  const paginatedInstallations = filteredInstallations.slice(
    (page - 1) * perPage,
    page * perPage
  );
  
  const maxPage = Math.ceil(
    (activeTab === 'consultations' ? filteredConsultations.length : filteredInstallations.length) / perPage
  );
  
  // Reset page when tab or search changes
  useEffect(() => {
    setPage(1);
  }, [activeTab, searchTerm]);

  // Handle consultation details view
  const openConsultationDetails = (consultation: Consultation) => {
    setSelectedConsultation(consultation);
    setEditNotes(consultation.consultation_notes || '');
    setIsDetailsModalOpen(true);
  };
  
  // Handle installation details view
  const openInstallationDetails = (installation: Installation) => {
    setSelectedInstallation(installation);
    setEditNotes(installation.installation_notes || '');
    setIsDetailsModalOpen(true);
  };
  
  const closeDetailsModal = () => {
    setIsDetailsModalOpen(false);
    setSelectedConsultation(null);
    setSelectedInstallation(null);
  };
  
  // Update consultation status
  const updateConsultationStatus = async (consultationId: number, newStatus: ConsultationStatus) => {
    try {
      const consultationToUpdate = consultations.find(c => c.consultation_id === consultationId);
      if (!consultationToUpdate) return;
      
      const oldStatus = consultationToUpdate.status;
      
      // In a real app, we would make an API call:
      await axios.put(`http://localhost:8000/consultations/${consultationId}`, { status: newStatus });
      
      // For development, update state directly
      // const updatedConsultations = consultations.map(consultation => 
      //   consultation.consultation_id === consultationId
      //     ? { ...consultation, status: newStatus }
      //     : consultation
      // );
      
      // setConsultations(updatedConsultations);
      
      if (selectedConsultation?.consultation_id === consultationId) {
        setSelectedConsultation({ ...selectedConsultation, status: newStatus });
      }
      
      // Log admin change
      if (currentUser) {
        logAdminChange({
          change_id: undefined,
          admin_id: currentUser.user_id,
          change_type: ChangeType.Update,
          table_affected: 'Consultations', 
          record_id: consultationId.toString(),
          new_value: JSON.stringify({ status: newStatus }),
          old_value: JSON.stringify({ status: oldStatus }),
        });
      }
      
      setChangeSuccess(`Consultation #${consultationId} status updated to ${newStatus}`);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating consultation status:', error);
      setChangeError('Failed to update consultation status');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Update installation status
  const updateInstallationStatus = async (installationId: number, newStatus: string) => {
    try {
      const installationToUpdate = installations.find(i => i.installation_id === installationId);
      if (!installationToUpdate) return;
      
      const oldStatus = installationToUpdate.status;
      
      // In a real app, we would make an API call:
      // await axios.put(`http://localhost:8000/installations/${installationId}`, { status: newStatus });
      
      // For development, update state directly
      const updatedInstallations = installations.map(installation => 
        installation.installation_id === installationId
          ? { 
              ...installation, 
              status: newStatus as InstallationStatus,
              completion_date: newStatus === 'completed' ? new Date().toISOString() : installation.completion_date
            }
          : installation
      );
      
      setInstallations(updatedInstallations);
      
      if (selectedInstallation?.installation_id === installationId) {
        setSelectedInstallation({ 
          ...selectedInstallation, 
          status: newStatus as InstallationStatus,
          completion_date: newStatus === 'completed' ? new Date().toISOString() : selectedInstallation.completion_date
        });
      }
      
      // Log admin change
      if (currentUser) {
        logAdminChange({
          change_id: undefined,
          admin_id: currentUser.user_id,
          change_type: ChangeType.Update,
          table_affected: 'Installations',
          record_id: installationId.toString(),
          new_value: JSON.stringify({ status: newStatus }),
          old_value: JSON.stringify({ status: oldStatus }),
        });
      }
      
      setChangeSuccess(`Installation #${installationId} status updated to ${newStatus}`);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating installation status:', error);
      setChangeError('Failed to update installation status');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Save notes
  const saveNotes = async () => {
    try {
      if (selectedConsultation) {
        // In a real app, we would make an API call:
        await axios.put(`http://localhost:8000/consultations/${selectedConsultation.consultation_id}`, {
          consultation_notes: editNotes
        });
        
        // For development, update state directly
        // const oldNotes = selectedConsultation.consultation_notes;
        
        // const updatedConsultations = consultations.map(consultation => 
        //   consultation.consultation_id === selectedConsultation.consultation_id
        //     ? { ...consultation, consultation_notes: editNotes }
        //     : consultation
        // );
        
        // setConsultations(updatedConsultations);
        // setSelectedConsultation({ ...selectedConsultation, consultation_notes: editNotes });
        
        // Log admin change
        if (currentUser) {
            logAdminChange({
            change_id: undefined,
            admin_id: currentUser.user_id,
            change_type: ChangeType.Update,
            table_affected: 'Consultations',
            record_id: selectedConsultation.consultation_id.toString(),
            new_value: JSON.stringify({ consultation_notes: editNotes }),
            old_value: JSON.stringify({ consultation_notes: selectedConsultation.consultation_notes })
            });
        }
        
        setChangeSuccess(`Notes updated for consultation #${selectedConsultation.consultation_id}`);
        
      } else if (selectedInstallation) {
        // In a real app, we would make an API call:
        await axios.put(`http://localhost:8000/installations/${selectedInstallation.installation_id}`, {
          installation_notes: editNotes
        });
        
        // // For development, update state directly
        // const oldNotes = selectedInstallation.installation_notes;
        
        // const updatedInstallations = installations.map(installation => 
        //   installation.installation_id === selectedInstallation.installation_id
        //     ? { ...installation, installation_notes: editNotes }
        //     : installation
        // );
        
        // setInstallations(updatedInstallations);
        // setSelectedInstallation({ ...selectedInstallation, installation_notes: editNotes });
        
        // Log admin change
        if (currentUser) {
            logAdminChange({
            change_id: undefined,
            admin_id: currentUser.user_id,
            change_type: ChangeType.Update,
            table_affected: 'Installations',
            record_id: selectedInstallation.installation_id.toString(),
            new_value: JSON.stringify({ installation_notes: editNotes }),
            old_value: JSON.stringify({ installation_notes: selectedInstallation.installation_notes })
            });
        }
        
        setChangeSuccess(`Notes updated for installation #${selectedInstallation.installation_id}`);
      }
      
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating notes:', error);
      setChangeError('Failed to update notes');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Assign employee
  const assignEmployee = async (type: 'consultation' | 'installation', id: number, employeeId: string | null) => {
    try {
      if (type === 'consultation') {
        const consultationToUpdate = consultations.find(c => c.consultation_id === id);
        if (!consultationToUpdate) return;
        
        const oldEmployeeId = consultationToUpdate.employee_id;
        
        // In a real app, we would make an API call:
        await axios.put(`http://localhost:8000/consultations/${id}`, { employee_id: employeeId });
        
        // For development, update state directly
        // const updatedConsultations = consultations.map(consultation => 
        //   consultation.consultation_id === id
        //     ? { ...consultation, employee_id: employeeId || undefined }
        //     : consultation
        // );
        
        // setConsultations(updatedConsultations);
        
        // if (selectedConsultation?.consultation_id === id) {
        //   setSelectedConsultation({ ...selectedConsultation, employee_id: employeeId || undefined });
        // }
        
        // Log admin change
        if (currentUser) {
            logAdminChange({
              change_id: undefined,
              admin_id: currentUser.user_id,
              change_type: ChangeType.Update,
              table_affected: 'Consultations',
              record_id: id.toString(),
              new_value: JSON.stringify({ employee_id: employeeId }),
              old_value: JSON.stringify({ employee_id: oldEmployeeId }),
            });
        }
        
      } else {
        const installationToUpdate = installations.find(i => i.installation_id === id);
        if (!installationToUpdate) return;
        
        const oldEmployeeId = installationToUpdate.employee_id;
        
        // In a real app, we would make an API call:
        await axios.put(`http://localhost:8000/installations/${id}`, { employee_id: employeeId });
        
        // For development, update state directly
        // const updatedInstallations = installations.map(installation => 
        //   installation.installation_id === id
        //     ? { ...installation, employee_id: employeeId || undefined }
        //     : installation
        // );
        
        // setInstallations(updatedInstallations);
        
        // if (selectedInstallation?.installation_id === id) {
        //   setSelectedInstallation({ ...selectedInstallation, employee_id: employeeId || undefined });
        // }
        
        // Log admin change
        if (currentUser) {
            logAdminChange({
            change_id: undefined,
            admin_id: currentUser.user_id,
            change_type: ChangeType.Update,
            table_affected: 'Installations',
            record_id: id.toString(),
            new_value: JSON.stringify({ employee_id: employeeId }),
            old_value: JSON.stringify({ employee_id: oldEmployeeId })
            });
        }
      }
      
      setChangeSuccess(`Employee assignment updated`);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error assigning employee:', error);
      setChangeError('Failed to assign employee');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Cancel booking
  const confirmCancelBooking = async () => {
    try {
      if (selectedConsultation) {
        // In a real app, we would make an API call:
        await axios.put(`http://localhost:8000/consultations/${selectedConsultation.consultation_id}`, {
          status: 'cancelled'
        });
        
        // For development, update state directly
        // const updatedConsultations = consultations.map(consultation => 
        //   consultation.consultation_id === selectedConsultation.consultation_id
        //     ? { ...consultation, status:ConsultationStatus.Cancelled }
        //     : consultation
        // );
        
        // setConsultations(updatedConsultations);
        
        // Log admin change
        if (currentUser) {
            logAdminChange({
            change_id: undefined,
            admin_id: currentUser.user_id,
            change_type: ChangeType.Update,
            table_affected: 'Consultations',
            record_id: selectedConsultation.consultation_id.toString(),
            new_value: JSON.stringify({ status: 'cancelled' }),
            old_value: JSON.stringify({ status: selectedConsultation.status })
            });
        }
        
        setChangeSuccess(`Consultation #${selectedConsultation.consultation_id} cancelled`);
        
      } else if (selectedInstallation) {
        // In a real app, we would make an API call:
        await axios.put(`http://localhost:8000/installations/${selectedInstallation.installation_id}`, {
          status: 'cancelled'
        });
        
        // For development, update state directly
        // const updatedInstallations = installations.map(installation => 
        //   installation.installation_id === selectedInstallation.installation_id
        //     ? { ...installation, status: InstallationStatus.Cancelled }
        //     : installation
        // );
        
        // setInstallations(updatedInstallations);
        
        // Log admin change
        if (currentUser) {
          logAdminChange({
            change_id: undefined,
            admin_id: currentUser.user_id,
            change_type: ChangeType.Update,
            table_affected: 'Installations',
            record_id: selectedInstallation.installation_id.toString(),
            new_value: JSON.stringify({ status: 'cancelled' }),
            old_value: JSON.stringify({ status: selectedInstallation.status })
          });
        }
        
        setChangeSuccess(`Installation #${selectedInstallation.installation_id} cancelled`);
      }
      
      setIsDeleteConfirmOpen(false);
      closeDetailsModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error cancelling booking:', error);
      setChangeError('Failed to cancel booking');
      setIsDeleteConfirmOpen(false);
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Helper to find property address
  const getPropertyAddress = (propertyId: number | undefined): string => {
    if (!propertyId) return "Unknown";
    const property = properties.find(p => p.property_id === propertyId);
    return property 
      ? `${property.address_line1}, ${property.city}, ${property.postcode}`
      : "Unknown";
  };
  
  // Helper to find customer name
  const getCustomerName = (propertyId: number | undefined): string => {
    if (!propertyId) return "Unknown";
    const property = properties.find(p => p.property_id === propertyId);
    if (!property) return "Unknown";
    
    const user = users.find(u => u.user_id === property.user_id);
    return user ? `${user.first_name} ${user.last_name}` : "Unknown";
  };
  
  // Helper to find employee name
  const getEmployeeName = (employeeId: string | undefined | null): string => {
    if (!employeeId) return "Unassigned";
    const employee = employeesWithUsers.find(e => e.employee_id === employeeId);
    return employee ? `${employee.user.first_name} ${employee.user.last_name}` : "Unknown";
  };
  
  // Helper to format date-time
  const formatDateTime = (dateTimeStr: string | undefined): string => {
    if (!dateTimeStr) return "Not set";
    return new Date(dateTimeStr).toLocaleString();
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading booking data...</div>;
  }

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Typography variant="h2">Booking Management</Typography>
      </div>
      
      {/* Search */}
      <div className="relative">
        <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          type="search"
          placeholder="Search by address, customer name, or ID..."
          className="pl-10"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
      
      {/* Success/error messages */}
      {changeSuccess && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 dark:bg-green-950 dark:border-green-500">
          <div className="flex">
            <div className="flex-shrink-0">
              <LucideCheck className="h-5 w-5 text-green-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-700 dark:text-green-400">{changeSuccess}</p>
            </div>
          </div>
        </div>
      )}
      
      {changeError && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 dark:bg-red-950 dark:border-red-500">
          <div className="flex">
            <div className="flex-shrink-0">
              <LucideX className="h-5 w-5 text-red-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-400">{changeError}</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Tabs for consultations and installations */}
      <Tabs defaultValue="consultations" value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="consultations">Consultations</TabsTrigger>
          <TabsTrigger value="installations">Installations</TabsTrigger>
        </TabsList>
        
        <TabsContent value="consultations" className="mt-6">
          {/* Consultations Table */}
          <Card>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">ID</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Property</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedConsultations.length > 0 ? (
                    paginatedConsultations.map((consultation) => (
                      <TableRow key={consultation.consultation_id}>
                        <TableCell>{consultation.consultation_id}</TableCell>
                        <TableCell>{getCustomerName(consultation.property_id)}</TableCell>
                        <TableCell>{getPropertyAddress(consultation.property_id)}</TableCell>
                        <TableCell>{formatDateTime(consultation.consultation_date)}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            consultation.status === "scheduled" 
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300" 
                            : consultation.status === "completed" 
                              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300" 
                            : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
                          }`}>
                            {consultation.status.charAt(0).toUpperCase() + consultation.status.slice(1)}
                          </span>
                        </TableCell>
                        <TableCell>{getEmployeeName(consultation.employee_id)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openConsultationDetails(consultation)}
                          >
                            <LucideEdit className="h-3.5 w-3.5 mr-1" />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No consultations found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
        
        <TabsContent value="installations" className="mt-6">
          {/* Installations Table */}
          <Card>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">ID</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Property</TableHead>
                    <TableHead>Scheduled Date</TableHead>
                    <TableHead>Completion Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedInstallations.length > 0 ? (
                    paginatedInstallations.map((installation) => (
                      <TableRow key={installation.installation_id}>
                        <TableCell>{installation.installation_id}</TableCell>
                        <TableCell>{getCustomerName(installation.property_id)}</TableCell>
                        <TableCell>{getPropertyAddress(installation.property_id)}</TableCell>
                        <TableCell>{formatDateTime(installation.installation_date)}</TableCell>
                        <TableCell>{installation.completion_date ? formatDateTime(installation.completion_date) : "Pending"}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs ${
                            installation.status === "scheduled" 
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300" 
                            : installation.status === "in_progress" 
                              ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300" 
                            : installation.status === "completed" 
                              ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300" 
                            : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
                          }`}>
                            {installation.status === "in_progress" 
                              ? "In Progress" 
                              : installation.status.charAt(0).toUpperCase() + installation.status.slice(1)}
                          </span>
                        </TableCell>
                        <TableCell>{getEmployeeName(installation.employee_id)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openInstallationDetails(installation)}
                          >
                            <LucideEdit className="h-3.5 w-3.5 mr-1" />
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No installations found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
      
      {/* Pagination Controls */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-muted-foreground">
          Showing {Math.min((page - 1) * perPage + 1, (activeTab === 'consultations' ? filteredConsultations.length : filteredInstallations.length))} to{' '}
          {Math.min(page * perPage, (activeTab === 'consultations' ? filteredConsultations.length : filteredInstallations.length))} of{' '}
          {activeTab === 'consultations' ? filteredConsultations.length : filteredInstallations.length} entries
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <LucideChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center px-2 text-sm">
            Page {page} of {Math.max(1, maxPage)}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(maxPage, p + 1))}
            disabled={page >= maxPage}
          >
            <LucideChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Details Modal */}
      <Modal
        isOpen={isDetailsModalOpen}
        onClose={closeDetailsModal}
        title={selectedConsultation 
          ? `Consultation #${selectedConsultation.consultation_id} Details` 
          : selectedInstallation 
            ? `Installation #${selectedInstallation.installation_id} Details` 
            : 'Booking Details'
        }
        size="lg"
      >
        <div className="space-y-6">
          {selectedConsultation && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium mb-1">Customer</p>
                  <p className="text-sm">{getCustomerName(selectedConsultation.property_id)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Property Address</p>
                  <p className="text-sm">{getPropertyAddress(selectedConsultation.property_id)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Consultation Date</p>
                  <p className="text-sm">{formatDateTime(selectedConsultation.consultation_date)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Status</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedConsultation.status}
                    onChange={(e) => updateConsultationStatus(selectedConsultation.consultation_id, e.target.value as ConsultationStatus)}
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Assigned To</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedConsultation.employee_id || ''}
                    onChange={(e) => assignEmployee('consultation', selectedConsultation.consultation_id, e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {employeesWithUsers.map(emp => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.user.first_name} {emp.user.last_name} ({emp.position})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div>
                <p className="text-sm font-medium mb-1">Customer Notes</p>
                <p className="text-sm p-3 bg-gray-50 rounded-md dark:bg-gray-900">
                  {selectedConsultation.customer_notes || 'No notes provided by customer'}
                </p>
              </div>
              
              <div>
                <p className="text-sm font-medium mb-1">Consultation Notes</p>
                <textarea
                  className="w-full h-24 rounded-md border border-input px-3 py-2 text-sm"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Add notes about this consultation..."
                />
              </div>
              
              <div className="flex justify-between">
                <Button variant="destructive" onClick={() => setIsDeleteConfirmOpen(true)}>
                  Cancel Consultation
                </Button>
                <Button variant="default" onClick={saveNotes}>
                  Save Notes
                </Button>
              </div>
            </>
          )}
          
          {selectedInstallation && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-medium mb-1">Customer</p>
                  <p className="text-sm">{getCustomerName(selectedInstallation.property_id)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Property Address</p>
                  <p className="text-sm">{getPropertyAddress(selectedInstallation.property_id)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Installation Date</p>
                  <p className="text-sm">{formatDateTime(selectedInstallation.installation_date)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Completion Date</p>
                  <p className="text-sm">
                    {selectedInstallation.completion_date ? formatDateTime(selectedInstallation.completion_date) : 'Pending'}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Status</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedInstallation.status}
                    onChange={(e) => updateInstallationStatus(selectedInstallation.installation_id, e.target.value)}
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Assigned To</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedInstallation.employee_id || ''}
                    onChange={(e) => assignEmployee('installation', selectedInstallation.installation_id, e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {employeesWithUsers.map(emp => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.user.first_name} {emp.user.last_name} ({emp.position})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div>
                <p className="text-sm font-medium mb-1">Customer Notes</p>
                <p className="text-sm p-3 bg-gray-50 rounded-md dark:bg-gray-900">
                  {selectedInstallation.customer_notes || 'No notes provided by customer'}
                </p>
              </div>
              
              <div>
                <p className="text-sm font-medium mb-1">Installation Notes</p>
                <textarea
                  className="w-full h-24 rounded-md border border-input px-3 py-2 text-sm"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Add notes about this installation..."
                />
              </div>
              
              <div className="flex justify-between">
                <Button 
                  variant="destructive" 
                  onClick={() => setIsDeleteConfirmOpen(true)}
                  disabled={selectedInstallation.status === 'completed'}
                >
                  Cancel Installation
                </Button>
                <Button variant="default" onClick={saveNotes}>
                  Save Notes
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>
      
      {/* Confirm Cancellation Dialog */}
      <Modal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        title="Cancel Booking"
        size="sm"
      >
        <div className="space-y-4">
          <Alert
            variant="warning"
            title="Warning"
            description={`Are you sure you want to cancel this ${selectedConsultation ? 'consultation' : 'installation'}? This action cannot be undone.`}
          />
          
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsDeleteConfirmOpen(false)}>
              No, Keep Booking
            </Button>
            <Button variant="destructive" onClick={confirmCancelBooking}>
              Yes, Cancel Booking
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BookingManagement;