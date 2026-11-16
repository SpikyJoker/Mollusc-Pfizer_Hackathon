import { AdminChange as AdminChangeLog } from '@/types/admin-change';
import axios from 'axios';


// Array to store changes in memory (for demonstration/mock purposes)
// const changesLog: AdminChangeLog[] = [];

/**
 * Logs an admin change to the system
 * In a real implementation, this would send the change to the backend
 */
export const logAdminChange = async (change: AdminChangeLog): Promise<void> => {
  try {
    // In a real implementation, we would make an API call:
    await axios.post('http://localhost:8000/admin/logs/', change);
    
    // For mock purposes, we'll store in memory
    // changesLog.push({
    //   ...change,
    //   // Add timestamp if this was coming from the backend
    // });
    
    console.log('Admin action logged:', change);
  } catch (error) {
    console.error('Error logging admin change:', error);
  }
};

/**
 * Gets the admin change log
 * In a real implementation, this would fetch from backend
 */
export const getAdminChanges = async (): Promise<AdminChangeLog[]> => {
  try {
    // In a real implementation:
    const response = await axios.get('http://localhost:8000/admin/logs/');
    return response.data;
    
    // For mock purposes:
    // return changesLog;
  } catch (error) {
    console.error('Error fetching admin changes:', error);
    return [];
  }
};

/**
 * Get changes affecting a specific record
 */
export const getRecordChangeHistory = async (tableName: string, recordId: number | string): Promise<AdminChangeLog[]> => {
  try {
    // In a real implementation:
    const response = await axios.get(`http://localhost:8000/admin/changes/${tableName}/${recordId}`);
    return response.data;
    
    // For mock purposes:
    // return changesLog.filter(
    //   change => change.tableAffected === tableName && change.recordId === recordId
    // );
  } catch (error) {
    console.error('Error fetching record change history:', error);
    return [];
  }
};

/**
 * Get changes made by a specific admin
 */
export const getAdminActionHistory = async (adminId: string): Promise<AdminChangeLog[]> => {
  try {
    // In a real implementation:
    const response = await axios.get(`http://localhost:8000/admin/changes/admin/${adminId}`);
    return response.data;
    
    // For mock purposes:
    // return changesLog.filter(change => change.adminId === adminId);
  } catch (error) {
    console.error('Error fetching admin action history:', error);
    return [];
  }
};