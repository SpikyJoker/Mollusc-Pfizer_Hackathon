export interface EnergyCalculation {
	calculation_id: number;
	user_id: string;
	property_id: number;
	meter_readings: JSON;
	date: string;
}
