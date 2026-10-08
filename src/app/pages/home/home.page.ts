import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { CardService } from '../../services/card.service';
import { CareerCard } from '../../models/card';

export interface ShowcaseCard {
  id?: string;
  name: string;
  headline?: string;
  userType?: string;
  milestones: {
    title: string;
    organization?: string;
    year: number | string | null;
    category?: string;
    description: string;
  }[];
  skills: string[];
}

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [CommonModule, RouterLink, IonContent]
})
export class HomePage implements OnInit, OnDestroy {
  cards: ShowcaseCard[] = [];
  activeSlideIndex = 0;
  isLoading = true;

  private autoSlideTimer: any = null;
  private touchStartX = 0;
  private touchEndX = 0;

  // Curated fallback showcase cards
  readonly defaultCards: ShowcaseCard[] = [
    {
      name: 'Masud Parvej',
      headline: 'CTO & Founder of DoclyM',
      userType: 'founder',
      milestones: [
        {
          title: 'Joined Fingertip Solutions',
          organization: 'Fingertip Solutions Pvt Ltd',
          year: 2017,
          description: 'Architected scalable mobile & web solutions.'
        },
        {
          title: 'Founder of DoclyM',
          organization: 'DoclyM',
          year: 2026,
          description: 'SaaS platform for clinics, OPD, billing & doctor workflow.'
        }
      ],
      skills: ['Angular', 'TypeScript', 'Node.js', 'Cloud Architecture']
    },
    {
      name: 'Alex Morgan',
      headline: 'Senior Product Engineer',
      userType: 'professional',
      milestones: [
        {
          title: 'Completed MCA & Won Hackathon',
          organization: 'State University',
          year: 2022,
          description: 'Built AI vision app and won 1st prize among 50 teams.'
        },
        {
          title: 'Founder of DoclyM',
          organization: 'DoclyM',
          year: 2024,
          description: 'Scaled to 10k users & launched multi-tenant architecture.'
        }
      ],
      skills: ['Product Strategy', 'Angular', 'Leadership', 'System Design']
    },
    {
      name: 'Sarah Chen',
      headline: 'AI Research Lead & Innovator',
      userType: 'professional',
      milestones: [
        {
          title: 'Senior ML Engineer',
          organization: 'NeuralLab Global',
          year: 2023,
          description: 'Trained and deployed LLM inference pipelines.'
        },
        {
          title: 'AI Research Lead',
          organization: 'DeepVentures',
          year: 2026,
          description: 'Published 3 research papers on agentic reasoning.'
        }
      ],
      skills: ['Python', 'PyTorch', 'Agentic AI', 'Problem Solving']
    }
  ];

  constructor(
    private cardService: CardService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    await this.loadShowcaseCards();
    this.startAutoSlide();
  }

  async loadShowcaseCards() {
    this.isLoading = true;
    try {
      const recent = await this.cardService.getRecentCards(3);
      if (recent && recent.length > 0) {
        // Map fetched Firestore cards to showcase structure (max 2 highlights for preview card)
        const fetchedCards: ShowcaseCard[] = recent.map(c => ({
          id: c.id,
          name: c.name || 'Anonymous Explorer',
          headline: c.headline || `${(c.userType || 'Explorer').toUpperCase()} JOURNEY`,
          userType: c.userType || 'professional',
          milestones: (c.milestones || []).slice(0, 2).map(m => ({
            title: m.title,
            organization: m.organization,
            year: m.year,
            category: m.category,
            description: m.description
          })),
          skills: (c.skills && c.skills.length > 0 ? c.skills : ['Problem Solving', 'Leadership']).slice(0, 3)
        }));

        if (fetchedCards.length >= 3) {
          this.cards = fetchedCards.slice(0, 3);
        } else {
          // Fill up remaining slots with default sample cards
          const combined = [...fetchedCards];
          for (const def of this.defaultCards) {
            if (combined.length >= 3) break;
            combined.push(def);
          }
          this.cards = combined;
        }
      } else {
        this.cards = [...this.defaultCards];
      }
    } catch (err) {
      console.warn('Could not load dynamic cards, using default showcase:', err);
      this.cards = [...this.defaultCards];
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  startAutoSlide() {
    this.stopAutoSlide();
    this.autoSlideTimer = setInterval(() => {
      this.nextSlide();
    }, 4500);
  }

  stopAutoSlide() {
    if (this.autoSlideTimer) {
      clearInterval(this.autoSlideTimer);
      this.autoSlideTimer = null;
    }
  }

  nextSlide() {
    if (this.cards.length === 0) return;
    this.activeSlideIndex = (this.activeSlideIndex + 1) % this.cards.length;
    this.cdr.detectChanges();
  }

  prevSlide() {
    if (this.cards.length === 0) return;
    this.activeSlideIndex = (this.activeSlideIndex - 1 + this.cards.length) % this.cards.length;
    this.cdr.detectChanges();
  }

  goToSlide(index: number) {
    if (index >= 0 && index < this.cards.length) {
      this.activeSlideIndex = index;
      this.startAutoSlide(); // Reset auto timer
      this.cdr.detectChanges();
    }
  }

  getCardPositionClass(index: number): string {
    if (this.cards.length === 0) return 'card-hidden';
    if (index === this.activeSlideIndex) return 'card-center';

    const leftIndex = (this.activeSlideIndex - 1 + this.cards.length) % this.cards.length;
    if (index === leftIndex) return 'card-left';

    const rightIndex = (this.activeSlideIndex + 1) % this.cards.length;
    if (index === rightIndex) return 'card-right';

    return 'card-hidden';
  }

  onCardClick(index: number) {
    if (index !== this.activeSlideIndex) {
      this.goToSlide(index);
    }
  }

  // Mobile Touch Swipe Handlers
  onTouchStart(e: TouchEvent) {
    this.touchStartX = e.changedTouches[0].screenX;
    this.stopAutoSlide();
  }

  onTouchEnd(e: TouchEvent) {
    this.touchEndX = e.changedTouches[0].screenX;
    const diff = this.touchStartX - this.touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        this.nextSlide();
      } else {
        this.prevSlide();
      }
    }
    this.startAutoSlide();
  }

  ngOnDestroy() {
    this.stopAutoSlide();
  }
}
