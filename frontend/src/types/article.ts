export enum ArticleStatus {
	Draft = 'draft',
	Published = 'published',
	Archived = 'archived'
}

export interface Article {
	article_id: number;
	title: string;
	content: string;
	author_id?: string;
	status: ArticleStatus;
	tags?: number[];
	created_at: string;
	last_modified_by?: number;
	last_modified_at: string;
}
