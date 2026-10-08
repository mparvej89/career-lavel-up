import { Injectable } from '@angular/core';
import { Card } from '../models/card';
import { CardService } from './card.service';

export interface ShareResult {
  success: boolean;
  method: 'native-file' | 'native-text' | 'fallback-download' | 'copied' | 'platform-redirect' | 'cancelled';
  message?: string;
  downloaded?: boolean;
  copied?: boolean;
  imageCopied?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ShareService {
  private readonly appBaseUrl = 'https://career-lavel-up.web.app';

  constructor(private cardService: CardService) {}

  /**
   * Public URL for other users to create their own career journey
   */
  get createUrl(): string {
    return `${this.appBaseUrl}/create`;
  }

  /**
   * Direct URL to view the card on the view-only presentation screen
   */
  getCardUrl(cardId: string): string {
    return `${this.appBaseUrl}/view/${cardId}`;
  }

  /**
   * Returns a universal CORS-safe URL for fetching/downloading the card image
   */
  getCorsSafeImageUrl(card: Card): string {
    if (card.id) {
      return `${this.appBaseUrl}/cardImage?id=${card.id}`;
    }
    return card.imageUrl || '';
  }

  /**
   * Sanitizes user name for image filenames
   */
  getSanitizedFileName(name?: string): string {
    const safeName = (name || 'my-journey')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-');
    return `career-level-up-${safeName}.png`;
  }

  /**
   * Generates standard viral invite text pointing to the view card URL
   */
  getInviteText(card?: Card): string {
    const cardId = card?.id || '';
    const viewUrl = cardId ? `${this.appBaseUrl}/view/${cardId}` : this.createUrl;
    return `🚀 This is my Career Level Up journey!

Turn your career, achievements and experiences into your own shareable journey.

View my journey:
${viewUrl}`;
  }

  /**
   * LinkedIn specific caption with hashtags pointing to the view card URL
   */
  getLinkedInCaption(card?: Card): string {
    const cardId = card?.id || '';
    const viewUrl = cardId ? `${this.appBaseUrl}/view/${cardId}` : this.createUrl;
    return `🚀 This is my Career Level Up journey!

Turn your career, achievements and experiences into your own shareable journey.

View my journey:
${viewUrl}

#CareerLevelUp #CareerJourney #CareerGrowth #TechCareers #LevelUp`;
  }

  /**
   * X / Twitter specific caption pointing to the view card URL
   */
  getXCaption(card?: Card): string {
    const cardId = card?.id || '';
    const viewUrl = cardId ? `${this.appBaseUrl}/view/${cardId}` : this.createUrl;
    return `🚀 This is my Career Level Up journey!

Turn your career, achievements and experiences into your own shareable journey.

View my journey:
${viewUrl}

#CareerLevelUp`;
  }

  /**
   * Fetches the generated PNG as a Blob using CORS-safe endpoints
   */
  async fetchCardImageBlob(card: Card): Promise<Blob | null> {
    const urls = [
      this.getCorsSafeImageUrl(card),
      card.imageUrl
    ].filter(Boolean) as string[];

    for (const url of urls) {
      try {
        const response = await fetch(url, { mode: 'cors' });
        if (response.ok) {
          const blob = await response.blob();
          if (blob.size > 0) {
            return blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' });
          }
        }
      } catch (err) {
        console.warn(`[ShareService] Failed to fetch image from ${url}:`, err);
      }
    }
    return null;
  }

  /**
   * Fetches the generated PNG from Storage and converts it to a standard JS File object
   */
  async fetchCardImageFile(card: Card, fileName: string): Promise<File | null> {
    const blob = await this.fetchCardImageBlob(card);
    if (blob) {
      return new File([blob], fileName, { type: 'image/png' });
    }
    return null;
  }

  /**
   * Primary Action: Share My Career Level
   * 1. On mobile/supported OS, uses native Web Share API with image file
   * 2. On desktop/unsupported browsers, copies invite link to clipboard
   */
  async shareCareerCard(card: Card): Promise<ShareResult> {
    const fileName = this.getSanitizedFileName(card.name);
    const inviteText = this.getInviteText(card);

    // 1. Try Native Web Share API with image file attachment
    try {
      const file = await this.fetchCardImageFile(card, fileName);
      if (file && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        const shareData: ShareData = {
          title: `${card.name}'s Career Level Up`,
          text: inviteText,
          files: [file]
        };

        await navigator.share(shareData);
        if (card.id) {
          await this.cardService.incrementShares(card.id);
        }
        return { success: true, method: 'native-file', message: 'Shared successfully with image!' };
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { success: false, method: 'cancelled', message: 'Share cancelled.' };
      }
      console.warn('[ShareService] Native file share failed, copying invite instead:', err);
    }

    // 2. Fallback: Copy invite link
    const copied = await this.copyInvite(card);
    if (card.id) {
      await this.cardService.incrementShares(card.id);
    }

    return {
      success: true,
      method: 'copied',
      copied,
      message: '📋 Invite link & message copied to clipboard!'
    };
  }

  /**
   * WhatsApp Sharing
   * Directly launches WhatsApp with pre-filled journey caption pointing to the view URL
   */
  async shareWhatsApp(card: Card): Promise<ShareResult> {
    const cardId = card?.id || '';
    const viewUrl = cardId ? `${this.appBaseUrl}/view/${cardId}` : this.createUrl;
    const inviteText = `🚀 This is my Career Level Up journey!

Turn your career, achievements and experiences into your own shareable journey.

View my journey:
${viewUrl}`;

    const encodedText = encodeURIComponent(inviteText);
    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobile) {
      // Direct WhatsApp custom scheme on mobile (avoids system-wide share sheet)
      window.location.href = `whatsapp://send?text=${encodedText}`;
    } else {
      // WhatsApp Web / API on desktop
      window.open(`https://api.whatsapp.com/send?text=${encodedText}`, '_blank');
    }

    if (card.id) await this.cardService.incrementShares(card.id);
    return {
      success: true,
      method: 'platform-redirect',
      message: 'Opening WhatsApp...'
    };
  }

