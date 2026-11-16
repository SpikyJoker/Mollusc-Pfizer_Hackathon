export enum ConsultationStatus {
	Scheduled = 'scheduled',
	Completed = 'completed',
	Cancelled = 'cancelled',
	InProgress = 'in_progress'
}

export interface Consultation {
	consultation_id: number;
	property_id: number;
	employee_id?: string;
	consultation_date: string;
	status: ConsultationStatus;
	consultation_notes?: string;
	customer_notes?: string;
	document_path?: string;
	created_at: string;
	property?: {
		address_line1: string;
		address_line2?: string;
		city: string;
		postcode?: string;
	};
}
