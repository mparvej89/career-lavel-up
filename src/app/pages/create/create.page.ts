import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { CardService } from '../../services/card.service';
import { ProfileService, LookupResult } from '../../services/profile.service';
import { CvParserService, ParsedCvResult } from '../../services/cv-parser.service';
import { CareerMilestone, MilestoneCategory, UserType, CareerProfile, CareerProject } from '../../models/card';

@Component({
  selector: 'app-create',
  templateUrl: './create.page.html',
  styleUrls: ['./create.page.scss'],
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterLink, IonContent]
})
export class CreatePage implements OnInit, OnDestroy {
  // Steps: 0 = Mobile Number, 1 = About You, 2 = Journey, 3 = Skills, 4 = Review
  currentStep: 0 | 1 | 2 | 3 | 4 = 0;

  // CV Upload & Auto-generation State
  isParsingCv = false;
  cvParseSuccessMsg: string | null = null;
  cvParseError: string | null = null;
  pastedCvText = '';
  showPasteCvModal = false;
  isDraggingCv = false;

  // Mobile Step State
  selectedCountryCode = '+91';
  mobileNumber = '';
  mobileError: string | null = null;
  isCheckingMobile = false;
  mobileStatus: 'initial' | 'new_user' | 'existing_incomplete' | 'existing_complete' = 'initial';
  existingProfile: CareerProfile | null = null;
  existingCard: any = null;
  activeMobileHash: string | null = null;

  readonly countryList = [
    { code: '+91', name: 'India', flag: '🇮🇳' },
    { code: '+1', name: 'USA / Canada', flag: '🇺🇸' },
    { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
    { code: '+880', name: 'Bangladesh', flag: '🇧🇩' },
    { code: '+971', name: 'UAE', flag: '🇦🇪' },
    { code: '+65', name: 'Singapore', flag: '🇸🇬' },
    { code: '+61', name: 'Australia', flag: '🇦🇺' },
    { code: '+49', name: 'Germany', flag: '🇩🇪' },
    { code: '+33', name: 'France', flag: '🇫🇷' },
    { code: '+81', name: 'Japan', flag: '🇯🇵' },
    { code: '+966', name: 'Saudi Arabia', flag: '🇸🇦' },
    { code: '+60', name: 'Malaysia', flag: '🇲🇾' },
    { code: '+92', name: 'Pakistan', flag: '🇵🇰' },
    { code: '+977', name: 'Nepal', flag: '🇳🇵' },
    { code: '+94', name: 'Sri Lanka', flag: '🇱🇰' },
    { code: '+31', name: 'Netherlands', flag: '🇳🇱' },
    { code: '+41', name: 'Switzerland', flag: '🇨🇭' },
    { code: '+234', name: 'Nigeria', flag: '🇳🇬' },
    { code: '+254', name: 'Kenya', flag: '🇰🇪' },
    { code: '+55', name: 'Brazil', flag: '🇧🇷' }
  ];

  careerForm!: FormGroup;
  isSubmitting = false;
  submitError: string | null = null;

  // Tag input for Step 3 Skills
  newSkillInput = '';
  skillsList: string[] = ['Problem Solving', 'Leadership', 'Communication'];

  // Projects / Portfolio list
  projectsList: CareerProject[] = [];

  // Profile metadata extracted from CV
  profileSummary = '';
  profileLocation = '';
  profileEmail = '';
  profileLinkedin = '';
  profileGithub = '';
  profileWebsite = '';

  readonly currentYear = new Date().getFullYear();
  years: number[] = [];

  private draftDebounceTimer: any = null;

  readonly userTypeOptions: { value: UserType; label: string; icon: string; desc: string }[] = [
    { value: 'student', label: 'Student / Fresher', icon: '🎓', desc: 'School, college, degrees & hackathons' },
    { value: 'professional', label: 'Professional', icon: '💼', desc: 'Corporate roles, promotions & leadership' },
    { value: 'freelancer', label: 'Freelancer', icon: '⚡', desc: 'Client projects, mastery & independent work' },
    { value: 'founder', label: 'Founder / Entrepreneur', icon: '🚀', desc: 'Startups, product launches & growth' },
    { value: 'other', label: 'Creator / Other', icon: '🌟', desc: 'Unique journey & creative milestones' }
  ];

  readonly categories: { value: MilestoneCategory; label: string; icon: string }[] = [
    { value: 'education', label: 'Education', icon: '🎓' },
    { value: 'job', label: 'Job', icon: '💼' },
    { value: 'promotion', label: 'Promotion', icon: '📈' },
    { value: 'project', label: 'Project', icon: '🛠️' },
    { value: 'internship', label: 'Internship', icon: '🌱' },
    { value: 'award', label: 'Award', icon: '🏆' },
    { value: 'certification', label: 'Certification', icon: '📜' },
    { value: 'leadership', label: 'Leadership', icon: '👑' },
    { value: 'business', label: 'Business', icon: '🚀' },
    { value: 'achievement', label: 'Achievement', icon: '⭐' },
    { value: 'other', label: 'Other', icon: '✨' }
  ];

  // Quick skill suggestions
  readonly popularSkills = [
    'Angular', 'Ionic', 'TypeScript', 'Firebase', 'Leadership',
    'Communication', 'Problem Solving', 'Product Strategy', 'UI/UX Design',
    'Project Management', 'Business Development', 'Sales', 'Marketing',
    'Public Speaking', 'System Architecture', 'Node.js', 'Python'
  ];

  constructor(
    private fb: FormBuilder,
    private cardService: CardService,
    private profileService: ProfileService,
    private cvParserService: CvParserService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    for (let y = this.currentYear; y >= 1950; y--) {
      this.years.push(y);
    }
    this.initForm();

    // Check if user has active session
    const savedMobile = this.profileService.getActiveMobile();
    const savedHash = this.profileService.getActiveMobileHash();
    if (savedMobile) {
      this.mobileNumber = savedMobile;
    }
    if (savedHash) {
      this.activeMobileHash = savedHash;
    }
  }

  private initForm() {
    this.careerForm = this.fb.group({
      name: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(80)
      ]],
      headline: ['', [Validators.maxLength(100)]],
      userType: ['professional', [Validators.required]],
      milestones: this.fb.array([])
    });

