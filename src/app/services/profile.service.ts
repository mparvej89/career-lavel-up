import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { CareerProfile, CareerMilestone, UserType, CareerProject } from '../models/card';

export interface LookupResult {
  exists: boolean;
  mobileHash: string;
  profile?: CareerProfile;
  card?: any;
}

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private activeMobileHash: string | null = null;
  private activeMobile: string | null = null;

  constructor() {
    // Restore from localStorage if available in session
    if (typeof window !== 'undefined' && window.localStorage) {
      this.activeMobileHash = localStorage.getItem('career_level_up_mobile_hash');
      this.activeMobile = localStorage.getItem('career_level_up_mobile');
    }
  }

  getActiveMobileHash(): string | null {
    return this.activeMobileHash;
  }

  getActiveMobile(): string | null {
    return this.activeMobile;
  }

  setActiveIdentity(mobile: string, mobileHash: string) {
    this.activeMobile = mobile;
    this.activeMobileHash = mobileHash;
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem('career_level_up_mobile_hash', mobileHash);
      localStorage.setItem('career_level_up_mobile', mobile);
    }
  }

  clearIdentity() {
    this.activeMobile = null;
    this.activeMobileHash = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem('career_level_up_mobile_hash');
      localStorage.removeItem('career_level_up_mobile');
    }
  }

  private getFunctionUrl(functionName: string): string {
    const urls: Record<string, string> = {
      lookupProfile: 'https://lookupprofile-vbe4wo6psa-uc.a.run.app',
      saveProfile: 'https://saveprofile-vbe4wo6psa-uc.a.run.app',
      resetProfile: 'https://resetprofile-vbe4wo6psa-uc.a.run.app'
    };
    return urls[functionName] || `https://us-central1-career-lavel-up.cloudfunctions.net/${functionName}`;
  }

  /**
   * Looks up whether an existing profile exists for the given global mobile number
   */
  async lookupProfile(mobile: string, countryCode: string = '+91'): Promise<LookupResult> {
    const endpoint = this.getFunctionUrl('lookupProfile');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, countryCode })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || `Server returned status ${response.status}`);
      }

      const data: LookupResult = await response.json();
      if (data.mobileHash) {
        this.setActiveIdentity(mobile, data.mobileHash);
      }
      return data;
    } catch (error) {
      console.error('Profile lookup error:', error);
      throw error;
    }
  }

  /**
   * Saves profile draft to prevent data loss across sessions
   */
  async saveProfileDraft(payload: {
    mobileHash: string;
    name?: string;
    headline?: string;
    summary?: string;
    location?: string;
    email?: string;
    linkedinUrl?: string;
    githubUrl?: string;
    websiteUrl?: string;
    userType?: UserType | string;
    milestones?: CareerMilestone[];
    skills?: string[];
    projects?: CareerProject[];
    completionStatus?: 'incomplete' | 'complete';
    pendingStep?: number;
  }): Promise<{ success: boolean; profileId: string }> {
    const endpoint = this.getFunctionUrl('saveProfile');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || `Server returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.warn('Draft save error (will retry):', error);
      throw error;
    }
  }

  /**
   * Resets the profile draft on explicit "Start Over" confirmation
   */
  async resetProfile(mobileHash: string): Promise<void> {
    const endpoint = this.getFunctionUrl('resetProfile');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobileHash })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || `Server returned status ${response.status}`);
      }
    } catch (error) {
      console.error('Reset profile error:', error);
      throw error;
    }
  }
}