  /**
   * Facebook Sharing
   * Opens Facebook share dialog with rich Open Graph card preview
   */
  async shareFacebook(card: Card): Promise<ShareResult> {
    const shareUrl = encodeURIComponent(`${this.appBaseUrl}/shareCard?id=${card.id || ''}`);
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`;
    window.open(fbUrl, '_blank', 'width=600,height=550,scrollbars=yes,resizable=yes');

    if (card.id) await this.cardService.incrementShares(card.id);
    return {
      success: true,
      method: 'platform-redirect',
      message: 'Opening Facebook share dialog...'
    };
  }

  /**
   * Instagram Sharing
   * Downloads 1080x1920 PNG and copies caption (Instagram requires image upload from device)
   */
  async shareInstagram(card: Card): Promise<ShareResult> {
    const downloaded = await this.downloadCareerCard(card);
    const cardId = card?.id || '';
    const viewUrl = cardId ? `${this.appBaseUrl}/view/${cardId}` : this.createUrl;

    const caption = `🚀 This is my Career Level Up journey!

Turn your career, achievements and experiences into your own shareable journey.

View my journey:
${viewUrl}

#CareerLevelUp #CareerGrowth #Achievements #Milestones`;
    const copied = await this.copyText(caption);

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = 'instagram://app';
    }

    if (card.id) await this.cardService.incrementShares(card.id);
    return {
      success: true,
      method: 'fallback-download',
      downloaded,
      copied,
      message: '1080×1920 Card image downloaded for Instagram!'
    };
  }

  /**
   * LinkedIn Sharing
   * Opens LinkedIn share dialog with rich card preview
   */
  async shareLinkedIn(card: Card): Promise<ShareResult> {
    const shareUrl = encodeURIComponent(`${this.appBaseUrl}/shareCard?id=${card.id || ''}`);
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`;
    window.open(linkedInUrl, '_blank', 'width=600,height=550,scrollbars=yes,resizable=yes');

    if (card.id) await this.cardService.incrementShares(card.id);
    return {
      success: true,
      method: 'platform-redirect',
      message: 'Opening LinkedIn share composer...'
    };
  }

  /**
   * X / Twitter Sharing
   * Opens X tweet composer with caption and card link
   */
  async shareX(card: Card): Promise<ShareResult> {
    const tweetText = this.getXCaption(card);
    const shareUrl = `${this.appBaseUrl}/shareCard?id=${card.id || ''}`;
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(shareUrl)}`;
    
    window.open(xUrl, '_blank', 'width=600,height=500,scrollbars=yes,resizable=yes');
    if (card.id) await this.cardService.incrementShares(card.id);
    return {
      success: true,
      method: 'platform-redirect',
      message: 'Opening X tweet composer...'
    };
  }

  /**
   * Downloads the 1080x1920 Career Card PNG (triggered only when user clicks Download)
   */
  async downloadCareerCard(card: Card): Promise<boolean> {
    const fileName = this.getSanitizedFileName(card.name);
    const blob = await this.fetchCardImageBlob(card);

    if (blob) {
      try {
        const blobUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(blobUrl);
        return true;
      } catch (err) {
        console.warn('[ShareService] Blob download failed, falling back:', err);
      }
    }

    if (card.imageUrl) {
      const link = document.createElement('a');
      link.href = card.imageUrl;
      link.download = fileName;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    }

    return false;
  }

  /**
   * Copies standard invite text to clipboard
   */
  async copyInvite(card?: Card): Promise<boolean> {
    const inviteText = this.getInviteText(card);
    return this.copyText(inviteText);
  }

  /**
   * Robust clipboard copy utility with textarea fallback
   */
  async copyText(text: string): Promise<boolean> {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      return successful;
    } catch (err) {
      console.error('[ShareService] Failed to copy text to clipboard:', err);
      return false;
    }
  }
}
