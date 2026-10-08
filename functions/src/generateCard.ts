import * as admin from 'firebase-admin';
import * as puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

export interface Milestone {
  id?: string;
  organization?: string;
  title: string;
  year: number;
  category: string;
  description: string;
  status?: 'complete' | 'pending';
}

export interface LegacyEntry {
  company: string;
  role: string;
  startYear: number;
  endYear: number;
  achievement: string;
}

export interface CardDoc {
  id?: string;
  profileId?: string;
  name: string;
  headline?: string;
  summary?: string;
  location?: string;
  email?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  userType?: string;
  milestones?: Milestone[];
  entries?: LegacyEntry[];
  skills?: string[];
  projects?: any[];
  imageUrl: string;
  views: number;
  shares: number;
  status: 'pending' | 'generating' | 'complete' | 'failed';
  createdAt?: any;
  updatedAt?: any;
}

/**
 * Safely escape all special characters to prevent HTML injection
 */
export function escapeHtml(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Generate 1080x1920 career progression card image and upload to Firebase Storage
 */
export async function generateCardImage(
  targetId: string,
  options?: { isProfileId?: boolean; forceRegenerate?: boolean }
): Promise<{ success: boolean; cardId: string; imageUrl: string }> {
  const db = admin.firestore();
  let cardId = targetId;
  let profileId = options?.isProfileId ? targetId : '';

  console.log(`[generateCardImage] Step 1: Resolving card & profile records for ${targetId}`);

  let cardRef: admin.firestore.DocumentReference;
  let cardSnap: admin.firestore.DocumentSnapshot;

  if (options?.isProfileId) {
    const profileRef = db.collection('careerProfiles').doc(targetId);
    const profileSnap = await profileRef.get();
    if (!profileSnap.exists) {
      throw new Error(`Profile ${targetId} not found.`);
    }

    const pData = profileSnap.data();
    const cleanMilestones = pData?.milestones || [];
    const cleanSkills = pData?.skills || [];
    const cleanProjects = pData?.projects || [];
    const cleanName = pData?.name || '';
    const cleanHeadline = pData?.headline || '';
    const cleanSummary = pData?.summary || '';
    const cleanLocation = pData?.location || '';
    const cleanEmail = pData?.email || '';
    const cleanLinkedin = pData?.linkedinUrl || '';
    const cleanGithub = pData?.githubUrl || '';
    const cleanWebsite = pData?.websiteUrl || '';
    const cleanUserType = pData?.userType || 'professional';

    if (pData?.cardId) {
      cardId = pData.cardId;
      cardRef = db.collection('cards').doc(cardId);
      // Sync the latest profile data into the existing card document
      await cardRef.set({
        profileId: targetId,
        name: cleanName,
        headline: cleanHeadline,
        summary: cleanSummary,
        location: cleanLocation,
        email: cleanEmail,
        linkedinUrl: cleanLinkedin,
        githubUrl: cleanGithub,
        websiteUrl: cleanWebsite,
        userType: cleanUserType,
        milestones: cleanMilestones,
        skills: cleanSkills,
        projects: cleanProjects,
        status: 'generating',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      cardSnap = await cardRef.get();
    } else {
      // Create a new card reference
      cardRef = db.collection('cards').doc();
      cardId = cardRef.id;

      const initialCardDoc: CardDoc = {
        profileId: targetId,
        name: cleanName,
        headline: cleanHeadline,
        summary: cleanSummary,
        location: cleanLocation,
        email: cleanEmail,
        linkedinUrl: cleanLinkedin,
        githubUrl: cleanGithub,
        websiteUrl: cleanWebsite,
        userType: cleanUserType,
        milestones: cleanMilestones,
        skills: cleanSkills,
        projects: cleanProjects,
        imageUrl: '',
        views: 0,
        shares: 0,
        status: 'generating',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      };

      await cardRef.set(initialCardDoc);
      await profileRef.update({ cardId, completionStatus: 'complete' });
      cardSnap = await cardRef.get();
    }
  } else {
    cardRef = db.collection('cards').doc(cardId);
    cardSnap = await cardRef.get();
    if (!cardSnap.exists) {
      throw new Error(`Card document ${cardId} not found`);
    }
    const cData = cardSnap.data() as CardDoc;
    profileId = cData.profileId || '';

    // If profileId exists, sync any updated profile data into card
    if (profileId) {
      const pSnap = await db.collection('careerProfiles').doc(profileId).get();
      if (pSnap.exists) {
        const pData = pSnap.data();
        if (pData) {
          await cardRef.set({
            name: pData.name || cData.name,
            headline: pData.headline !== undefined ? pData.headline : (cData.headline || ''),
            userType: pData.userType || cData.userType || 'professional',
            milestones: pData.milestones || cData.milestones || [],
            skills: pData.skills || cData.skills || [],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
          cardSnap = await cardRef.get();
        }
      }
    }
  }

  const card = cardSnap.data() as CardDoc;

  // Prevent duplicate concurrent generation (unless forceRegenerate is true)
  if (card.status === 'generating' && !options?.forceRegenerate) {
    console.log(`[generateCardImage] Card ${cardId} is already generating. Skipping duplicate launch.`);
    return { success: true, cardId, imageUrl: card.imageUrl || '' };
  }

  // If already complete and not forceRegenerate, return existing URL
  if (card.status === 'complete' && card.imageUrl && !options?.forceRegenerate) {
    console.log(`[generateCardImage] Card ${cardId} already complete. Returning cached URL.`);
    return { success: true, cardId, imageUrl: card.imageUrl };
  }

  // Update status to generating
  await cardRef.update({
    status: 'generating',
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  let browser: puppeteer.Browser | null = null;

  try {
    // Standardize milestones from either `milestones` or legacy `entries`
    let rawMilestones: Milestone[] = [];
    if (card.milestones && Array.isArray(card.milestones) && card.milestones.length > 0) {
      rawMilestones = card.milestones;
    } else if (profileId) {
      const pSnap = await db.collection('careerProfiles').doc(profileId).get();
      if (pSnap.exists) {
        rawMilestones = pSnap.data()?.milestones || [];
      }
    }

    // Filter only completed milestones for card rendering
    const validMilestones = rawMilestones.filter(m => m.title && m.title.trim().length > 0);
    const milestoneCount = validMilestones.length || 1;

    // Density class for dynamic height scaling
    let densityClass = 'density-normal';
    if (milestoneCount === 1) {
      densityClass = 'single-entry';
    } else if (milestoneCount >= 7) {
      densityClass = 'density-high';
    } else if (milestoneCount >= 4) {
      densityClass = 'density-medium';
    } else {
      densityClass = 'density-low';
    }

    // 1. Read HTML & CSS templates
    const templateHtmlPath = path.join(__dirname, 'templates', 'career-card.html');
    const templateCssPath = path.join(__dirname, 'templates', 'career-card.css');

    const rawHtml = fs.readFileSync(templateHtmlPath, 'utf8');
    const rawCss = fs.readFileSync(templateCssPath, 'utf8');

    // 2. Render levels HTML
    const levelsHtml = (validMilestones.length > 0 ? validMilestones : [
      { title: 'Started Journey', organization: '', year: new Date().getFullYear(), category: 'achievement', description: 'Level 1 unlocked.' }
    ]).map((item, index) => {
      const levelNum = (index + 1) < 10 ? `0${index + 1}` : `${index + 1}`;
      const isLatest = index === validMilestones.length - 1 ? 'latest-level' : '';
      const orgHtml = item.organization ? `<p class="level-company">${escapeHtml(item.organization)}</p>` : '';

      return `
        <div class="level-card ${isLatest}">
          <div class="level-bullet"></div>
          <div class="level-header">
            <span class="level-tag">LEVEL ${levelNum}</span>
            <span class="level-dates">${escapeHtml(item.year || '')}</span>
          </div>
          <h2 class="level-role">${escapeHtml(item.title)}</h2>
          ${orgHtml}
          <p class="level-achievement">
            <span class="check-icon">✓</span>
            <span>${escapeHtml(item.description)}</span>
          </p>
        </div>
      `;
    }).join('\n');

    // 3. Render abilities / skills HTML
    let skillsList: string[] = [];
    if (card.skills && Array.isArray(card.skills) && card.skills.length > 0) {
      skillsList = card.skills;
    } else {
      skillsList = ['Problem Solving', 'Leadership', 'Communication'];
    }

    const abilitiesHtml = skillsList.map(skill => `
      <span class="ability-tag">⚡ ${escapeHtml(skill)}</span>
    `).join('\n');

    // 4. Headline HTML
    const headlineHtml = card.headline?.trim()
      ? `<div class="user-headline">${escapeHtml(card.headline)}</div>`
      : '';

    // 5. Inject data safely into template
    const fullHtml = rawHtml
      .replace('<!-- INJECT_STYLES -->', `<style>${rawCss}</style>`)
      .replace('{{DENSITY_CLASS}}', densityClass)
      .replace(/{{NAME}}/g, escapeHtml(card.name))
      .replace('{{HEADLINE_HTML}}', headlineHtml)
      .replace('{{LEVELS_COUNT}}', String(milestoneCount))
      .replace('{{LEVELS_HTML}}', levelsHtml)
      .replace('{{ABILITIES_HTML}}', abilitiesHtml);

    // 6. Launch Puppeteer with serverless Chromium binary
    console.log(`[generateCardImage] Step 2: Launching Chromium Puppeteer`);
    const execPath = await chromium.executablePath();

    browser = await puppeteer.launch({
      args: [
        ...chromium.args,
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--font-render-hinting=none'
      ],
      defaultViewport: {
        width: 1080,
        height: 1920,
        deviceScaleFactor: 1
      },
      executablePath: execPath || undefined,
      headless: true
    });

    console.log(`[generateCardImage] Step 3: Rendering HTML template`);
    const page = await browser.newPage();
    await page.setViewport({
      width: 1080,
      height: 1920,
      deviceScaleFactor: 1
    });

    await page.setContent(fullHtml, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // 7. Screenshot 1080x1920 PNG buffer
    console.log(`[generateCardImage] Step 4: Taking 1080x1920 screenshot`);
    const screenshotBuffer = await page.screenshot({
      type: 'png'
    });

    await browser.close();
    browser = null;

    // 8. Upload to Firebase Cloud Storage
    console.log(`[generateCardImage] Step 5: Uploading PNG to Firebase Storage bucket`);
    const bucketName = 'career-lavel-up.firebasestorage.app';
    const bucket = admin.storage().bucket(bucketName);
    const filePath = `cards/${cardId}.png`;
    const file = bucket.file(filePath);
    const downloadToken = randomUUID();

    await file.save(Buffer.from(screenshotBuffer), {
      metadata: {
        contentType: 'image/png',
        cacheControl: 'public, max-age=0, must-revalidate',
        metadata: {
          firebaseStorageDownloadTokens: downloadToken
        }
      },
      resumable: false
    });

    try {
      await file.makePublic();
    } catch {
      // Non-blocking
    }

    // Generate Firebase Storage download URL with cache-busting timestamp
    const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(filePath)}?alt=media&token=${downloadToken}&t=${Date.now()}`;

    // 9. Update Firestore document status to complete
    console.log(`[generateCardImage] Step 6: Updating Firestore document status to complete for card ${cardId}`);
    await cardRef.update({
      name: card.name,
      headline: card.headline || '',
      userType: card.userType || 'professional',
      milestones: card.milestones || [],
      skills: card.skills || [],
      imageUrl: downloadUrl,
      status: 'complete',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    if (profileId) {
      await db.collection('careerProfiles').doc(profileId).update({
        cardId,
        completionStatus: 'complete',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }).catch(() => {});
    }

    return { success: true, cardId, imageUrl: downloadUrl };
  } catch (error) {
    if (browser) {
      await (browser as puppeteer.Browser).close().catch(() => {});
    }

    // Mark status as failed in Firestore
    await cardRef.update({
      status: 'failed',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});

    console.error(`[generateCardImage] Error generating card ${cardId}:`, error);
    throw error;
  }
}
