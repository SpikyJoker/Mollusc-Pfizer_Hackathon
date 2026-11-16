

export enum ChangeType {
  Create = 'create',
  Update = 'update',
  Delete = 'delete'
}
export type ChangeTypeAsType = typeof ChangeType[keyof typeof ChangeType];

export interface AdminChange {
  change_id?: number;
  admin_id: string;
  change_type: ChangeType;
  changed_at?: Date;
  table_affected: string;
  record_id: string;
  old_value?: string;
  new_value?: string;
}
