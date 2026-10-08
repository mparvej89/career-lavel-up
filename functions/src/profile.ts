import * as admin from 'firebase-admin';
import { normalizeGlobalMobile, generateMobileHash } from './utils/hashMobile';

export interface MilestoneInput {
  id?: string;
  organization?: string;
  title: string;
  year?: number | null;
  category: string;
  description: string;
  status?: 'complete' | 'pending';
}

export interface ProjectInput {
  id?: string;
  name: string;
  role?: string;
  year?: number | string;
  techStack?: string[];
  description: string;
  impact?: string;
  linkUrl?: string;
  githubUrl?: string;
}

export interface ProfileInput {
  mobile?: string;
  countryCode?: string;
  mobileHash?: string;
  name?: string;
  headline?: string;
  summary?: string;
  location?: string;
  email?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  userType?: string;
  milestones?: MilestoneInput[];
  skills?: string[];
  projects?: ProjectInput[];
  completionStatus?: 'incomplete' | 'complete';
  pendingStep?: number;
}

/**
 * Lookup profile by global mobile number or mobileHash.
 * Case A (New): Returns { exists: false, mobileHash }
 * Case B (Existing): Returns { exists: true, profile, cardId, cardImageUrl }
 */
export async function handleLookupProfile(reqBody: { mobile?: string; countryCode?: string; mobileHash?: string }) {
  const db = admin.firestore();
  let mobileHash = reqBody.mobileHash?.trim();

  if (!mobileHash && reqBody.mobile) {
    const normalized = normalizeGlobalMobile(reqBody.mobile, reqBody.countryCode);
    if (!normalized) {
      throw new Error('Please enter a valid mobile number with country code (7 to 15 digits).');
    }
    mobileHash = generateMobileHash(normalized);
  }

  if (!mobileHash) {
    throw new Error('Missing mobile number or mobile hash.');
  }

  const profileRef = db.collection('careerProfiles').doc(mobileHash);
  const profileSnap = await profileRef.get();

  if (!profileSnap.exists) {
    return {
      exists: false,
      mobileHash
    };
  }

  const profileData = profileSnap.data();

  // If cardId exists, fetch card status as well
  let cardData: any = null;
  if (profileData?.cardId) {
    const cardSnap = await db.collection('cards').doc(profileData.cardId).get();
    if (cardSnap.exists) {
      cardData = { id: cardSnap.id, ...cardSnap.data() };
    }
  }

  return {
    exists: true,
    mobileHash,
    profile: {
      id: profileSnap.id,
      ...profileData
    },
    card: cardData
  };
}

/**
 * Save / update profile draft atomically.
 */
export async function handleSaveProfile(data: ProfileInput) {
  const db = admin.firestore();
  let mobileHash = data.mobileHash?.trim();

  if (!mobileHash && data.mobile) {
    const normalized = normalizeGlobalMobile(data.mobile, data.countryCode);
    if (!normalized) {
      throw new Error('Please enter a valid mobile number.');
    }
    mobileHash = generateMobileHash(normalized);
  }

  if (!mobileHash) {
    throw new Error('Missing mobile identifier for profile save.');
  }

  const profileRef = db.collection('careerProfiles').doc(mobileHash);

  // Normalize milestones with status
  const cleanMilestones = (data.milestones || []).map((m, idx) => {
    const isComplete = Boolean(
      m.title && m.title.trim().length >= 2 &&
      m.year &&
      m.category &&
      m.description && m.description.trim().length >= 2
    );

    return {
      id: m.id || `milestone_${idx + 1}`,
      organization: m.organization?.trim() || '',
      title: m.title?.trim() || '',
      year: m.year ? Number(m.year) : null,
      category: m.category || 'other',
      description: m.description?.trim() || '',
      status: isComplete ? ('complete' as const) : ('pending' as const)
    };
  });

  const cleanProjects = (data.projects || []).map((p, pIdx) => ({
    id: p.id || `project_${pIdx + 1}`,
    name: p.name?.trim() || '',
    role: p.role?.trim() || '',
    year: p.year ? String(p.year) : '',
    techStack: (p.techStack || []).map(t => t.trim()).filter(Boolean),
    description: p.description?.trim() || '',
    impact: p.impact?.trim() || '',
    linkUrl: p.linkUrl?.trim() || '',
    githubUrl: p.githubUrl?.trim() || ''
  })).filter(p => p.name.length > 0);

  const updatePayload: Record<string, any> = {
    mobileHash,
    userType: data.userType || 'professional',
    name: data.name?.trim() || '',
    headline: data.headline?.trim() || '',
    summary: data.summary?.trim() || '',
    location: data.location?.trim() || '',
    email: data.email?.trim() || '',
    linkedinUrl: data.linkedinUrl?.trim() || '',
    githubUrl: data.githubUrl?.trim() || '',
    websiteUrl: data.websiteUrl?.trim() || '',
    milestones: cleanMilestones,
    skills: (data.skills || []).map(s => s.trim()).filter(Boolean),
    projects: cleanProjects,
    completionStatus: data.completionStatus || 'incomplete',
    pendingStep: data.pendingStep || 1,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  };

  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(profileRef);
    const existingCardId = snap.exists ? snap.data()?.cardId : null;

    if (!snap.exists) {
      transaction.set(profileRef, {
        ...updatePayload,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
    } else {
      transaction.set(profileRef, updatePayload, { merge: true });
    }

    if (existingCardId) {
      const cardRef = db.collection('cards').doc(existingCardId);
      transaction.set(cardRef, {
        name: updatePayload.name,
        headline: updatePayload.headline,
        summary: updatePayload.summary,
        location: updatePayload.location,
        email: updatePayload.email,
        linkedinUrl: updatePayload.linkedinUrl,
        githubUrl: updatePayload.githubUrl,
        websiteUrl: updatePayload.websiteUrl,
        userType: updatePayload.userType,
        milestones: updatePayload.milestones,
        skills: updatePayload.skills,
        projects: updatePayload.projects,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }
  });

  return {
    success: true,
    profileId: mobileHash
  };
}

/**
 * Reset profile draft on explicit "Start Over" confirmation.
 */
export async function handleResetProfile(reqBody: { mobileHash?: string; mobile?: string; countryCode?: string }) {
  const db = admin.firestore();
  let mobileHash = reqBody.mobileHash?.trim();

  if (!mobileHash && reqBody.mobile) {
    const normalized = normalizeGlobalMobile(reqBody.mobile, reqBody.countryCode);
    if (normalized) {
      mobileHash = generateMobileHash(normalized);
    }
  }

  if (!mobileHash) {
    throw new Error('Missing mobile hash for reset.');
  }

  const profileRef = db.collection('careerProfiles').doc(mobileHash);
  await profileRef.set({
    mobileHash,
    name: '',
    headline: '',
    userType: 'professional',
    milestones: [
      {
        id: 'milestone_1',
        title: '',
        organization: '',
        year: new Date().getFullYear(),
        category: 'job',
        description: '',
        status: 'pending'
      }
    ],
    skills: ['Problem Solving', 'Leadership', 'Communication'],
    completionStatus: 'incomplete',
    pendingStep: 1,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  return { success: true, message: 'Draft reset successfully.' };
}
