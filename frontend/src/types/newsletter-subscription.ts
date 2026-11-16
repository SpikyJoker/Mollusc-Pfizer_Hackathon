export enum SubscriptionStatus {
	Active = 'active',
	Unsubscribed = 'unsubscribed'
}

export interface NewsletterSubscription {
	subscription_id: number;
	email: string;
	status: SubscriptionStatus;
	subscription_date: string;
	unsubscribe_date?: string;
	preferences?: string;
	frequency?: string;
	excluded_tags?: number[];
	created_at?: string;
}
