import React, { useState, useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Card } from '@/components/ui/card';
import { LucideUsers, LucideTicket, LucideCalendar, LucideAlertCircle } from 'lucide-react';
import axios from 'axios';
import { AdminContentComponents } from './types/AdminContent';
import { TicketStatus } from '@/types/customer-ticket';
interface DashboardStats {
  users: number;
  tickets: {
    open: number | 0;
    in_progress: number | 0;
    resolved: number | 0;
    closed: number | 0;
  };
  bookings: {
    consultations: number;
    installations: number;
    upcoming: number;
  };
  recentActivity: AdminActivity[];
}

interface AdminActivity {
  id: number;
  adminName: string;
  action: string;
  target: string;
  timestamp: string;
}

// // Mock data until backend is connected
// const mockDashboardData: DashboardStats = {
//   users: 128,
//   tickets: {
//     total: 45,
//     open: 12,
//     inProgress: 8,
//     resolved: 20,
//     closed: 5,
//   },
//   bookings: {
//     consultations: 37,
//     installations: 24,
//     upcoming: 15,
//   },
//   recentActivity: [
//     { 
//       id: 1, 
//       adminName: 'Jane Smith', 
//       action: 'updated', 
//       target: 'ticket #45', 
//       timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString() 
//     },
//     { 
//       id: 2, 
//       adminName: 'Mike Jones', 
//       action: 'created', 
//       target: 'user account for John Davis', 
//       timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString() 
//     },
//     { 
//       id: 3, 
//       adminName: 'Jane Smith', 
//       action: 'modified', 
//       target: 'booking #37', 
//       timestamp: new Date(Date.now() - 1000 * 60 * 240).toISOString() 
//     },
//     { 
//       id: 4, 
//       adminName: 'Mike Jones', 
//       action: 'deleted', 
//       target: 'article #12', 
//       timestamp: new Date(Date.now() - 1000 * 60 * 300).toISOString() 
//     },
//   ]
// };

const AdminHome: React.FC<AdminContentComponents> = ({employeeData}) => {
  const [stats, setStats] = useState<DashboardStats>({} as DashboardStats);
  const [loading, setLoading] = useState<boolean>(true);
  
  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        const response = await axios.get('http://localhost:8000/admin/dashboard/stats/');
        console.log('Response from API:', response.data);
        const stats = response.data as DashboardStats;
        console.log('Fetched dashboard stats:', stats);
        setStats(stats);
        // Mock data
        // setStats(mockDashboardData);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        setLoading(false);
      }
    };
    
    fetchDashboardStats();
  }, []);
  
  const formatTimeDifference = (timestamp: string) => {
    const now = new Date();
    const time = new Date(timestamp);
    const diffInMinutes = Math.floor((now.getTime() - time.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours} hr ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };
  
  if (loading) {
    return <div className="flex justify-center items-center h-full">Loading dashboard...</div>;
  }
  
  return (
    <div className="space-y-8">
      <Typography variant="h2">Admin Home</Typography>
      
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Users Card */}
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <Typography variant="smallText" className="text-muted-foreground">
                Total Users
              </Typography>
              <Typography variant="h2" className="mt-2 mb-4">
                {stats.users}
              </Typography>
              <Typography variant="p" className="text-sm">
                Active user accounts in the system
              </Typography>
            </div>
            <div className="bg-primary/10 p-3 rounded-full">
              <LucideUsers className="h-6 w-6 text-primary" />
            </div>
          </div>
        </Card>
        
        {/* Tickets Card */}
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <Typography variant="smallText" className="text-muted-foreground">
                Open Tickets
              </Typography>
              <Typography variant="h2" className="mt-2 mb-4">
                {((stats.tickets?.open || 0) + (stats.tickets?.in_progress || 0))}
              </Typography>
              <Typography variant="p" className="text-sm">
                {stats.tickets ? Object.values(stats.tickets).reduce((sum, count) => sum + (count || 0), 0) : 0} total tickets in system
              </Typography>
            </div>
            <div className="bg-primary/10 p-3 rounded-full">
              <LucideTicket className="h-6 w-6 text-primary" />
            </div>
          </div>
        </Card>
        
        {/* Bookings Card */}
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <Typography variant="smallText" className="text-muted-foreground">
                Upcoming Bookings
              </Typography>
              <Typography variant="h2" className="mt-2 mb-4">
                {stats.bookings.upcoming}
              </Typography>
              <Typography variant="p" className="text-sm">
                {stats.bookings.consultations + stats.bookings.installations} total bookings
              </Typography>
            </div>
            <div className="bg-primary/10 p-3 rounded-full">
              <LucideCalendar className="h-6 w-6 text-primary" />
            </div>
          </div>
        </Card>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Ticket Status */}
        <Card className="p-6">
          <Typography variant="h5" className="mb-4">Ticket Status</Typography>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                <span>Open</span>
              </div>
              <Typography variant="p" className="font-semibold">
                {stats.tickets.open || 0}
              </Typography>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                <span>In Progress</span>
              </div>
              <Typography variant="p" className="font-semibold">
                {stats.tickets.in_progress || 0}
              </Typography>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
                <span>Resolved</span>
              </div>
              <Typography variant="p" className="font-semibold">
                {stats.tickets.resolved || 0}
              </Typography>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-gray-500"></div>
                <span>Closed</span>
              </div>
              <Typography variant="p" className="font-semibold">
                {stats.tickets.closed}
              </Typography>
            </div>
          </div>
        </Card>
        
        {/* Recent Activity */}
        {/* <Card className="p-6">
          <Typography variant="h5" className="mb-4">Recent Activity</Typography>
          <div className="space-y-4">
            {stats.recentActivity.map(activity => (
              <div key={activity.id} className="border-b pb-3 last:border-0">
                <div className="flex justify-between">
                  <Typography variant="p" className="font-medium">
                    {activity.adminName} {activity.action} {activity.target}
                  </Typography>
                  <Typography variant="smallText" className="text-muted-foreground">
                    {formatTimeDifference(activity.timestamp)}
                  </Typography>
                </div>
              </div>
            ))}
          </div>
        </Card> */}
      </div>
      
      {/* Status Alerts */}
      <Card className="p-6 border-l-4 border-l-amber-500 bg-amber-50 dark:bg-transparent">
        <div className="flex gap-4 items-start">
          <LucideAlertCircle className="h-6 w-6 text-amber-500 flex-shrink-0" />
          <div>
            <Typography variant="h5" className="text-amber-800 dark:text-amber-400">
              System Notifications
            </Typography>
            <Typography variant="p" className="mt-1">
              There are {stats.tickets.open} open support tickets that require attention.
            </Typography>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default AdminHome;