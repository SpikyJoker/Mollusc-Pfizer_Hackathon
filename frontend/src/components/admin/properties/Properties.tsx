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
  LucidePlus,
  LucideEdit, 
  LucideCheck, 
  LucideX,
  LucideTrash,
  LucideChevronLeft,
  LucideChevronRight,
  LucideEye,
  LucideDownload,
  LucideFilter,
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { logAdminChange } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { Alert } from '@/components/ui/alert';
import { AdminContentProps } from '../types/AdminContent';
import { Property, RoofProfile } from '@/types/property';
import { User } from '@/types/user';
import { ChangeType } from '@/types/admin-change';

// Interface for property form
interface PropertyForm {
  property_id?: number;
  user_id: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  postcode: string;
  property_type: string;
  roof_profile?: RoofProfile;
  roof_size?: number;
}

// Interface for filter options
interface FilterOptions {
  minRoofSize?: number;
  maxRoofSize?: number;
  roofProfiles: RoofProfile[];
}

const Properties: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('all');
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isAddPropertyModalOpen, setIsAddPropertyModalOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [propertyForm, setPropertyForm] = useState<PropertyForm>({
    user_id: '',
    address_line1: '',
    city: '',
    postcode: '',
    property_type: 'residential'
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [selectedProperties, setSelectedProperties] = useState<number[]>([]);
  const [selectAll, setSelectAll] = useState(false);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    roofProfiles: []
  });

  // Fetch properties data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Fetch properties from API
        const propertyResponse = await axios.get('http://localhost:8000/admin/properties/');
        setProperties(propertyResponse.data);
        
        // Fetch users for properties
        const userResponse = await axios.get('http://localhost:8000/admin/users/');
        const userData = userResponse.data;
        
        // Remove sensitive data
        const safeUserData = userData.map((user: any) => {
          const { password_hash, password, ...safeUser } = user;
          return safeUser;
        });
        
        setUsers(safeUserData);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching property data:', error);
        setChangeError('Failed to load property data');
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  // Filter properties based on search term and filter options
  const filteredProperties = properties.filter(property => {
    const user = users.find(u => u.user_id === property.user_id);
    const searchTermLower = searchTerm.toLowerCase();
    
    // Search in property address, customer name, or property ID
    const searchMatch = (
      property.address_line1.toLowerCase().includes(searchTermLower) ||
      property.city.toLowerCase().includes(searchTermLower) ||
      property.postcode.toLowerCase().includes(searchTermLower) ||
      property.property_type.toLowerCase().includes(searchTermLower) ||
      (user && `${user.first_name} ${user.last_name}`.toLowerCase().includes(searchTermLower)) ||
      property.property_id.toString().includes(searchTerm)
    );

    // Apply additional filters
    const roofSizeMatch = (
      (!filterOptions.minRoofSize || (property.roof_size && property.roof_size >= filterOptions.minRoofSize)) &&
      (!filterOptions.maxRoofSize || (property.roof_size && property.roof_size <= filterOptions.maxRoofSize))
    );
    
    const roofProfileMatch = filterOptions.roofProfiles.length === 0 || 
      (property.roof_profile && filterOptions.roofProfiles.includes(property.roof_profile));
    
    return searchMatch && roofSizeMatch && roofProfileMatch;
  });
  
  // Further filter by property type if tab is not 'all'
  const finalFilteredProperties = activeTab === 'all' 
    ? filteredProperties 
    : filteredProperties.filter(property => property.property_type.toLowerCase() === activeTab);
  
  // Pagination helpers
  const paginatedProperties = finalFilteredProperties.slice(
    (page - 1) * perPage,
    page * perPage
  );
  
  const maxPage = Math.ceil(finalFilteredProperties.length / perPage);
  
  // Reset page when tab or search changes
  useEffect(() => {
    setPage(1);
  }, [activeTab, searchTerm, filterOptions]);
  
  // Handle select all checkbox
  useEffect(() => {
    if (selectAll) {
      setSelectedProperties(finalFilteredProperties.map(p => p.property_id));
    } else {
      setSelectedProperties([]);
    }
  }, [selectAll]);

  // Handle property details view
  const openPropertyDetails = (property: Property, editMode = true) => {
    setSelectedProperty(property);
    setPropertyForm({
      property_id: property.property_id,
      user_id: property.user_id,
      address_line1: property.address_line1,
      address_line2: property.address_line2 || '',
      city: property.city,
      postcode: property.postcode,
      property_type: property.property_type,
      roof_profile: property.roof_profile,
      roof_size: property.roof_size
    });
    
    if (editMode) {
      setIsDetailsModalOpen(true);
    } else {
      setIsViewModalOpen(true);
    }
  };
  
  const closeDetailsModal = () => {
    setIsDetailsModalOpen(false);
    setIsViewModalOpen(false);
    setSelectedProperty(null);
    setFormErrors({});
    resetForm();
  };
  
  // Open add property modal
  const openAddPropertyModal = () => {
    resetForm();
    setFormErrors({});
    setIsAddPropertyModalOpen(true);
  };
  
  // Reset form
  const resetForm = () => {
    setPropertyForm({
      user_id: '',
      address_line1: '',
      city: '',
      postcode: '',
      property_type: 'residential'
    });
  };
  
  // Handle form field changes
  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setPropertyForm(prev => ({
      ...prev,
      [name]: name === 'roof_size' ? (value ? parseFloat(value) : undefined) : value
    }));
    
    // Clear error for this field if it exists
    if (formErrors[name]) {
      setFormErrors(prev => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };
  
  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (!propertyForm.user_id) {
      errors.user_id = 'Please select an owner';
    }
    
    if (!propertyForm.address_line1) {
      errors.address_line1 = 'Address is required';
    }
    
    if (!propertyForm.city) {
      errors.city = 'City is required';
    }
    
    if (!propertyForm.postcode) {
      errors.postcode = 'Postal code is required';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };
  
  // Create property
  const createProperty = async () => {
    if (!validateForm()) return;
    
    try {
      // Make API call to create property
      const response = await axios.post('http://localhost:8000/properties/', propertyForm);
      const newProperty = response.data;
      
      // Update local state
      setProperties([...properties, newProperty]);
      
      // Log admin change
      if (currentUser) {
        logAdminChange({
          change_id: undefined,
          admin_id: currentUser.user_id,
          change_type: ChangeType.Create,
          table_affected: 'Properties',
          record_id: newProperty.property_id.toString(),
          new_value: JSON.stringify(newProperty),
          old_value: '',
        });
      }
      
      setChangeSuccess('Property created successfully');
      setIsAddPropertyModalOpen(false);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error creating property:', error);
      setChangeError('Failed to create property');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Update property
  const updateProperty = async () => {
    if (!validateForm()) return;
    
    try {
      if (!selectedProperty || !propertyForm.property_id) return;
      
      const oldPropertyData = { ...selectedProperty };
      
      // Make API call to update property
      await axios.put(`http://localhost:8000/properties/${propertyForm.property_id}`, propertyForm);
      
      // Update local state
      const updatedProperties = properties.map(property => 
        property.property_id === propertyForm.property_id
          ? { ...property, ...propertyForm }
          : property
      );
      
      setProperties(updatedProperties);
      
      // Log admin change
      if (currentUser) {
        logAdminChange({
          change_id: undefined,
          admin_id: currentUser.user_id,
          change_type: ChangeType.Update,
          table_affected: 'Properties',
          record_id: propertyForm.property_id.toString(),
          new_value: JSON.stringify(propertyForm),
          old_value: JSON.stringify(oldPropertyData),
        });
      }
      
      setChangeSuccess(`Property #${propertyForm.property_id} updated successfully`);
      setIsDetailsModalOpen(false);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating property:', error);
      setChangeError('Failed to update property');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Delete property
  const confirmDeleteProperty = async () => {
    try {
      if (!selectedProperty) return;
      
      // Make API call to delete property
      await axios.delete(`http://localhost:8000/properties/${selectedProperty.property_id}`);
      
      // Update local state
      setProperties(properties.filter(property => property.property_id !== selectedProperty.property_id));
      
      // Log admin change
      if (currentUser) {
        logAdminChange({
          change_id: undefined,
          admin_id: currentUser.user_id,
          change_type: ChangeType.Delete,
          table_affected: 'Properties',
          record_id: selectedProperty.property_id.toString(),
          new_value: '',
          old_value: JSON.stringify(selectedProperty),
        });
      }
      
      setChangeSuccess(`Property #${selectedProperty.property_id} deleted successfully`);
      setIsDeleteConfirmOpen(false);
      closeDetailsModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error deleting property:', error);
      setChangeError('Failed to delete property - check if it has associated bookings');
      setIsDeleteConfirmOpen(false);
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Bulk delete properties
  const confirmBulkDelete = async () => {
    if (selectedProperties.length === 0) {
      setChangeError('No properties selected for deletion');
      setIsBulkDeleteModalOpen(false);
      return;
    }
    
    try {
      // Make API call to delete properties
      for (const propertyId of selectedProperties) {
        await axios.delete(`http://localhost:8000/properties/${propertyId}`);
        
        // Log admin change for each deletion
        if (currentUser) {
          const propertyToDelete = properties.find(p => p.property_id === propertyId);
          if (propertyToDelete) {
            logAdminChange({
              change_id: undefined,
              admin_id: currentUser.user_id,
              change_type: ChangeType.Delete,
              table_affected: 'Properties',
              record_id: propertyId.toString(),
              new_value: '',
              old_value: JSON.stringify(propertyToDelete),
            });
          }
        }
      }
      
      // Update local state
      setProperties(properties.filter(property => !selectedProperties.includes(property.property_id)));
      setSelectedProperties([]);
      setSelectAll(false);
      
      setChangeSuccess(`${selectedProperties.length} properties deleted successfully`);
      setIsBulkDeleteModalOpen(false);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error deleting properties:', error);
      setChangeError('Failed to delete one or more properties');
      setIsBulkDeleteModalOpen(false);
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Toggle property selection
  const togglePropertySelection = (propertyId: number) => {
    setSelectedProperties(prev => {
      if (prev.includes(propertyId)) {
        return prev.filter(id => id !== propertyId);
      } else {
        return [...prev, propertyId];
      }
    });
  };
  
  // Reset filters
  const resetFilters = () => {
    setFilterOptions({
      roofProfiles: []
    });
    setIsFilterModalOpen(false);
  };
  
  // Apply filters
  const applyFilters = () => {
    setIsFilterModalOpen(false);
  };
  
  // Helper to find customer name
  const getCustomerName = (userId: string | number): string => {
    if (!userId) return "Unknown";
    const user = users.find(u => u.user_id === userId);
    return user ? `${user.first_name} ${user.last_name}` : "Unknown";
  };
  
  // Format address for display
  const formatAddress = (property: Property): string => {
    let address = property.address_line1;
    if (property.address_line2) address += `, ${property.address_line2}`;
    address += `, ${property.city}, ${property.postcode}`;
    return address;
  };
  
  // Export properties as CSV
  const exportProperties = () => {
    const csvRows = [];
    
    // Header row
    const headers = ['Property ID', 'Owner', 'Address Line 1', 'Address Line 2', 'City', 
                    'Postal Code', 'Property Type', 'Roof Profile', 'Roof Size (m²)', 'Created At'];
    csvRows.push(headers.join(','));
    
    // Data rows
    for (const property of finalFilteredProperties) {
      const ownerName = getCustomerName(property.user_id);
      const row = [
        property.property_id,
        ownerName,
        `"${property.address_line1}"`,
        `"${property.address_line2 || ''}"`,
        `"${property.city}"`,
        `"${property.postcode}"`,
        property.property_type,
        property.roof_profile || '',
        property.roof_size || '',
        property.created_at
      ];
      
      csvRows.push(row.join(','));
    }
    
    // Create CSV content
    const csvContent = csvRows.join('\n');
    
    // Create and trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `properties_export_${new Date().toISOString().slice(0, 10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Handle roof profile filter toggle
  const toggleRoofProfileFilter = (profile: RoofProfile) => {
    setFilterOptions(prev => {
      const updatedProfiles = prev.roofProfiles.includes(profile)
        ? prev.roofProfiles.filter(p => p !== profile)
        : [...prev.roofProfiles, profile];
        
      return {
        ...prev,
        roofProfiles: updatedProfiles
      };
    });
  };
  
  // Handle number filter changes
  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFilterOptions(prev => ({
      ...prev,
      [name]: value === '' ? undefined : Number(value)
    }));
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading property data...</div>;
  }

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Typography variant="h2">Property Management</Typography>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={() => setIsFilterModalOpen(true)}
          >
            <LucideFilter className="h-4 w-4 mr-2" />
            Filters
            {Object.values(filterOptions).some(val => 
              Array.isArray(val) ? val.length > 0 : val !== undefined
            ) && (
              <span className="ml-1 rounded-full bg-primary w-2 h-2"></span>
            )}
          </Button>
          
          <Button 
            variant="outline"
            onClick={exportProperties}
          >
            <LucideDownload className="h-4 w-4 mr-2" />
            Export
          </Button>
          
          <Button 
            variant="default"
            onClick={openAddPropertyModal}
          >
            <LucidePlus className="h-4 w-4 mr-2" />
            Add Property
          </Button>
        </div>
      </div>
      
      {/* Search */}
      <div className="relative">
        <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          type="search"
          placeholder="Search by address, customer name, property type..."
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
      
      {/* Tabs for property types */}
      <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All Properties</TabsTrigger>
          <TabsTrigger value="residential">Residential</TabsTrigger>
          <TabsTrigger value="commercial">Commercial</TabsTrigger>
          <TabsTrigger value="industrial">Industrial</TabsTrigger>
        </TabsList>
        
        <TabsContent value={activeTab} className="mt-6">
          {/* Properties Table */}
          <Card>
            <div className="p-4 border-b flex justify-between items-center">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={selectAll}
                  onChange={(e) => setSelectAll(e.target.checked)}
                  className="mr-2 h-4 w-4"
                />
                <span className="text-sm font-medium">
                  {selectedProperties.length > 0 ? `${selectedProperties.length} selected` : 'Select all'}
                </span>
              </div>
              
              {selectedProperties.length > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setIsBulkDeleteModalOpen(true)}
                >
                  <LucideTrash className="h-3.5 w-3.5 mr-1" />
                  Delete Selected
                </Button>
              )}
            </div>
            
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[30px]"></TableHead>
                    <TableHead className="w-[50px]">ID</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Roof Size</TableHead>
                    <TableHead>Roof Profile</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedProperties.length > 0 ? (
                    paginatedProperties.map((property) => (
                      <TableRow key={property.property_id}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={selectedProperties.includes(property.property_id)}
                            onChange={() => togglePropertySelection(property.property_id)}
                            className="h-4 w-4"
                          />
                        </TableCell>
                        <TableCell>{property.property_id}</TableCell>
                        <TableCell>{getCustomerName(property.user_id)}</TableCell>
                        <TableCell>{formatAddress(property)}</TableCell>
                        <TableCell>{property.property_type.charAt(0).toUpperCase() + property.property_type.slice(1)}</TableCell>
                        <TableCell>{property.roof_size ? `${property.roof_size} m²` : 'Not set'}</TableCell>
                        <TableCell>{property.roof_profile || 'Not set'}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openPropertyDetails(property, false)}
                              title="View property details"
                            >
                              <LucideEye className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openPropertyDetails(property)}
                              title="Edit property"
                            >
                              <LucideEdit className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No properties found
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
          Showing {Math.min((page - 1) * perPage + 1, finalFilteredProperties.length)} to{' '}
          {Math.min(page * perPage, finalFilteredProperties.length)} of{' '}
          {finalFilteredProperties.length} entries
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
      
      {/* Property Details/Edit Modal */}
      <Modal
        isOpen={isDetailsModalOpen}
        onClose={closeDetailsModal}
        title={selectedProperty ? `Edit Property #${selectedProperty.property_id}` : 'Property Details'}
        size="lg"
      >
        {selectedProperty && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium mb-1">Owner *</p>
                <select
                  className={`w-full h-9 rounded-md border ${formErrors.user_id ? 'border-red-500' : 'border-input'} px-3 py-1 text-sm`}
                  value={propertyForm.user_id}
                  name="user_id"
                  onChange={handleFormChange}
                >
                  <option value="">Select Owner</option>
                  {users.map(user => (
                    <option key={user.user_id} value={user.user_id}>
                      {user.first_name} {user.last_name}
                    </option>
                  ))}
                </select>
                {formErrors.user_id && (
                  <p className="text-xs text-red-500 mt-1">{formErrors.user_id}</p>
                )}
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Property Type *</p>
                <select
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={propertyForm.property_type}
                  name="property_type"
                  onChange={handleFormChange}
                >
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="industrial">Industrial</option>
                </select>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Address Line 1 *</p>
                <Input
                  value={propertyForm.address_line1}
                  name="address_line1"
                  onChange={handleFormChange}
                  className={formErrors.address_line1 ? 'border-red-500' : ''}
                />
                {formErrors.address_line1 && (
                  <p className="text-xs text-red-500 mt-1">{formErrors.address_line1}</p>
                )}
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Address Line 2</p>
                <Input
                  value={propertyForm.address_line2}
                  name="address_line2"
                  onChange={handleFormChange}
                />
              </div>
              <div>
                <p className="text-sm font-medium mb-1">City *</p>
                <Input
                  value={propertyForm.city}
                  name="city"
                  onChange={handleFormChange}
                  className={formErrors.city ? 'border-red-500' : ''}
                />
                {formErrors.city && (
                  <p className="text-xs text-red-500 mt-1">{formErrors.city}</p>
                )}
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Postal Code *</p>
                <Input
                  value={propertyForm.postcode}
                  name="postcode"
                  onChange={handleFormChange}
                  className={formErrors.postcode ? 'border-red-500' : ''}
                />
                {formErrors.postcode && (
                  <p className="text-xs text-red-500 mt-1">{formErrors.postcode}</p>
                )}
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Roof Profile</p>
                <select
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={propertyForm.roof_profile || ''}
                  name="roof_profile"
                  onChange={handleFormChange}
                >
                  <option value="">Select Roof Type</option>
                  <option value={RoofProfile.Flat}>Flat</option>
                  <option value={RoofProfile.Sloped}>Sloped</option>
                  <option value={RoofProfile.SteepSloped}>Steep-Sloped</option>
                  <option value={RoofProfile.Dome}>Dome</option>
                  <option value={RoofProfile.Other}>Other</option>
                </select>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Roof Size (m²)</p>
                <Input
                  type="number"
                  value={propertyForm.roof_size || ''}
                  name="roof_size"
                  onChange={handleFormChange}
                />
              </div>
            </div>
            
            <div className="flex justify-between">
              <Button variant="destructive" onClick={() => setIsDeleteConfirmOpen(true)}>
                <LucideTrash className="h-4 w-4 mr-2" />
                Delete Property
              </Button>
              <Button variant="default" onClick={updateProperty}>
                <LucideCheck className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Property View Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={closeDetailsModal}
        title={selectedProperty ? `Property #${selectedProperty.property_id} Details` : 'Property Details'}
        size="lg"
      >
        {selectedProperty && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium mb-1">Owner</p>
                <p className="text-sm">{getCustomerName(selectedProperty.user_id)}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Property Type</p>
                <p className="text-sm">{selectedProperty.property_type.charAt(0).toUpperCase() + selectedProperty.property_type.slice(1)}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Address Line 1</p>
                <p className="text-sm">{selectedProperty.address_line1}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Address Line 2</p>
                <p className="text-sm">{selectedProperty.address_line2 || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">City</p>
                <p className="text-sm">{selectedProperty.city}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Postal Code</p>
                <p className="text-sm">{selectedProperty.postcode}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Roof Profile</p>
                <p className="text-sm">{selectedProperty.roof_profile || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Roof Size</p>
                <p className="text-sm">{selectedProperty.roof_size ? `${selectedProperty.roof_size} m²` : 'Not specified'}</p>
              </div>
              <div>
                <p className="text-sm font-medium mb-1">Created At</p>
                <p className="text-sm">{new Date(selectedProperty.created_at).toLocaleString()}</p>
              </div>
            </div>
            
            <div className="flex justify-end">
              <Button variant="default" onClick={() => {
                setIsViewModalOpen(false);
                setIsDetailsModalOpen(true);
              }}>
                <LucideEdit className="h-4 w-4 mr-2" />
                Edit Property
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Add Property Modal */}
      <Modal
        isOpen={isAddPropertyModalOpen}
        onClose={() => setIsAddPropertyModalOpen(false)}
        title="Add New Property"
        size="lg"
      >
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium mb-1">Owner *</p>
              <select
                className={`w-full h-9 rounded-md border ${formErrors.user_id ? 'border-red-500' : 'border-input'} px-3 py-1 text-sm`}
                value={propertyForm.user_id}
                name="user_id"
                onChange={handleFormChange}
              >
                <option value="">Select Owner</option>
                {users.map(user => (
                  <option key={user.user_id} value={user.user_id}>
                    {user.first_name} {user.last_name}
                  </option>
                ))}
              </select>
              {formErrors.user_id && (
                <p className="text-xs text-red-500 mt-1">{formErrors.user_id}</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Property Type *</p>
              <select
                className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                value={propertyForm.property_type}
                name="property_type"
                onChange={handleFormChange}
              >
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
                <option value="industrial">Industrial</option>
              </select>
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Address Line 1 *</p>
              <Input
                value={propertyForm.address_line1}
                name="address_line1"
                onChange={handleFormChange}
                className={formErrors.address_line1 ? 'border-red-500' : ''}
                placeholder="e.g., 123 Main St"
              />
              {formErrors.address_line1 && (
                <p className="text-xs text-red-500 mt-1">{formErrors.address_line1}</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Address Line 2</p>
              <Input
                value={propertyForm.address_line2}
                name="address_line2"
                onChange={handleFormChange}
                placeholder="e.g., Apt 4B"
              />
            </div>
            <div>
              <p className="text-sm font-medium mb-1">City *</p>
              <Input
                value={propertyForm.city}
                name="city"
                onChange={handleFormChange}
                className={formErrors.city ? 'border-red-500' : ''}
                placeholder="e.g., London"
              />
              {formErrors.city && (
                <p className="text-xs text-red-500 mt-1">{formErrors.city}</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Postal Code *</p>
              <Input
                value={propertyForm.postcode}
                name="postcode"
                onChange={handleFormChange}
                className={formErrors.postcode ? 'border-red-500' : ''}
                placeholder="e.g., SW1A 1AA"
              />
              {formErrors.postcode && (
                <p className="text-xs text-red-500 mt-1">{formErrors.postcode}</p>
              )}
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Roof Profile</p>
              <select
                className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                value={propertyForm.roof_profile || ''}
                name="roof_profile"
                onChange={handleFormChange}
              >
                <option value="">Select Roof Type</option>
                <option value={RoofProfile.Flat}>Flat</option>
                <option value={RoofProfile.Sloped}>Sloped</option>
                <option value={RoofProfile.SteepSloped}>Steep-Sloped</option>
                <option value={RoofProfile.Dome}>Dome</option>
                <option value={RoofProfile.Other}>Other</option>
              </select>
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Roof Size (m²)</p>
              <Input
                type="number"
                value={propertyForm.roof_size || ''}
                name="roof_size"
                onChange={handleFormChange}
                placeholder="e.g., 100"
              />
            </div>
          </div>
          
          <div className="flex justify-end">
            <Button variant="default" onClick={createProperty}>
              <LucidePlus className="h-4 w-4 mr-2" />
              Create Property
            </Button>
          </div>
        </div>
      </Modal>
      
      {/* Filter Modal */}
      <Modal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        title="Filter Properties"
        size="md"
      >
        <div className="space-y-6">
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-2">Roof Size (m²)</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs mb-1">Min</p>
                  <Input
                    type="number"
                    name="minRoofSize"
                    value={filterOptions.minRoofSize || ''}
                    onChange={handleFilterChange}
                    placeholder="Min"
                  />
                </div>
                <div>
                  <p className="text-xs mb-1">Max</p>
                  <Input
                    type="number"
                    name="maxRoofSize"
                    value={filterOptions.maxRoofSize || ''}
                    onChange={handleFilterChange}
                    placeholder="Max"
                  />
                </div>
              </div>
            </div>
            
            <div>
              <p className="text-sm font-medium mb-2">Roof Profile</p>
              <div className="grid grid-cols-2 gap-y-2">
                {Object.values(RoofProfile).map(profile => (
                  <label key={profile} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={filterOptions.roofProfiles.includes(profile)}
                      onChange={() => toggleRoofProfileFilter(profile)}
                      className="h-4 w-4"
                    />
                    <span className="text-sm capitalize">{profile}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          
          <div className="flex justify-between">
            <Button variant="outline" onClick={resetFilters}>
              Reset Filters
            </Button>
            <Button variant="default" onClick={applyFilters}>
              Apply Filters
            </Button>
          </div>
        </div>
      </Modal>
      
      {/* Confirm Delete Dialog */}
      <Modal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        title="Delete Property"
        size="sm"
      >
        <div className="space-y-4">
          <Alert
            variant="warning"
            title="Warning"
            description="Are you sure you want to delete this property? This action cannot be undone and will remove all associated data."
          />
          
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDeleteProperty}>
              Yes, Delete Property
            </Button>
          </div>
        </div>
      </Modal>
      
      {/* Confirm Bulk Delete Dialog */}
      <Modal
        isOpen={isBulkDeleteModalOpen}
        onClose={() => setIsBulkDeleteModalOpen(false)}
        title="Delete Multiple Properties"
        size="sm"
      >
        <div className="space-y-4">
          <Alert
            variant="warning"
            title="Warning"
            description={`Are you sure you want to delete ${selectedProperties.length} selected ${selectedProperties.length === 1 ? 'property' : 'properties'}? This action cannot be undone and will remove all associated data.`}
          />
          
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setIsBulkDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmBulkDelete}>
              Yes, Delete Properties
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Properties;