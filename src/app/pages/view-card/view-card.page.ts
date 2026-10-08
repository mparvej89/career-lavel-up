import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';
import { IonContent } from '@ionic/angular';
import { Unsubscribe } from 'firebase/firestore';
import { CardService } from '../../services/card.service';
import { ShareService } from '../../services/share.service';
import { Card } from '../../models/card';

export interface ProfileSuggestion {
  category: string;
  icon: string;
  badge: string;
  title: string;
  currentStatus: string;
  actionItem: string;
  xpReward: string;
  difficulty: 'EASY' | 'MEDIUM' | 'ADVANCED';
  completed?: boolean;
}

@Component({
  selector: 'app-view-card',
  templateUrl: './view-card.page.html',
  styleUrls: ['./view-card.page.scss'],
  imports: [CommonModule, RouterLink, IonContent]
})
export class ViewCardPage implements OnInit, OnDestroy {
  cardId: string | null = null;
  card: Card | null = null;
  isLoading = true;
  isNotFound = false;
  activeViewMode: 'card' | 'dossier' | 'both' = 'both';
  activeTab: 'quests' | 'projects' | 'timeline' | 'skills' | 'card' | 'all' = 'quests';
  isCopiedRecruiter = false;
  suggestions: ProfileSuggestion[] = [];
  toastMessage: string | null = null;
  private toastTimeoutId: any = null;
  private unsubscribeListener: Unsubscribe | null = null;
  currentSlideIndex = 0;
  slideDirection: 'left' | 'right' = 'right';

  constructor(
    private route: ActivatedRoute,
    private cardService: CardService,
    private shareService: ShareService,
    private titleService: Title,
    private metaService: Meta,
    private cdr: ChangeDetectorRef
  ) {}

  getVisibleTabs(): ('quests' | 'projects' | 'card' | 'timeline' | 'skills' | 'all')[] {
    const list: ('quests' | 'projects' | 'card' | 'timeline' | 'skills' | 'all')[] = ['quests'];
    if (this.card?.projects && this.card.projects.length > 0) list.push('projects');
    list.push('card');
    if (this.card?.milestones && this.card.milestones.length > 0) list.push('timeline');
    if (this.card?.skills && this.card.skills.length > 0) list.push('skills');
    list.push('all');
    return list;
  }

  get currentSlideNumber(): number {
    const tabs = this.getVisibleTabs();
    const idx = tabs.indexOf(this.activeTab);
    return (idx >= 0 ? idx : 0) + 1;
  }

  get totalSlidesCount(): number {
    return this.getVisibleTabs().length;
  }

  get currentModuleTitle(): string {
    switch (this.activeTab) {
      case 'quests': return 'ACTIVE QUESTS & STRATEGY';
      case 'projects': return 'FORGED ARTIFACTS & LOOT';
      case 'card': return 'HERO CARD 1080×1920 POSTER';
      case 'timeline': return 'QUEST CHRONICLES TIMELINE';
      case 'skills': return 'SKILL RUNES & TECH ARSENAL';
      case 'all': return 'FULL COMMAND DOSSIER';
      default: return 'TACTICAL MODULE';
    }
  }

  nextSlide() {
    const tabs = this.getVisibleTabs();
    const currentIdx = tabs.indexOf(this.activeTab);
    const nextIdx = (currentIdx + 1) % tabs.length;
    this.slideDirection = 'right';
    this.setTab(tabs[nextIdx]);
  }

  prevSlide() {
    const tabs = this.getVisibleTabs();
    const currentIdx = tabs.indexOf(this.activeTab);
    const prevIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    this.slideDirection = 'left';
    this.setTab(tabs[prevIdx]);
  }

  setTab(tab: 'quests' | 'projects' | 'timeline' | 'skills' | 'card' | 'all') {
    this.activeTab = tab;
    this.activeViewMode = (tab === 'card') ? 'card' : (tab === 'all') ? 'both' : 'dossier';
    const tabs = this.getVisibleTabs();
    this.currentSlideIndex = Math.max(0, tabs.indexOf(tab));
    this.cdr.detectChanges();
  }

  setViewMode(mode: 'card' | 'dossier' | 'both') {
    this.activeViewMode = mode;
    if (mode === 'card') {
      this.setTab('card');
    } else if (mode === 'both') {
      this.setTab('all');
    } else {
      this.setTab('quests');
    }
    this.cdr.detectChanges();
  }

