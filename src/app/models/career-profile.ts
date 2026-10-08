import { CareerMilestone } from './milestone';
import { CareerProject } from './project';

export type UserType =
  | 'student'
  | 'professional'
  | 'freelancer'
  | 'founder'
  | 'other';

export interface CareerProfile {
  id?: string;
  mobileHash: string;
  userType: UserType | string;
  name: string;
  headline?: string;
  summary?: string;
  location?: string;
  email?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  milestones: CareerMilestone[];
  skills: string[];
  projects?: CareerProject[];
  completionStatus: 'incomplete' | 'complete';
  pendingStep?: number;
  cardId?: string;
  createdAt?: any;
  updatedAt?: any;
}
