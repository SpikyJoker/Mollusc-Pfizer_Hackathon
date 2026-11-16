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
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  LucideSearch, 
  LucideFilter, 
  LucideRefreshCw,
  LucideInfo,
  LucideCalendar,
  LucideTrash,
  LucidePencil,
  LucidePlus,
  LucideChevronLeft,
  LucideChevronRight,
  LucideHistory,
  LucideX
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { getAdminChanges } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { AdminContentProps } from '../types/AdminContent';
import { ChangeType } from '@/types/admin-change';
import { format, parseISO } from 'date-fns';
import { AdminChange as AdminChangeBase} from '@/types/admin-change';
// Type
interface FilterOptions {
  tableAffected: string;
  changeType: string;
  adminId: string;
  startDate: string;
  endDate: string;
}

interface AdminChange extends AdminChangeBase {
    admin_name?: string;
}

const changeTypeIcons = {
  'create': <LucidePlus className="h-4 w-4 text-green-500" />,
  'update': <LucidePencil className="h-4 w-4 text-blue-500" />,
  'delete': <LucideTrash className="h-4 w-4 text-red-500" />
};

const changeTypeLabels = {
  'create': 'Created',
  'update': 'Updated',
  'delete': 'Deleted'
};

const formatDateTime = (dateString: string) => {
  try {
    return format(parseISO(dateString), 'MMM d, yyyy h:mm a');
  } catch {
    return dateString;
  }
};

