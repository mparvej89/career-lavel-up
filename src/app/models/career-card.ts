import { CareerMilestone } from './milestone';
import { UserType } from './career-profile';
import { CareerProject } from './project';

export interface CareerCard {
  id?: string;
  profileId?: string;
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
  imageUrl: string;
  views: number;
  shares: number;
  status: 'pending' | 'generating' | 'complete' | 'failed';
  createdAt?: any;
  updatedAt?: any;
}