  async onCopyRecruiterLink() {
    if (!this.card || !this.cardId) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/view/${this.cardId}`;
    this.isCopiedRecruiter = true;
    setTimeout(() => {
      this.isCopiedRecruiter = false;
      this.cdr.detectChanges();
    }, 3000);

    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        this.showToast('✅ Verified Recruiter Link Copied to Clipboard!');
      }
    } catch {
      this.showToast('Link: ' + url);
    }
  }

  onContactCandidate() {
    if (!this.card) return;
    const recipient = this.card.email || '';
    const subject = encodeURIComponent(`Career Opportunity for ${this.card.name}`);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const dossierUrl = `${origin}/view/${this.cardId}`;
    const body = encodeURIComponent(`Hi ${this.card.name},\n\nI reviewed your verified Career Dossier on Career Level Up (${dossierUrl}) and would love to connect regarding an exciting career opportunity.\n\nBest regards,`);
    window.open(`mailto:${recipient}?subject=${subject}&body=${body}`, '_blank');
  }

  async onDownloadImage() {
    if (!this.card) return;
    const success = await this.shareService.downloadCareerCard(this.card);
    if (success) {
      this.showToast('✨ 1080×1920 High-Res Card downloaded!');
      if (this.card.id) {
        this.cardService.incrementShares(this.card.id);
      }
    }
  }

  showToast(message: string) {
    this.toastMessage = message;
    clearTimeout(this.toastTimeoutId);
    this.toastTimeoutId = setTimeout(() => {
      this.toastMessage = null;
      this.cdr.detectChanges();
    }, 4000);
    this.cdr.detectChanges();
  }

  ngOnInit() {
    this.cardId = this.route.snapshot.paramMap.get('cardId');
    if (!this.cardId) {
      this.isNotFound = true;
      this.isLoading = false;
      return;
    }

    const queryView = this.route.snapshot.queryParamMap.get('view') || this.route.snapshot.queryParamMap.get('ref') || this.route.snapshot.queryParamMap.get('tab');
    if (queryView === 'card') {
      this.activeTab = 'card';
      this.activeViewMode = 'card';
    } else if (queryView === 'projects') {
      this.activeTab = 'projects';
      this.activeViewMode = 'dossier';
    } else if (queryView === 'timeline' || queryView === 'milestones') {
      this.activeTab = 'timeline';
      this.activeViewMode = 'dossier';
    } else if (queryView === 'skills') {
      this.activeTab = 'skills';
      this.activeViewMode = 'dossier';
    } else if (queryView === 'all' || queryView === 'both') {
      this.activeTab = 'all';
      this.activeViewMode = 'both';
    } else if (queryView === 'recruiter' || queryView === 'dossier') {
      this.activeTab = 'quests';
      this.activeViewMode = 'dossier';
    }

    this.subscribeToCard(this.cardId);
  }

  private subscribeToCard(id: string) {
    this.isLoading = true;
    this.isNotFound = false;

    this.unsubscribeListener = this.cardService.listenToCard(id, (card) => {
      this.isLoading = false;

      if (!card) {
        this.isNotFound = true;
        this.card = null;
        this.cdr.detectChanges();
        return;
      }

      this.card = card;
      this.isNotFound = false;

      // Generate growth suggestions
      this.generateSuggestions(card);

      // Update social meta tags & title
      this.updateSocialMeta(card);

      // Increment view count
      if (card.status === 'complete') {
        this.cardService.incrementViews(id);
      }

      this.cdr.detectChanges();
    });
  }

  generateSuggestions(card: Card) {
    const list: ProfileSuggestion[] = [];

    // 1. AI & LLM Systems Integration
    list.push({
      category: 'AI_NEXTGEN',
      icon: '🤖',
      badge: 'TIER-1 RECRUITER DEMAND',
      title: 'Integrate Autonomous Agent & LLM Pipelines',
      currentStatus: 'Extensive Full-Stack & Mobile foundation established.',
      actionItem: 'Incorporate intelligent LLM agent workflows, vector embeddings (RAG), or on-device AI models into existing SaaS & Mobile products to elevate your market value to the top 1%.',
      xpReward: '+1,200 XP',
      difficulty: 'MEDIUM'
    });

    // 2. Distributed Cloud & High-Concurrency Scaling
    list.push({
      category: 'ARCH_SCALE',
      icon: '🌐',
      badge: 'ENTERPRISE SYSTEM SCALE',
      title: 'Showcase Multi-Region Event Streaming & K8s Architecture',
      currentStatus: `${card.projects ? card.projects.length : 3} enterprise software artifacts forged in production.`,
      actionItem: 'Document architectural diagrams showing event-driven message brokers (Kafka/RabbitMQ), automated container scaling (Docker/K8s), and multi-region database replication.',
      xpReward: '+1,000 XP',
      difficulty: 'ADVANCED'
    });

    // 3. Quantitative Impact & Business Metrics
    list.push({
      category: 'METRICS_IMPACT',
      icon: '📊',
      badge: 'EXECUTIVE CONVERSION',
      title: 'Quantify Specific Performance & Business Metrics',
      currentStatus: 'Project roles and technical systems documented.',
      actionItem: 'Add measurable benchmarks to key outcomes (e.g. "Reduced database query latency by 45%", "Maintained 99.99% uptime across 50,000 active users") to impress hiring directors.',
      xpReward: '+600 XP',
      difficulty: 'EASY'
    });

    // 4. Open-Source Leadership & Architecture Writing
    list.push({
      category: 'OPEN_SOURCE',
      icon: '🚀',
      badge: 'TECH LEADERSHIP',
      title: 'Publish Reusable Modules & Engineering Deep-Dives',
      currentStatus: card.githubUrl ? 'GitHub portfolio active.' : 'GitHub profile linked.',
      actionItem: 'Extract reusable UI component libraries or backend utility packages into public NPM / GitHub open-source repositories to build global engineering authority.',
      xpReward: '+800 XP',
      difficulty: 'MEDIUM'
    });

    this.suggestions = list;
  }

  toggleSuggestion(item: ProfileSuggestion) {
    item.completed = !item.completed;
    if (item.completed) {
      this.showToast(`🎯 Objective marked complete! Earned ${item.xpReward}`);
    }
  }

  private updateSocialMeta(card: Card) {
    const title = `${card.name}'s Verified Career Dossier | Career Level Up`;
    const description = `Check out ${card.name}'s verified career dossier, progression milestones, featured portfolio, and technical abilities.`;
    
    this.titleService.setTitle(title);
    this.metaService.updateTag({ property: 'og:title', content: title });
    this.metaService.updateTag({ property: 'og:description', content: description });
    if (card.imageUrl) {
      this.metaService.updateTag({ property: 'og:image', content: card.imageUrl });
    }
  }

  ngOnDestroy() {
    if (this.unsubscribeListener) {
      this.unsubscribeListener();
    }
  }
}
