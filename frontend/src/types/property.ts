export enum RoofProfile {
	Sloped = 'Sloped',
	SteepSloped = 'Steep-Sloped',
	Flat = 'Flat',
	Dome = 'Dome', 
	Other = 'Other'
}

export interface Property {
	property_id: number;
	user_id: string;
	address_line1: string;
	address_line2?: string;
	city: string;
	postcode: string;
	property_type: string;
	roof_size?: number;
	roof_profile?: RoofProfile;
	created_at: string;
}
