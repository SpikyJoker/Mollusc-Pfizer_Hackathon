import { User } from './user';
import { Property } from './property';
import { Consultation } from './consultation';
import { Installation } from './installation';
import { EnergyCalculation } from './energy-calculation';
import { CarbonFootprintCalculation } from './carbon-footprint-calculation';
import { NewsletterSubscription } from './newsletter-subscription';
import { CustomerTicket } from './customer-ticket';


export interface AccountData {
	user: User;
	properties: Property[];
	consultations: Consultation[];
	installations: Installation[];
	energy_calculations: EnergyCalculation[];
	carbon_footprint_calculations: CarbonFootprintCalculation[];
	newsletter: NewsletterSubscription;
    customer_tickets: CustomerTicket[];
}