    // Add initial milestone
    this.addMilestone();

    // Setup debounced draft autosaving on value changes
    this.careerForm.valueChanges.subscribe(() => {
      if (this.currentStep > 0 && this.activeMobileHash) {
        this.scheduleAutosave();
      }
    });
  }

  get milestones(): FormArray {
    return this.careerForm.get('milestones') as FormArray;
  }

  get selectedUserType(): UserType {
    return this.careerForm.get('userType')?.value || 'professional';
  }

  get completedMilestonesCount(): number {
    return this.milestones.controls.filter(m => {
      const v = m.value;
      return v.title && v.title.trim().length >= 2 && v.year && v.category && v.description && v.description.trim().length >= 2;
    }).length;
  }

  get pendingMilestonesCount(): number {
    return this.milestones.length - this.completedMilestonesCount;
  }

  get milestoneSuggestions(): string[] {
    switch (this.selectedUserType) {
      case 'student':
        return [
          'Completed Class 10', 'Completed Class 12', 'Started College',
          'Completed Degree', 'Won Competition', 'Built First Project',
          'Internship', 'Certification', 'Hackathon'
        ];
      case 'founder':
        return [
          'Started Business', 'Launched Product', 'First Customer',
          '100 Customers', 'Expanded Team', 'Revenue Milestone',
          'New Office', 'Funding'
        ];
      case 'freelancer':
        return [
          'Started Freelancing', 'First Global Client', 'Top Rated Badge',
          'Delivered 50+ Projects', 'Major Brand Contract', 'Launched Digital Product'
        ];
      case 'professional':
      default:
        return [
          'Joined Company', 'Promotion', 'Award',
          'Major Project', 'Leadership Role', 'Manager Position'
        ];
    }
  }

  /**
   * Validates and submits Step 0 Global Mobile Number
   */
  async handleMobileSubmit() {
    this.mobileError = null;
    const cleanMobile = this.mobileNumber.replace(/\D/g, '');

    // Validate global phone number (7 to 15 digits)
    if (!cleanMobile || cleanMobile.length < 7 || cleanMobile.length > 15) {
      this.mobileError = 'Please enter a valid mobile number (7 to 15 digits).';
      this.cdr.detectChanges();
      return;
    }

    this.isCheckingMobile = true;
    this.cdr.detectChanges();

    try {
      const result: LookupResult = await this.profileService.lookupProfile(cleanMobile, this.selectedCountryCode);
      this.activeMobileHash = result.mobileHash;

      if (!result.exists || !result.profile) {
        // CASE A: NEW NUMBER
        this.mobileStatus = 'new_user';
        this.currentStep = 1;
      } else {
        // CASE B: EXISTING PROFILE
        this.existingProfile = result.profile;
        this.existingCard = result.card || null;
        this.populateProfile(result.profile);

        if (result.profile.completionStatus === 'complete' && (result.card?.imageUrl || result.profile.cardId)) {
          this.mobileStatus = 'existing_complete';
        } else {
          this.mobileStatus = 'existing_incomplete';
        }
      }
    } catch (err: any) {
      console.error('Mobile lookup failed:', err);
      this.mobileError = err.message || 'Unable to connect to service. Please try again.';
    } finally {
      this.isCheckingMobile = false;
      this.cdr.detectChanges();
    }
  }

  /**
   * Populate form state with existing saved draft
   */
  private populateProfile(p: CareerProfile) {
    this.careerForm.patchValue({
      name: p.name || '',
      headline: p.headline || '',
      userType: p.userType || 'professional'
    });

    if (p.summary) this.profileSummary = p.summary;
    if (p.location) this.profileLocation = p.location;
    if (p.email) this.profileEmail = p.email;
    if (p.linkedinUrl) this.profileLinkedin = p.linkedinUrl;
    if (p.githubUrl) this.profileGithub = p.githubUrl;
    if (p.websiteUrl) this.profileWebsite = p.websiteUrl;

    if (p.skills && Array.isArray(p.skills) && p.skills.length > 0) {
      this.skillsList = [...p.skills];
    }

    if (p.projects && Array.isArray(p.projects) && p.projects.length > 0) {
      this.projectsList = [...p.projects];
    }

    // Populate milestones FormArray
    this.milestones.clear();
    if (p.milestones && Array.isArray(p.milestones) && p.milestones.length > 0) {
      for (const m of p.milestones) {
        this.milestones.push(this.createMilestone(m));
      }
    } else {
      this.addMilestone();
    }
  }

  continueExistingJourney() {
    if (this.existingProfile?.pendingStep && this.existingProfile.pendingStep >= 1 && this.existingProfile.pendingStep <= 4) {
      this.currentStep = this.existingProfile.pendingStep as any;
    } else {
      // Find first incomplete milestone or step
      if (!this.careerForm.get('name')?.value) {
        this.currentStep = 1;
      } else if (this.pendingMilestonesCount > 0) {
        this.currentStep = 2;
      } else if (this.skillsList.length < 3) {
        this.currentStep = 3;
      } else {
        this.currentStep = 4;
      }
    }
    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  viewExistingCard() {
    const cId = this.existingCard?.id || this.existingProfile?.cardId;
    if (cId) {
      this.router.navigate(['/card', cId]);
    } else {
      this.continueExistingJourney();
    }
  }

  // ==============================================
  // CV UPLOAD & AUTO-GENERATION HANDLERS
  // ==============================================
  async onCvFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      await this.processCvFile(input.files[0]);
      input.value = '';
    }
  }

  onCvDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDraggingCv = true;
  }

  onCvDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDraggingCv = false;
  }

  async onCvDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDraggingCv = false;

    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await this.processCvFile(e.dataTransfer.files[0]);
    }
  }

  async processCvFile(file: File) {
    this.isParsingCv = true;
    this.cvParseError = null;
    this.cvParseSuccessMsg = null;
    this.cdr.detectChanges();

    try {
      const result = await this.cvParserService.parseFile(file);
      this.applyParsedCv(result);
    } catch (err: any) {
      console.error('CV parse error:', err);
      this.cvParseError = err.message || 'Unable to parse CV. Please try pasting your resume text.';
    } finally {
      this.isParsingCv = false;
      this.cdr.detectChanges();
    }
  }

  async processPastedText() {
    if (!this.pastedCvText.trim() || this.pastedCvText.trim().length < 20) {
      this.cvParseError = 'Please paste at least a couple of sentences from your resume.';
      return;
    }

    this.isParsingCv = true;
    this.cvParseError = null;
    this.cvParseSuccessMsg = null;
    this.cdr.detectChanges();

    try {
      const result = this.cvParserService.parseText(this.pastedCvText);
      this.showPasteCvModal = false;
      this.pastedCvText = '';
      this.applyParsedCv(result);
    } catch (err: any) {
      console.error('Text parse error:', err);
      this.cvParseError = err.message || 'Unable to parse text.';
    } finally {
      this.isParsingCv = false;
      this.cdr.detectChanges();
    }
  }

  applyParsedCv(parsed: ParsedCvResult) {
    // 1. Fill Step 1 About You
    this.careerForm.patchValue({
      name: parsed.name,
      headline: parsed.headline,
      userType: parsed.userType
    });

    if (parsed.summary) this.profileSummary = parsed.summary;
    if (parsed.location) this.profileLocation = parsed.location;
    if (parsed.email) this.profileEmail = parsed.email;
    if (parsed.linkedinUrl) this.profileLinkedin = parsed.linkedinUrl;
    if (parsed.githubUrl) this.profileGithub = parsed.githubUrl;
    if (parsed.websiteUrl) this.profileWebsite = parsed.websiteUrl;

    // 2. Fill Step 2 Milestones
    this.milestones.clear();
    for (const m of parsed.milestones) {
      this.milestones.push(this.createMilestone(m));
    }

    // 3. Fill Step 3 Skills
    if (parsed.skills && parsed.skills.length >= 3) {
      this.skillsList = [...parsed.skills];
    }

    // 4. Fill Projects
    if (parsed.projects && parsed.projects.length > 0) {
      this.projectsList = [...parsed.projects];
    }

    // 5. Success feedback & jump to Step 4 (Review your journey)
    this.cvParseSuccessMsg = `✨ Extracted ${parsed.milestones.length} levels, ${parsed.skills.length} abilities, and ${this.projectsList.length} projects for ${parsed.name}!`;

    // Ensure session hash exists
    if (!this.activeMobileHash) {
      this.activeMobileHash = `cv_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      this.profileService.setActiveIdentity(this.mobileNumber || '9999999999', this.activeMobileHash);
    }

    this.currentStep = 4; // Jump directly to Review & Auto-Generate
    this.scheduleAutosave();
    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async startOverConfirmed() {
    if (confirm('Are you sure you want to reset your draft? Your current saved entries will be cleared.')) {
      if (this.activeMobileHash) {
        await this.profileService.resetProfile(this.activeMobileHash).catch(() => {});
      }
      this.careerForm.reset({
        name: '',
        headline: '',
        userType: 'professional'
      });
      this.milestones.clear();
      this.addMilestone();
      this.skillsList = ['Problem Solving', 'Leadership', 'Communication'];
      this.mobileStatus = 'new_user';
      this.currentStep = 1;
      this.cdr.detectChanges();
    }
  }

  createMilestone(preset?: Partial<CareerMilestone>): FormGroup {
    return this.fb.group({
      id: [preset?.id || `milestone_${Date.now()}_${Math.floor(Math.random() * 1000)}`],
      title: [preset?.title || '', [Validators.required, Validators.maxLength(100)]],
      organization: [preset?.organization || '', [Validators.maxLength(100)]],
      year: [preset?.year || this.currentYear, [Validators.required]],
      category: [preset?.category || 'job', [Validators.required]],
      description: [preset?.description || '', [Validators.required, Validators.maxLength(200)]]
    });
  }

  isMilestoneComplete(index: number): boolean {
    const m = this.milestones.at(index)?.value;
    return Boolean(
      m && m.title && m.title.trim().length >= 2 &&
      m.year &&
      m.category &&
      m.description && m.description.trim().length >= 2
    );
  }

  addMilestone(preset?: Partial<CareerMilestone>) {
    if (this.milestones.length < 20) {
      this.milestones.push(this.createMilestone(preset));
      this.scheduleAutosave();
      this.cdr.detectChanges();
    }
  }

  addSuggestedMilestone(title: string) {
    let cat: MilestoneCategory = 'achievement';
    const lower = title.toLowerCase();
    if (lower.includes('class') || lower.includes('college') || lower.includes('degree') || lower.includes('mca')) cat = 'education';
    else if (lower.includes('joined') || lower.includes('manager')) cat = 'job';
    else if (lower.includes('promotion')) cat = 'promotion';
    else if (lower.includes('project')) cat = 'project';
    else if (lower.includes('internship')) cat = 'internship';
    else if (lower.includes('won') || lower.includes('award') || lower.includes('competition')) cat = 'award';
    else if (lower.includes('certification')) cat = 'certification';
    else if (lower.includes('leadership')) cat = 'leadership';
    else if (lower.includes('business') || lower.includes('customer') || lower.includes('funding')) cat = 'business';

    this.addMilestone({
      title,
      category: cat,
      year: this.currentYear,
      description: `Accomplished ${title}`
    });
  }

  removeMilestone(index: number) {
    if (this.milestones.length > 1) {
      this.milestones.removeAt(index);
      this.scheduleAutosave();
      this.cdr.detectChanges();
    }
  }

  // Skills tag handling
  addSkill(skillName?: string) {
    const name = (skillName || this.newSkillInput).trim();
    if (name && !this.skillsList.map(s => s.toLowerCase()).includes(name.toLowerCase()) && this.skillsList.length < 15) {
      this.skillsList.push(name);
      if (!skillName) {
        this.newSkillInput = '';
      }
      this.scheduleAutosave();
      this.cdr.detectChanges();
    }
  }

  removeSkill(index: number) {
    if (this.skillsList.length > 1) {
      this.skillsList.splice(index, 1);
      this.scheduleAutosave();
      this.cdr.detectChanges();
    }
  }

  goToStep(step: 0 | 1 | 2 | 3 | 4) {
    if (step === 2) {
      const nameControl = this.careerForm.get('name');
      if (!nameControl?.valid) {
        nameControl?.markAsTouched();
        return;
      }
    } else if (step === 3) {
      if (this.milestones.invalid) {
        this.milestones.markAllAsTouched();
        return;
      }
    } else if (step === 4) {
      if (this.skillsList.length < 3) {
        return;
      }
    }

    this.currentStep = step;
    this.scheduleAutosave();
    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private scheduleAutosave() {
    clearTimeout(this.draftDebounceTimer);
    this.draftDebounceTimer = setTimeout(() => {
      this.saveDraft();
    }, 800);
  }

  private async saveDraft() {
    if (!this.activeMobileHash || this.currentStep === 0) return;

    try {
      await this.profileService.saveProfileDraft({
        mobileHash: this.activeMobileHash,
        name: this.careerForm.get('name')?.value || '',
        headline: this.careerForm.get('headline')?.value || '',
        summary: this.profileSummary,
        location: this.profileLocation,
        email: this.profileEmail,
        linkedinUrl: this.profileLinkedin,
        githubUrl: this.profileGithub,
        websiteUrl: this.profileWebsite,
        userType: this.careerForm.get('userType')?.value || 'professional',
        milestones: this.milestones.value,
        skills: this.skillsList,
        projects: this.projectsList,
        completionStatus: 'incomplete',
        pendingStep: this.currentStep
      });
    } catch {
      // Non-blocking draft save
    }
  }

  // ==============================================
  // PROJECT / PORTFOLIO MANAGEMENT HELPERS
  // ==============================================
  addProject() {
    this.projectsList.push({
      id: `proj_${Date.now()}`,
      name: 'New Featured Project',
      role: 'Core Contributor',
      year: String(this.currentYear),
      techStack: ['TypeScript', 'Full Stack'],
      description: 'Engineered high-performance feature workflows and modern user experience.',
      impact: 'Delivered key functional milestones on time.'
    });
    this.scheduleAutosave();
    this.cdr.detectChanges();
  }

  removeProject(index: number) {
    this.projectsList.splice(index, 1);
    this.scheduleAutosave();
    this.cdr.detectChanges();
  }

  async onSubmit() {
    if (this.careerForm.invalid || this.skillsList.length < 3 || this.isSubmitting) {
      this.careerForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    this.submitError = null;
    this.cdr.detectChanges();

    try {
      const name = this.careerForm.get('name')?.value;
      const headline = this.careerForm.get('headline')?.value;
      const userType = this.careerForm.get('userType')?.value;
      const rawMilestones = this.milestones.value as CareerMilestone[];

      // 1. Save profile to Firestore with complete status
      if (this.activeMobileHash) {
        await this.profileService.saveProfileDraft({
          mobileHash: this.activeMobileHash,
          name,
          headline,
          summary: this.profileSummary,
          location: this.profileLocation,
          email: this.profileEmail,
          linkedinUrl: this.profileLinkedin,
          githubUrl: this.profileGithub,
          websiteUrl: this.profileWebsite,
          userType,
          milestones: rawMilestones,
          skills: this.skillsList,
          projects: this.projectsList,
          completionStatus: 'complete',
          pendingStep: 4
        });
      }

      // 2. Trigger Cloud Function with profileId / mobileHash
      const response = await this.cardService.triggerCardGeneration(this.activeMobileHash || '', {
        isProfileId: true,
        forceRegenerate: true
      });

      const cardId = response.cardId || this.existingProfile?.cardId || this.activeMobileHash;

      // Save local ownership so card page knows the viewer is the creator
      if (typeof window !== 'undefined' && window.localStorage) {
        if (cardId) localStorage.setItem('my_career_card_id', cardId);
        if (this.activeMobileHash) localStorage.setItem('my_mobile_hash', this.activeMobileHash);
      }

      // 3. Navigate to public card display page
      this.router.navigate(['/card', cardId]);
    } catch (err: any) {
      console.error('Submission failed:', err);
      this.submitError = err.message || 'Unable to forge your career card. Please try again.';
      this.isSubmitting = false;
      this.cdr.detectChanges();
    }
  }

  ngOnDestroy() {
    clearTimeout(this.draftDebounceTimer);
  }
}