const AdminChanges: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [changes, setChanges] = useState<AdminChange[]>([]);
  const [filteredChanges, setFilteredChanges] = useState<AdminChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedChange, setSelectedChange] = useState<AdminChange | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [tables, setTables] = useState<string[]>([]);
  const [admins, setAdmins] = useState<{id: string, name: string}[]>([]);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  // Filters
  const [filters, setFilters] = useState<FilterOptions>({
    tableAffected: '',
    changeType: '',
    adminId: '',
    startDate: '',
    endDate: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  // Fetch changes
  useEffect(() => {
    fetchChanges();
  }, []);

  // Apply search and filters
  useEffect(() => {
    let filtered = [...changes];
    
    // Apply search term
    if (searchTerm) {
      const lowercaseSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(change => 
        change.admin_name?.toLowerCase().includes(lowercaseSearch) ||
        change.table_affected.toLowerCase().includes(lowercaseSearch) ||
        change.record_id.toString().includes(lowercaseSearch)
      );
    }
    
    // Apply filters
    if (filters.tableAffected) {
      filtered = filtered.filter(change => 
        change.table_affected === filters.tableAffected
      );
    }
    
    if (filters.changeType) {
      filtered = filtered.filter(change => 
        change.change_type === filters.changeType
      );
    }
    
    if (filters.adminId) {
      filtered = filtered.filter(change => 
        change.admin_id === filters.adminId
      );
    }
    
    if (filters.startDate) {
      const start = new Date(filters.startDate);
      filtered = filtered.filter(change => 
        change.changed_at ? new Date(change.changed_at) >= start : false
      );
    }
    
    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59);
      filtered = filtered.filter(change => 
        change.changed_at ? new Date(change.changed_at) <= end : false
      );
    }
    
    setFilteredChanges(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  }, [searchTerm, filters, changes]);

  // Extract unique tables and admins for filters
  useEffect(() => {
    if (changes.length > 0) {
      const uniqueTables = Array.from(new Set(changes.map(change => change.table_affected)));
      setTables(uniqueTables);
      
      const uniqueAdmins = changes.reduce((acc: {id: string, name: string}[], change) => {
        if (change.admin_id && change.admin_name && !acc.some(admin => admin.id === change.admin_id)) {
          acc.push({ id: change.admin_id, name: change.admin_name });
        }
        return acc;
      }, []);
      
      setAdmins(uniqueAdmins);
    }
  }, [changes]);

  const fetchChanges = async () => {
    setLoading(true);
    try {
      const changesData = await getAdminChanges();
      setChanges(changesData);
      setFilteredChanges(changesData);
    } catch (error) {
      console.error('Error fetching admin changes:', error);
    } finally {
      setLoading(false);
    }
  };

  const openDetailsModal = (change: AdminChange) => {
    setSelectedChange(change);
    setIsDetailsModalOpen(true);
  };

  const closeDetailsModal = () => {
    setSelectedChange(null);
    setIsDetailsModalOpen(false);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  const resetFilters = () => {
    setFilters({
      tableAffected: '',
      changeType: '',
      adminId: '',
      startDate: '',
      endDate: '',
    });
    setSearchTerm('');
  };

  const handleFilterChange = (field: keyof FilterOptions, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  // Get current page items
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredChanges.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredChanges.length / itemsPerPage);

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <Typography variant="h4">Admin Change History</Typography>
        
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-1"
          >
            <LucideFilter className="h-4 w-4" />
            {showFilters ? 'Hide Filters' : 'Show Filters'}
          </Button>
          
          <Button 
            variant="outline" 
            size="sm"
            onClick={fetchChanges} 
            className="flex items-center gap-1"
            disabled={loading}
          >
            <LucideRefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>
      
      <div className="p-4 w-full bg-background text-accent flex flex-col gap-6 rounded-xl border py-6 shadow-sm min-w-0">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Input
                placeholder="Search by admin name, table, or record ID..."
                value={searchTerm}
                onChange={handleSearchChange}
                className="pl-10"
              />
              <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
            
            <Select 
              value={String(itemsPerPage)} 
              onValueChange={(value) => setItemsPerPage(Number(value))}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Items per page" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 per page</SelectItem>
                <SelectItem value="25">25 per page</SelectItem>
                <SelectItem value="50">50 per page</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-muted/20 rounded-md">
              <div className="space-y-2">
                <Typography variant="smallText" className="text-muted-foreground">Filter by Table</Typography>
                <Select 
                  value={filters.tableAffected} 
                  onValueChange={(value) => handleFilterChange('tableAffected', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Tables" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Tables</SelectItem>
                    {tables.map((table) => (
                      <SelectItem key={table} value={table}>{table}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Typography variant="smallText" className="text-muted-foreground">Filter by Change Type</Typography>
                <Select 
                  value={filters.changeType} 
                  onValueChange={(value) => handleFilterChange('changeType', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Types</SelectItem>
                    <SelectItem value="create">Created</SelectItem>
                    <SelectItem value="update">Updated</SelectItem>
                    <SelectItem value="delete">Deleted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Typography variant="smallText" className="text-muted-foreground">Filter by Admin</Typography>
                <Select 
                  value={filters.adminId} 
                  onValueChange={(value) => handleFilterChange('adminId', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Admins" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Admins</SelectItem>
                    {admins.map((admin) => (
                      <SelectItem key={admin.id} value={admin.id}>{admin.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Typography variant="smallText" className="text-muted-foreground">Date Range</Typography>
                <div className="flex gap-2">
                  <div>
                    <Input 
                      type="date" 
                      value={filters.startDate}
                      onChange={(e) => handleFilterChange('startDate', e.target.value)}
                    />
                  </div>
                  <div>
                    <Input 
                      type="date" 
                      value={filters.endDate}
                      onChange={(e) => handleFilterChange('endDate', e.target.value)}
                    />
                  </div>
                </div>
              </div>
              
              <div className="md:col-span-2 lg:col-span-4">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={resetFilters}
                  className="flex items-center gap-1"
                >
                  <LucideX className="h-3 w-3" />
                  Clear All Filters
                </Button>
              </div>
            </div>
          )}
        </div>
        
        <Table className='min-w-full text-sm'>
        <TableHeader>
            <TableRow>
            <TableHead>Time</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Admin</TableHead>
            <TableHead>Table</TableHead>
            <TableHead>Record ID</TableHead>
            <TableHead className="text-right">Actions</TableHead>
            </TableRow>
        </TableHeader>
        <TableBody>
            {loading ? (
            <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                <div className="flex justify-center">
                    <LucideRefreshCw className="h-6 w-6 animate-spin text-primary" />
                </div>
                <Typography variant="smallText" className="text-muted-foreground mt-2">
                    Loading change history...
                </Typography>
                </TableCell>
            </TableRow>
            ) : currentItems.length === 0 ? (
            <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                <Typography variant="smallText" className="text-muted-foreground">
                    No changes found
                </Typography>
                </TableCell>
            </TableRow>
            ) : (
            currentItems.map((change) => (
                <TableRow key={change.change_id}>
                <TableCell className="whitespace-nowrap">
                    {formatDateTime(change.changed_at?.toString() ?? '')}
                </TableCell>
                <TableCell>
                    <div className="flex items-center gap-2">
                    {changeTypeIcons[change.change_type]}
                    <span>{changeTypeLabels[change.change_type]}</span>
                    </div>
                </TableCell>
                <TableCell>{change.admin_name}</TableCell>
                <TableCell>{change.table_affected}</TableCell>
                <TableCell>#{change.record_id}</TableCell>
                <TableCell className="text-right">
                    <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openDetailsModal(change)}
                    >
                    <LucideInfo className="h-4 w-4" />
                    <span className="sr-only">View details</span>
                    </Button>
                </TableCell>
                </TableRow>
            ))
            )}
        </TableBody>
        </Table>
        
        {/* Pagination */}
        {!loading && filteredChanges.length > 0 && (
          <div className="flex justify-between items-center mt-4">
            <Typography variant="smallText" className="text-muted-foreground">
              Showing {indexOfFirstItem + 1}-{Math.min(indexOfLastItem, filteredChanges.length)} of {filteredChanges.length} changes
            </Typography>
            
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
              >
                <LucideChevronLeft className="h-4 w-4" />
              </Button>
              
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
              >
                <LucideChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
      
      {/* Change Detail Modal */}
      {selectedChange && (
        <Modal
          isOpen={isDetailsModalOpen}
          onClose={closeDetailsModal}
          title="Change Details"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Change ID</Typography>
                <Typography variant="p">{selectedChange.change_id}</Typography>
              </div>
              
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Type</Typography>
                <div className="flex items-center gap-2 mt-1">
                  {changeTypeIcons[selectedChange.change_type]}
                  <Typography variant="p">{changeTypeLabels[selectedChange.change_type]}</Typography>
                </div>
              </div>
              
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Date & Time</Typography>
                <Typography variant="p">{formatDateTime(selectedChange.changed_at?.toString() ?? '')}</Typography>
              </div>
              
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Admin</Typography>
                <Typography variant="p">{selectedChange.admin_name}</Typography>
              </div>
              
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Table Affected</Typography>
                <Typography variant="p">{selectedChange.table_affected}</Typography>
              </div>
              
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Record ID</Typography>
                <Typography variant="p">#{selectedChange.record_id}</Typography>
              </div>
            </div>
            
            {selectedChange.change_type !== 'create' && selectedChange.old_value && (
              <div>
                <Typography variant="smallText" className="text-muted-foreground">Previous State</Typography>
                <Card className="p-3 overflow-auto max-h-40">
                  <pre className="whitespace-pre-wrap text-sm">
                    {tryFormatJSON(selectedChange.old_value)}
                  </pre>
                </Card>
              </div>
            )}
            
            {selectedChange.change_type !== 'delete' && selectedChange.new_value && (
              <div>
                <Typography variant="smallText" className="text-muted-foreground">
                  {selectedChange.change_type === 'update' ? 'New State' : 'Initial State'}
                </Typography>
                <Card className="p-3 overflow-auto max-h-40">
                  <pre className="whitespace-pre-wrap text-sm">
                    {tryFormatJSON(selectedChange.new_value)}
                  </pre>
                </Card>
              </div>
            )}
            
            <div className="flex justify-end mt-4">
              <Button onClick={closeDetailsModal}>Close</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

// Helper function to try parsing and formatting JSON
const tryFormatJSON = (jsonString: string): string => {
  try {
    const parsed = JSON.parse(jsonString);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return jsonString;
  }
};

export default AdminChanges;