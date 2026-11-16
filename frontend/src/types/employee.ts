export enum EmployeeStatus {
	Active = 'active',
	Inactive = 'inactive',
	OnLeave = 'on_leave'
}

export interface Employee {
	employee_id: string;
	user_id: string;
	position: string;
	manager_id?: string;
	access_rights: string;
	status: EmployeeStatus;
	last_login?: string;
}
