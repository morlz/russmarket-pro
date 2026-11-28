export type PublishScheduleInput = {
  expectedRevision: number;
};

export type SaveScheduleInput = {
  changes: Array<ShiftChangeInput>;
  expectedRevision: number;
};

export type ScheduleEmployeeRole =
  | 'AGENT';

export type ScheduleTemplateKind =
  | 'DAY'
  | 'EVENING'
  | 'MORNING';

export type ShiftChangeAction =
  | 'CLEAR'
  | 'UPSERT';

export type ShiftChangeInput = {
  action: ShiftChangeAction;
  date: string;
  employeeId: string | number;
  endMinute?: number | null | undefined;
  startMinute?: number | null | undefined;
  templateId?: string | number | null | undefined;
};
