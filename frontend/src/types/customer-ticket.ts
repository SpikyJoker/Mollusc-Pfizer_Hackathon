export enum TicketCategory {
	Technical = 'Technical',
	Billing = 'Billing',
	Installation = 'Installation',
	Booking = 'Booking'
}

export enum TicketStatus {
	Open = 'open',
	InProgress = 'in_progress',
	Resolved = 'resolved',
	Closed = 'closed'
}

export enum TicketPriority {
	Low = 'low',
	Medium = 'medium',
	High = 'high',
	Urgent = 'urgent'
}

export interface CustomerTicket {
	ticket_id: number;
	user_id: string;
	assigned_to?: string;
	category: TicketCategory;
	subject: string;
	description: string;
	status: TicketStatus;
	priority: TicketPriority;
	created_at: string;
	updated_at: string;
	resolved_at?: string;
}
