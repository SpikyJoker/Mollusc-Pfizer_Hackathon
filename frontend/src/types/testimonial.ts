export enum TestimonialStatus {
	Approved = 'approved',
	Pending = 'pending',
	Hidden = 'hidden'
}

export interface Testimonial {
	testimonial_id: number;
	customer_name?: string;
	content: string;
	display_priority: number;
	status: TestimonialStatus;
	created_at: string;
	approved_at?: string;
	approved_by?: number;
}
