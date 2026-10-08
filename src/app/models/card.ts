export * from './milestone';
export * from './career-profile';
export * from './career-card';
export * from './project';

// Backwards compatibility aliases
export type Milestone = import('./milestone').CareerMilestone;
export type Card = import('./career-card').CareerCard;
export type Project = import('./project').CareerProject;
