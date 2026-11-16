export enum DocumentType {
	Legal = 'legal',
	Compliance = 'compliance',
	Report = 'report',
	Invoice = 'invoice',
	Receipt = 'receipt',
	Article = 'article'
}

export enum DocumentStatus {
	Active = 'active',
	Archived = 'archived'
}

export interface Document {
	document_id: number;
	document_type: DocumentType;
	title: string;
	content: string;
	version: string;
	status: DocumentStatus;
	expiry_date?: string;
	created_by?: string;
	created_at: string;
	last_modified_by?: string;
	last_modified_at: string;
}
