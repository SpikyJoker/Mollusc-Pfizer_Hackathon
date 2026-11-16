export enum InstallationStatus {
	Scheduled = 'scheduled',
	InProgress = 'in_progress',
	Completed = 'completed',
	Cancelled = 'cancelled'
}

export interface Installation {
	installation_id: number;
	property_id: number;
	employee_id?: string;
	installation_date: Date;
	completion_date?: Date;
	status: InstallationStatus;
	installation_notes?: string;
	customer_notes?: string;
	document_path?: string;
	created_at: Date;
	property?: {
		address_line1: string;
		address_line2?: string;
		city: string;
		postcode?: string;
	};
}
