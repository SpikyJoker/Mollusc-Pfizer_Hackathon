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
  LucideSearch, 
  LucideEdit, 
  LucideCheck, 
  LucideX,
  LucideMessageSquare,
  LucideClock,
  LucideUserCircle,
  LucideTag,
  LucideFilter,
  LucideRefreshCw,
  LucideChevronLeft,
  LucideChevronRight
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { logAdminChange } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { AdminContentProps } from '../types/AdminContent';
import { ChangeType } from '@/types/admin-change';

// Types
enum TicketCategory {
  Technical = "Technical",
  Billing = "Billing",
  Installation = "Installation"
}

enum TicketStatus {
  Open = "open",
  InProgress = "in_progress",
  Resolved = "resolved",
  Closed = "closed"
}

enum TicketPriority {
  Low = "low",
  Medium = "medium",
  High = "high",
  Urgent = "urgent"
}

interface Ticket {
  ticket_id: number;
  user_id: number;
  assigned_to: number | null;
  category: TicketCategory;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  user?: User;
  assigned_employee?: Employee;
}

interface User {
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string;
}

interface Employee {
  employee_id: number;
  user_id: number;
  position: string;
  first_name?: string;
  last_name?: string;
}

interface EmployeeWithUser extends Employee {
  user: User;
}

interface TicketReply {
  reply_id: number;
  ticket_id: number;
  user_id: number;
  message: string;
  created_at: string;
  is_internal: boolean;
  user: {
    first_name: string;
    last_name: string;
    is_employee: boolean;
  };
}

