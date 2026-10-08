import { Injectable } from '@angular/core';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  Firestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  updateDoc,
  onSnapshot,
  increment,
  serverTimestamp,
  Unsubscribe,
  connectFirestoreEmulator
} from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { CareerCard, Milestone } from '../models/card';

@Injectable({
  providedIn: 'root'
})
export class CardService {
  private app: FirebaseApp;
  private db: Firestore;

  constructor() {
    this.app = getApps().length === 0 ? initializeApp(environment.firebase) : getApp();
    this.db = getFirestore(this.app);

    if (environment.useEmulators) {
      try {
        connectFirestoreEmulator(this.db, 'localhost', 8080);
      } catch {
        // Emulator already connected
      }
    }
  }

  /**
   * Creates a new CareerCard document in Firestore with pending status
   */
  async createCard(cardData: {
    name: string;
    headline?: string;
    userType: string;
    milestones: Milestone[];
    skills: string[];
  }): Promise<string> {
    try {
      const cardsCol = collection(this.db, 'cards');
      const newCard: Omit<CareerCard, 'id'> = {
        name: cardData.name.trim(),
        headline: cardData.headline?.trim() || '',
        userType: cardData.userType,
        milestones: cardData.milestones.map((m, idx) => ({
          id: m.id || `milestone_${idx + 1}`,
          organization: m.organization?.trim() || '',
          title: m.title.trim(),
          year: Number(m.year),
          category: m.category,
          description: m.description.trim(),
          status: m.status || 'complete'
        })),
        skills: cardData.skills.map(s => s.trim()).filter(Boolean),
        imageUrl: '',
        views: 0,
        shares: 0,
        status: 'pending',
        createdAt: serverTimestamp()
      };

      const docRef = await addDoc(cardsCol, newCard);
      return docRef.id;
    } catch (error) {
      console.error('Error creating card document:', error);
      throw error;
    }
  }

  /**
   * Fetches a card by ID (single read)
   */
  async getCard(cardId: string): Promise<CareerCard | null> {
    try {
      const docRef = doc(this.db, 'cards', cardId);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return { id: snapshot.id, ...snapshot.data() } as CareerCard;
    } catch (error) {
      console.error('Error reading card:', error);
      throw error;
    }
  }

  /**
   * Fetches the last completed cards for showcase
   */
  async getRecentCards(limitCount: number = 3): Promise<CareerCard[]> {
    try {
      const cardsCol = collection(this.db, 'cards');
      const q = query(
        cardsCol,
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      );
      const snap = await getDocs(q);
      const list: CareerCard[] = [];
      snap.forEach(d => {
        const data = d.data() as Partial<CareerCard>;
        if (data && data.name && data.milestones && data.milestones.length > 0) {
          list.push({ id: d.id, ...data } as CareerCard);
        }
      });
      return list;
    } catch (error) {
      console.warn('Error fetching recent cards:', error);
      return [];
    }
  }

  /**
   * Subscribes to card document changes for real-time status updates
   */
  listenToCard(cardId: string, callback: (card: CareerCard | null) => void): Unsubscribe {
    const docRef = doc(this.db, 'cards', cardId);
    return onSnapshot(
      docRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          callback(null);
        } else {
          callback({ id: snapshot.id, ...snapshot.data() } as CareerCard);
        }
      },
      (error) => {
        console.error('Error listening to card updates:', error);
        callback(null);
      }
    );
  }

  /**
   * Increments view count (once per browser session)
   */
  async incrementViews(cardId: string): Promise<void> {
    const sessionKey = `career-card-viewed-${cardId}`;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        if (sessionStorage.getItem(sessionKey)) {
          return;
        }
        sessionStorage.setItem(sessionKey, '1');
      }

      const docRef = doc(this.db, 'cards', cardId);
      await updateDoc(docRef, {
        views: increment(1)
      });
    } catch (error) {
      console.warn('Could not increment card views:', error);
    }
  }

  /**
   * Increments share count
   */
  async incrementShares(cardId: string): Promise<void> {
    try {
      const docRef = doc(this.db, 'cards', cardId);
      await updateDoc(docRef, {
        shares: increment(1)
      });
    } catch (error) {
      console.warn('Could not increment card shares:', error);
    }
  }

  /**
   * Triggers the Cloud Function image generation
   */
  async triggerCardGeneration(
    id: string,
    options?: { isProfileId?: boolean; forceRegenerate?: boolean }
  ): Promise<{ success: boolean; cardId?: string; imageUrl?: string; error?: string }> {
    const endpoint = 'https://generatecard-vbe4wo6psa-uc.a.run.app';

    const payload: any = {};
    if (options?.isProfileId) {
      payload.profileId = id;
    } else {
      payload.cardId = id;
    }
    if (options?.forceRegenerate) {
      payload.forceRegenerate = true;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `Server returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Trigger generation error:', error);
      throw error;
    }
  }
}
