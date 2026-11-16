export interface User {
	user_id: string;
	email: string;
	first_name: string;
	last_name: string;
	phone_number?: string;
	is_employee: boolean;
	created_at: string;
	password?: string;
}