const TicketManagement: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [filteredTickets, setFilteredTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isTicketDetailOpen, setIsTicketDetailOpen] = useState(false);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [isInternalReply, setIsInternalReply] = useState(false);
  const [ticketReplies, setTicketReplies] = useState<TicketReply[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesWithUsers, setEmployeesWithUsers] = useState<EmployeeWithUser[]>([]);
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  
  // Fetch tickets data
  useEffect(() => {
    const fetchTickets = async () => {
      try {
        setLoading(true);
        // Make real API calls instead of using mock data
        const ticketResponse = await axios.get('http://localhost:8000/admin/tickets/');
        const employeeResponse = await axios.get('http://localhost:8000/admin/employees/');
        
        // Fetch employee user data to get first and last names
        const employeesData = employeeResponse.data;
        let employeesWithUserData: EmployeeWithUser[] = [];
        
        // For each employee, fetch their user profile to get name information
        for (const employee of employeesData) {
          try {
            const userResponse = await axios.get(`http://localhost:8000/users/${employee.user_id}`);
            employeesWithUserData.push({
              ...employee,
              user: userResponse.data
            });
          } catch (error) {
            console.error(`Failed to fetch user data for employee ${employee.employee_id}:`, error);
          }
        }
        
        setEmployeesWithUsers(employeesWithUserData);
        setEmployees(employeesData);

        // Enrich tickets with employee names
        const enrichedTickets = ticketResponse.data.map((ticket: Ticket) => {
          if (ticket.assigned_to) {
            const employeeWithUser = employeesWithUserData.find(
              emp => emp.employee_id === ticket.assigned_to
            );
            
            if (employeeWithUser) {
              return {
                ...ticket,
                assigned_employee: {
                  ...ticket.assigned_employee,
                  first_name: employeeWithUser.user.first_name,
                  last_name: employeeWithUser.user.last_name
                }
              };
            }
          }
          return ticket;
        });
        
        setTickets(enrichedTickets);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching tickets:', error);
        setChangeError('Failed to load ticket data');
        setLoading(false);
      }
    };
    
    fetchTickets();
  }, []);
  
  // Apply filters and search
  useEffect(() => {
    let result = [...tickets];
    
    // Apply status filter
    if (statusFilter !== 'all') {
      result = result.filter(ticket => ticket.status === statusFilter);
    }
    
    // Apply category filter
    if (categoryFilter !== 'all') {
      result = result.filter(ticket => ticket.category === categoryFilter);
    }
    
    // Apply priority filter
    if (priorityFilter !== 'all') {
      result = result.filter(ticket => ticket.priority === priorityFilter);
    }
    
    // Apply search term
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      result = result.filter(ticket => 
        ticket.subject.toLowerCase().includes(searchLower) ||
        ticket.description.toLowerCase().includes(searchLower) ||
        ticket.ticket_id.toString().includes(searchLower) ||
        (ticket.user && `${ticket.user.first_name} ${ticket.user.last_name}`.toLowerCase().includes(searchLower))
      );
    }
    
    setFilteredTickets(result);
    // Reset to first page when filters change
    setPage(1);
  }, [tickets, searchTerm, statusFilter, categoryFilter, priorityFilter]);
  
  // Calculate pagination
  const totalPages = Math.ceil(filteredTickets.length / perPage);
  const paginatedTickets = filteredTickets.slice(
    (page - 1) * perPage,
    page * perPage
  );
  
  // Open ticket details
  const openTicketDetails = async (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setIsTicketDetailOpen(true);
    
    try {
      // Fetch actual ticket replies from the API
      const response = await axios.get(`http://localhost:8000/tickets/${ticket.ticket_id}/replies`);
      setTicketReplies(response.data);
    } catch (error) {
      console.error('Error fetching ticket replies:', error);
      setTicketReplies([]); // Set empty array on error
    }
  };
  
  // Close details modal
  const closeTicketDetails = () => {
    setIsTicketDetailOpen(false);
    setSelectedTicket(null);
    setReplyMessage('');
    setIsInternalReply(false);
  };
  
  // Submit reply to ticket
  const handleSubmitReply = async () => {
    if (!selectedTicket || !replyMessage.trim() || !currentUser) {
      return;
    }
    
    try {
      // Submit the reply via API
      const response = await axios.post(`http://localhost:8000/tickets/${selectedTicket.ticket_id}/replies`, {
        ticket_id: selectedTicket.ticket_id,
        user_id: currentUser.user_id,
        message: replyMessage,
        is_internal: isInternalReply
      });
      
      // Add the new reply to the local state
      setTicketReplies([...ticketReplies, response.data]);
      setReplyMessage('');
      
      // Log admin action
      logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Create,
        table_affected: 'TicketReplies',
        record_id: response.data.reply_id,
        new_value: JSON.stringify({
          ticket_id: selectedTicket.ticket_id,
          message: isInternalReply ? '[INTERNAL NOTE]' : replyMessage
        }),
        old_value: undefined
      });
      setChangeSuccess('Reply added successfully');
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error submitting reply:', error);
      setChangeError('Failed to submit reply');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Update ticket status
  const updateTicketStatus = async (ticketId: number, newStatus: TicketStatus) => {
    if (!currentUser) return;
    
    try {
      const ticketToUpdate = tickets.find(t => t.ticket_id === ticketId);
      if (!ticketToUpdate) return;
      
      const oldStatus = ticketToUpdate.status;
      
      // Make real API call to update ticket status
      await axios.put(`http://localhost:8000/admin/tickets/${ticketId}`, {
        status: newStatus
      });
      
      // Update local state after successful API call
      const updatedTickets = tickets.map(ticket => 
        ticket.ticket_id === ticketId
          ? { ...ticket, status: newStatus }
          : ticket
      );
      
      setTickets(updatedTickets);
      
      if (selectedTicket?.ticket_id === ticketId) {
        setSelectedTicket({ ...selectedTicket, status: newStatus });
      }
      
      // Log admin change
      logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'CustomerTickets',
        record_id: ticketId?.toString() || '',
        new_value: JSON.stringify({ status: newStatus }),
        old_value: JSON.stringify({ status: oldStatus }),
      });
      
      setChangeSuccess(`Ticket #${ticketId} status updated to ${newStatus}`);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating ticket status:', error);
      setChangeError('Failed to update ticket status');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Update ticket priority
  const updateTicketPriority = async (ticketId: number, newPriority: TicketPriority) => {
    if (!currentUser) return;
    
    try {
      const ticketToUpdate = tickets.find(t => t.ticket_id === ticketId);
      if (!ticketToUpdate) return;
      
      const oldPriority = ticketToUpdate.priority;
      
      // Make real API call to update ticket priority
      await axios.put(`http://localhost:8000/admin/tickets/${ticketId}`, {
        priority: newPriority
      });
      
      // Update local state after successful API call
      const updatedTickets = tickets.map(ticket => 
        ticket.ticket_id === ticketId
          ? { ...ticket, priority: newPriority }
          : ticket
      );
      
      setTickets(updatedTickets);
      
      if (selectedTicket?.ticket_id === ticketId) {
        setSelectedTicket({ ...selectedTicket, priority: newPriority });
      }
      
      // Log admin change
      logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'CustomerTickets',
        record_id: ticketId?.toString() || '',
        new_value: JSON.stringify({ priority: newPriority }),
        old_value: JSON.stringify({ priority: oldPriority }),
      });
      
      setChangeSuccess(`Ticket #${ticketId} priority updated to ${newPriority}`);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error updating ticket priority:', error);
      setChangeError('Failed to update ticket priority');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Assign ticket to employee
  const assignTicket = async (ticketId: number, employeeId: number | null) => {
    if (!currentUser) return;
    
    try {
      const ticketToUpdate = tickets.find(t => t.ticket_id === ticketId);
      if (!ticketToUpdate) return;
      
      const oldAssignee = ticketToUpdate.assigned_to;
      
      // Make real API call to assign the ticket
      await axios.put(`http://localhost:8000/admin/tickets/${ticketId}`, {
        assigned_to: employeeId
      });
      
      // Find the employee with user data for display purposes
      const employeeWithUser = employeeId 
        ? employeesWithUsers.find(e => e.employee_id === employeeId)
        : undefined;
      
      // Update local state after successful API call
      const updatedTickets = tickets.map(ticket => 
        ticket.ticket_id === ticketId
          ? { 
              ...ticket, 
              assigned_to: employeeId,
              assigned_employee: employeeWithUser ? {
                ...ticket.assigned_employee,
                employee_id: employeeWithUser.employee_id,
                user_id: employeeWithUser.user_id,
                position: employeeWithUser.position,
                first_name: employeeWithUser.user.first_name,
                last_name: employeeWithUser.user.last_name,
              } : undefined
            }
          : ticket
      );
      
      setTickets(updatedTickets);
      
      if (selectedTicket?.ticket_id === ticketId) {
        setSelectedTicket({ 
          ...selectedTicket, 
          assigned_to: employeeId,
          assigned_employee: employeeWithUser ? {
            ...selectedTicket.assigned_employee,
            employee_id: employeeWithUser.employee_id,
            user_id: employeeWithUser.user_id,
            position: employeeWithUser.position,
            first_name: employeeWithUser.user.first_name,
            last_name: employeeWithUser.user.last_name,
          } : undefined
        });
      }
      
      // Log admin change
      logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'CustomerTickets',
        record_id: ticketId?.toString() || '',
        new_value: JSON.stringify({ assigned_to: employeeId }),
        old_value: JSON.stringify({ assigned_to: oldAssignee }),
      });
      
      const employeeName = employeeWithUser 
        ? `${employeeWithUser.user.first_name} ${employeeWithUser.user.last_name}`
        : 'no one';
      setChangeSuccess(`Ticket #${ticketId} assigned to ${employeeName}`);
      setTimeout(() => setChangeSuccess(null), 3000);
      
    } catch (error) {
      console.error('Error assigning ticket:', error);
      setChangeError('Failed to assign ticket');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Reset filters
  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setPriorityFilter('all');
  };
  
  // Format date
  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString() + ' ' + 
           new Date(dateString).toLocaleTimeString();
  };
  
  // Get priority class
  const getPriorityClass = (priority: TicketPriority): string => {
    switch (priority) {
      case TicketPriority.Low:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300';
      case TicketPriority.Medium:
        return 'bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-300';
      case TicketPriority.High:
        return 'bg-orange-100 text-orange-800 dark:bg-orange-800 dark:text-orange-300';
      case TicketPriority.Urgent:
        return 'bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-300';
    }
  };
  
  // Get status class
  const getStatusClass = (status: TicketStatus): string => {
    switch (status) {
      case TicketStatus.Open:
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case TicketStatus.InProgress:
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case TicketStatus.Resolved:
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case TicketStatus.Closed:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">Loading ticket data...</div>;
  }

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Typography variant="h2">Support Tickets</Typography>
      </div>
      
      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            type="search"
            placeholder="Search tickets..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="flex flex-wrap gap-2">
          <select 
            className="h-9 rounded-md border border-input px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {Object.values(TicketStatus).map((status) => (
              <option key={status} value={status}>{status.replace('_', ' ')}</option>
            ))}
          </select>
          
          <select 
            className="h-9 rounded-md border border-input px-3 text-sm"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {Object.values(TicketCategory).map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          
          <select 
            className="h-9 rounded-md border border-input px-3 text-sm"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="all">All Priorities</option>
            {Object.values(TicketPriority).map((priority) => (
              <option key={priority} value={priority}>{priority}</option>
            ))}
          </select>
          
          <Button 
            variant="outline" 
            size="icon" 
            onClick={resetFilters}
            title="Reset Filters"
          >
            <LucideRefreshCw className="h-4 w-4" />
          </Button>
        </div>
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
      
      {/* Tickets table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">ID</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Assigned To</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedTickets.length > 0 ? (
                paginatedTickets.map((ticket) => (
                  <TableRow key={ticket.ticket_id}>
                    <TableCell>{ticket.ticket_id}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{ticket.subject}</TableCell>
                    <TableCell>
                      {ticket.user 
                        ? `${ticket.user.first_name} ${ticket.user.last_name}` 
                        : `User #${ticket.user_id}`}
                    </TableCell>
                    <TableCell>{ticket.category}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs ${getStatusClass(ticket.status)}`}>
                        {ticket.status === TicketStatus.InProgress 
                          ? 'In Progress' 
                          : ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs ${getPriorityClass(ticket.priority)}`}>
                        {ticket.priority.charAt(0).toUpperCase() + ticket.priority.slice(1)}
                      </span>
                    </TableCell>
                    <TableCell title={formatDate(ticket.created_at)}>
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {ticket.assigned_employee
                        ? `${ticket.assigned_employee.first_name} ${ticket.assigned_employee.last_name}`
                        : 'Unassigned'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openTicketDetails(ticket)}
                      >
                        <LucideMessageSquare className="h-3.5 w-3.5 mr-1" />
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    No tickets found matching your filters
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
      
      {/* Pagination */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-muted-foreground">
          Showing {Math.min((page - 1) * perPage + 1, filteredTickets.length)} to{' '}
          {Math.min(page * perPage, filteredTickets.length)} of{' '}
          {filteredTickets.length} entries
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
            Page {page} of {Math.max(1, totalPages)}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          >
            <LucideChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Ticket Detail Modal */}
      <Modal
        isOpen={isTicketDetailOpen}
        onClose={closeTicketDetails}
        title={`Ticket #${selectedTicket?.ticket_id} - ${selectedTicket?.subject}`}
        size="lg"
      >
        {selectedTicket && (
          <div className="space-y-6">
            {/* Ticket Details */}
            <div className="border rounded-md p-4">
              <div className="grid gap-4 sm:grid-cols-2 mb-4">
                <div>
                  <p className="text-sm font-medium mb-1">Customer</p>
                  <p className="text-sm flex items-center">
                    <LucideUserCircle className="h-4 w-4 mr-1" />
                    {selectedTicket.user 
                      ? `${selectedTicket.user.first_name} ${selectedTicket.user.last_name}` 
                      : `User #${selectedTicket.user_id}`}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Created</p>
                  <p className="text-sm flex items-center">
                    <LucideClock className="h-4 w-4 mr-1" />
                    {formatDate(selectedTicket.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Category</p>
                  <p className="text-sm flex items-center">
                    <LucideTag className="h-4 w-4 mr-1" />
                    {selectedTicket.category}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Last Updated</p>
                  <p className="text-sm">
                    {formatDate(selectedTicket.updated_at)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Status</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedTicket.status}
                    onChange={(e) => updateTicketStatus(
                      selectedTicket.ticket_id, 
                      e.target.value as TicketStatus
                    )}
                  >
                    {Object.values(TicketStatus).map(status => (
                      <option key={status} value={status}>
                        {status === TicketStatus.InProgress 
                          ? 'In Progress' 
                          : status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Priority</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedTicket.priority}
                    onChange={(e) => updateTicketPriority(
                      selectedTicket.ticket_id, 
                      e.target.value as TicketPriority
                    )}
                  >
                    {Object.values(TicketPriority).map(priority => (
                      <option key={priority} value={priority}>
                        {priority.charAt(0).toUpperCase() + priority.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Assigned To</p>
                  <select 
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={selectedTicket.assigned_to || ''}
                    onChange={(e) => assignTicket(
                      selectedTicket.ticket_id, 
                      e.target.value ? parseInt(e.target.value) : null
                    )}
                  >
                    <option value="">Unassigned</option>
                    {employeesWithUsers.map(employee => (
                      <option key={employee.employee_id} value={employee.employee_id}>
                        {employee.user.first_name} {employee.user.last_name} ({employee.position})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedTicket.resolved_at && (
                  <div>
                    <p className="text-sm font-medium mb-1">Resolved</p>
                    <p className="text-sm">
                      {formatDate(selectedTicket.resolved_at)}
                    </p>
                  </div>
                )}
              </div>
              
              <div>
                <p className="text-sm font-medium mb-1">Description</p>
                <p className="text-sm p-3 bg-gray-50 rounded-md dark:bg-gray-900">
                  {selectedTicket.description}
                </p>
              </div>
            </div>
            
            {/* Ticket Conversation */}
            <div>
              <h4 className="font-medium mb-3">Conversation</h4>
              <div className="space-y-4 mb-4 max-h-64 overflow-y-auto p-1">
                {/* Original ticket as first message */}
                <div className="border rounded-md p-3">
                  <div className="flex justify-between items-center mb-1">
                    <p className="text-sm font-medium">
                      {selectedTicket.user 
                        ? `${selectedTicket.user.first_name} ${selectedTicket.user.last_name}` 
                        : `User #${selectedTicket.user_id}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(selectedTicket.created_at)}
                    </p>
                  </div>
                  <p className="text-sm">{selectedTicket.description}</p>
                </div>
                
                {/* Ticket replies */}
                {ticketReplies.map(reply => (
                  <div 
                    key={reply.reply_id} 
                    className={`border rounded-md p-3 ${
                      reply.is_internal ? 'bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800' : ''
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center">
                        <p className="text-sm font-medium">
                          {`${reply.user.first_name} ${reply.user.last_name}`}
                          {reply.user.is_employee && (
                            <span className="ml-2 inline-block bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded dark:bg-blue-900 dark:text-blue-300">
                              Staff
                            </span>
                          )}
                        </p>
                        {reply.is_internal && (
                          <span className="ml-2 inline-block bg-yellow-100 text-yellow-800 text-xs px-2 py-0.5 rounded dark:bg-yellow-900 dark:text-yellow-300">
                            Internal Note
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(reply.created_at)}
                      </p>
                    </div>
                    <p className="text-sm">{reply.message}</p>
                  </div>
                ))}
                
                {ticketReplies.length === 0 && (
                  <p className="text-sm text-center text-muted-foreground py-4">
                    No replies yet
                  </p>
                )}
              </div>
              
              {/* Reply form */}
              <div className="space-y-3">
                <textarea
                  className="w-full h-24 rounded-md border border-input px-3 py-2 text-sm"
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="Type your response here..."
                />
                
                <div className="flex justify-between items-center">
                  <label className="flex items-center">
                    <input 
                      type="checkbox"
                      checked={isInternalReply}
                      onChange={() => setIsInternalReply(!isInternalReply)}
                      className="mr-2"
                    />
                    <span className="text-sm">Internal note (not visible to customer)</span>
                  </label>
                  
                  <Button 
                    variant="default"
                    disabled={!replyMessage.trim()}
                    onClick={handleSubmitReply}
                  >
                    Send Response
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default TicketManagement;