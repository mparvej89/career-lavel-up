export type MilestoneCategory =
  | 'education'
  | 'job'
  | 'promotion'
  | 'project'
  | 'internship'
  | 'award'
  | 'certification'
  | 'leadership'
  | 'business'
  | 'achievement'
  | 'other';

export interface CareerMilestone {
  id: string;
  organization?: string;
  title: string;
  year: number | null;
  category: MilestoneCategory | string;
  description: string;
  status?: 'complete' | 'pending';
}
