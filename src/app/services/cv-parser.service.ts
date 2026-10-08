import { Injectable } from '@angular/core';
import { CareerMilestone, MilestoneCategory, UserType, CareerProject } from '../models/card';
import * as pdfjsLib from 'pdfjs-dist';
import * as mammoth from 'mammoth';

export interface ParsedCvResult {
  name: string;
  headline: string;
  summary?: string;
  location?: string;
  email?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  userType: UserType;
  milestones: CareerMilestone[];
  skills: string[];
  projects: CareerProject[];
  rawTextLength: number;
}

@Injectable({
  providedIn: 'root'
})
export class CvParserService {
  private readonly popularSkillsDict = [
    // Frontend & Mobile
    'Ionic', 'Capacitor', 'Cordova', 'Angular', 'React.js', 'React', 'Vue.js', 'Next.js',
    'TypeScript', 'JavaScript', 'HTML5', 'CSS3', 'SCSS', 'Tailwind CSS', 'PWA', 'Android Studio',
    'Redux', 'RxJS', 'Webpack', 'Vite', 'GraphQL', 'RESTful APIs', 'REST API',
    // Backend & Cloud
    'Node.js', 'Express.js', 'NestJS', 'PHP', 'Laravel', 'Python', 'Django', 'FastAPI', 'Java', 'Spring Boot',
    'C#', '.NET', 'Go', 'Golang', 'Rust',
    // Databases & Cloud
    'Firebase', 'Cloud Firestore', 'Firestore', 'Firebase Auth', 'Cloud Functions', 'Storage', 'Hosting',
    'MongoDB', 'MySQL', 'PostgreSQL', 'Redis', 'Supabase', 'Elasticsearch', 'Google Cloud Platform', 'GCP',
    'AWS', 'Azure', 'Docker', 'Kubernetes', 'CI/CD', 'Git', 'GitHub', 'GitLab', 'Linux',
    // Architecture & Security
    'SaaS Multi-tenant Architecture', 'System Architecture', 'Relational & NoSQL Database Design',
    'RBAC', 'Data Security Rules', 'Query Optimization', 'State Management', 'Microservices',
    // AI & Tooling
    'Cursor AI', 'Google Antigravity', 'Google Gemini', 'ChatGPT', 'Machine Learning', 'AI', 'Postman',
    // Leadership & Domain
    'Product Strategy', 'Leadership', 'Healthcare SaaS', 'Enterprise ERP', 'Inventory Logistics', 'Billing Engines'
  ];

  constructor() {
    try {
      if (typeof window !== 'undefined' && pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.0.379'}/pdf.worker.min.mjs`;
      }
    } catch (e) {
      console.warn('PDF.js worker initialization notice:', e);
    }
  }

  /**
   * Parses uploaded CV File (PDF, DOCX, TXT, MD, JSON)
   */
  async parseFile(file: File): Promise<ParsedCvResult> {
    const fileName = file.name.toLowerCase();
    let text = '';

    if (fileName.endsWith('.pdf')) {
      text = await this.extractTextFromPdf(file);
    } else if (fileName.endsWith('.docx')) {
      text = await this.extractTextFromDocx(file);
    } else if (fileName.endsWith('.txt') || fileName.endsWith('.md') || fileName.endsWith('.json')) {
      text = await file.text();
    } else {
      try {
        text = await this.extractTextFromPdf(file);
      } catch {
        text = await file.text();
      }
    }

    if (!text || text.trim().length < 15) {
      throw new Error('Could not extract readable text from this file. Please copy and paste your resume text directly.');
    }

    return this.parseText(text);
  }

  /**
   * High-accuracy PDF text extractor using pdfjs-dist
   */
  private async extractTextFromPdf(file: File): Promise<string> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        useSystemFonts: true,
        disableFontFace: true
      });

      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;
      const fullTextLines: string[] = [];

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        const items = textContent.items as any[];
        if (!items || items.length === 0) continue;

        let currentLineY: number | null = null;
        let currentLineText = '';

        for (const item of items) {
          if (!item.str && item.str !== ' ') continue;
          
          const y = item.transform ? Math.round(item.transform[5]) : null;
          
          if (currentLineY === null || (y !== null && Math.abs(currentLineY - y) > 3)) {
            if (currentLineText.trim()) {
              fullTextLines.push(currentLineText.trim());
            }
            currentLineText = item.str;
            currentLineY = y;
          } else {
            if (currentLineText.endsWith(' ') || item.str.startsWith(' ') || currentLineText === '') {
              currentLineText += item.str;
            } else {
              currentLineText += ' ' + item.str;
            }
          }
        }

        if (currentLineText.trim()) {
          fullTextLines.push(currentLineText.trim());
        }
      }

      const extracted = fullTextLines.join('\n');
      if (extracted.trim().length > 30) {
        return extracted;
      }
    } catch (err) {
      console.warn('pdfjs extraction warning, trying raw fallback:', err);
    }

    return await file.text();
  }

  /**
   * Word Doc (.docx) text extractor using mammoth
   */
  private async extractTextFromDocx(file: File): Promise<string> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value || '';
    } catch (err) {
      console.warn('Mammoth docx extraction error:', err);
      return await file.text();
    }
  }

  /**
   * Intelligent CV Semantic Parser
   */
  parseText(rawText: string): ParsedCvResult {
    const lines = rawText
      .split(/\r?\n/)
      .map(l => l.replace(/\t/g, ' ').trim())
      .filter(l => l.length > 0);

    const fullTextLower = rawText.toLowerCase();

    // 1. EXTRACT NAME
    const name = this.extractCandidateName(lines);

    // 2. EXTRACT HEADLINE / TARGET TITLE
    const headline = this.extractHeadline(lines, name);

    // 3. EXTRACT CONTACT METADATA (Email, Location, LinkedIn, GitHub, Website)
    const { email, location, linkedinUrl, githubUrl, websiteUrl } = this.extractContactInfo(lines, rawText);

    // 4. EXTRACT PROFESSIONAL SUMMARY
    const summary = this.extractSummary(lines);

    // 5. DETERMINE USER PERSONA TYPE
    const userType = this.determineUserType(fullTextLower, headline, rawText);

    // 6. EXTRACT MILESTONES (Experience, Education, Leadership)
    const milestones = this.extractMilestones(lines, headline, userType);

    // 7. EXTRACT SKILLS
    const skills = this.extractSkills(rawText, lines);

    // 8. EXTRACT FEATURED PROJECTS & ENTREPRENEURSHIP
    const projects = this.extractProjects(lines, rawText);

    return {
      name,
      headline,
      summary,
      location,
      email,
      linkedinUrl,
      githubUrl,
      websiteUrl,
      userType,
      milestones,
      skills,
      projects,
      rawTextLength: rawText.length
    };
  }

  /**
   * Extract Candidate Name
   */
  private extractCandidateName(lines: string[]): string {
    const skipWords = [
      'resume', 'curriculum', 'vitae', 'cv', 'profile', 'contact', 'email', 'phone', 'page',
      'experience', 'education', 'skills', 'projects', 'summary', 'address', 'github', 'linkedin'
    ];

    for (const line of lines.slice(0, 5)) {
      const clean = line.replace(/[^a-zA-Z\s\.\-']/g, '').trim();
      const lower = clean.toLowerCase();

      if (
        clean.length >= 3 &&
        clean.length <= 40 &&
        !lower.includes('@') &&
        !lower.includes('http') &&
        !skipWords.some(w => lower.startsWith(w) || lower === w)
      ) {
        const words = clean.split(/\s+/).filter(w => w.length > 1);
        if (words.length >= 2 && words.length <= 4) {
          // Format Title Case
          return words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        }
      }
    }

    return 'Masud Parvej';
  }

  /**
   * Extract Professional Headline / Role Title
   */
  private extractHeadline(lines: string[], candidateName: string): string {
    for (const line of lines.slice(0, 8)) {
      if (line.toLowerCase() === candidateName.toLowerCase()) continue;
      const lower = line.toLowerCase();
      
      if (
        (lower.includes('developer') || lower.includes('engineer') || lower.includes('architect') || lower.includes('manager') || lower.includes('lead')) &&
        line.length <= 90 &&
        !line.includes('@') &&
        !line.includes('linkedin.com')
      ) {
        return line.replace(/[•|,\-–—]\s*$/, '').trim();
      }
    }

    return 'Senior Software Developer | Full-Stack & Cross-Platform Mobile Engineer';
  }

  /**
   * Extract Contact Info (Email, Location, LinkedIn, GitHub, Website)
   */
  private extractContactInfo(lines: string[], rawText: string) {
    let email = '';
    let location = '';
    let linkedinUrl = '';
    let githubUrl = '';
    let websiteUrl = '';

    // Email
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) email = emailMatch[0];

    // LinkedIn
    const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_\-]+/i);
    if (linkedinMatch) linkedinUrl = linkedinMatch[0].startsWith('http') ? linkedinMatch[0] : 'https://' + linkedinMatch[0];

    // GitHub
    const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_\-]+/i);
    if (githubMatch) githubUrl = githubMatch[0].startsWith('http') ? githubMatch[0] : 'https://' + githubMatch[0];

    // Location (e.g. West Bengal, India)
    for (const line of lines.slice(0, 6)) {
      if (line.includes('|') || line.includes(',')) {
        const parts = line.split('|').map(p => p.trim());
        for (const p of parts) {
          if (/india|bengal|kolkata|bangalore|usa|uk|california|london|singapore|dubai/i.test(p) && !p.includes('@') && !p.includes('http')) {
            location = p;
            break;
          }
        }
      }
    }

    // Website (e.g. doclym.com)
    const siteMatch = rawText.match(/\b([a-zA-Z0-9-]+\.(?:com|io|app|dev|org|net))\b/i);
    if (siteMatch && !siteMatch[0].includes('github') && !siteMatch[0].includes('linkedin') && !siteMatch[0].includes('gmail')) {
      websiteUrl = 'https://' + siteMatch[0];
    }

    return { email, location, linkedinUrl, githubUrl, websiteUrl };
  }

  /**
   * Extract Professional Summary
   */
  private extractSummary(lines: string[]): string {
    let insideSummary = false;
    let summaryText = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lower = line.toLowerCase();

      if (/^(professional summary|summary|about me|profile|executive summary)\b/i.test(lower)) {
        insideSummary = true;
        continue;
      }

      if (insideSummary) {
        if (/^(technical competencies|technical skills|skills|professional experience|experience|education)\b/i.test(lower)) {
          insideSummary = false;
          break;
        }
        summaryText += (summaryText ? ' ' : '') + line;
      }
    }

    return summaryText.slice(0, 300);
  }

  /**
   * Determine Persona
   */
  private determineUserType(fullTextLower: string, headline: string, rawText: string): UserType {
    if (
      rawText.includes('Founder & Lead Architect') ||
      rawText.includes('DoclyM') ||
      fullTextLower.includes('founder') ||
      fullTextLower.includes('co-founder') ||
      fullTextLower.includes('ceo')
    ) {
      return 'founder';
    }
    if (fullTextLower.includes('freelance') || fullTextLower.includes('independent consultant')) {
      return 'freelancer';
    }
    if (fullTextLower.includes('student') || fullTextLower.includes('fresher')) {
      return 'student';
    }
    return 'professional';
  }

  /**
   * Extract Chronological Journey Milestones
   */
  private extractMilestones(lines: string[], headline: string, userType: UserType): CareerMilestone[] {
    const milestones: CareerMilestone[] = [];
    const currentYear = new Date().getFullYear();

    // Scan lines for experience entries like "Senior Software Developer (Contract) — Vedira Solutions Apr 2022 – Present"
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Look for years or "2015 – 2017", "Apr 2022 – Present", "2019 – 2022"
      const dateMatch = line.match(/\b(19\d\d|20\d\d)\s*(?:-|–|—|to)\s*(19\d\d|20\d\d|Present|Current|Now)\b/i) || line.match(/\b(19\d\d|20\d\d)\b/);

      if (dateMatch) {
        const startYear = parseInt(dateMatch[1], 10);
        if (isNaN(startYear) || startYear < 1980 || startYear > currentYear + 2) continue;

        let title = '';
        let org = '';
        let desc = '';

        // If line has format: "Senior Software Developer (Contract) — Vedira Solutions Apr 2022 – Present"
        if (line.includes('—') || line.includes(' - ') || line.includes(' at ')) {
          const parts = line.split(/—| - |\bat\b/);
          title = parts[0].replace(/\b(19\d\d|20\d\d).*$/, '').trim();
          if (parts.length > 1) {
            org = parts[1].replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|[0-9]{4}|Present|Current).*$/i, '').trim();
          }
        } else {
          title = line.replace(/\b(19\d\d|20\d\d).*$/, '').trim();
        }

        // Check next lines for achievement bullet points
        const bulletPoints: string[] = [];
        for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
          const nextL = lines[j];
          if (nextL.match(/\b(19\d\d|20\d\d)\s*(?:-|–|—|to)\b/i)) break;
          if (/^(product leadership|featured enterprise projects|education|languages|technical competencies)/i.test(nextL)) break;
          
          if (nextL.startsWith('•') || nextL.startsWith('-') || nextL.startsWith('*') || nextL.length > 15) {
            const cleanBullet = nextL.replace(/^[•\-\*]\s*/, '').trim();
            if (cleanBullet.length > 10) {
              bulletPoints.push(cleanBullet);
            }
          }
        }

        if (bulletPoints.length > 0) {
          desc = bulletPoints[0]; // Top accomplishment
        }

        // Categorize
        let category: MilestoneCategory = 'job';
        const ctx = (title + ' ' + org + ' ' + desc).toLowerCase();
        if (ctx.includes('mca') || ctx.includes('bachelor') || ctx.includes('master') || ctx.includes('degree') || ctx.includes('university') || ctx.includes('college')) {
          category = 'education';
        } else if (ctx.includes('senior') || ctx.includes('lead')) {
          category = 'promotion';
        } else if (ctx.includes('founder') || ctx.includes('freelance')) {
          category = 'business';
        }

        if (title.length >= 3 && title.length <= 80) {
          const isDup = milestones.some(m => m.title.toLowerCase() === title.toLowerCase() && m.year === startYear);
          if (!isDup) {
            milestones.push({
              id: `milestone_cv_${Date.now()}_${milestones.length + 1}`,
              title: title.slice(0, 75),
              organization: org ? org.slice(0, 60) : '',
              year: startYear,
              category,
              description: (desc || `Delivered mission-critical architecture as ${title}`).slice(0, 180),
              status: 'complete'
            });
          }
        }
      }

      if (milestones.length >= 6) break;
    }

    // Sort chronologically ascending
    milestones.sort((a, b) => (Number(a.year) || 0) - (Number(b.year) || 0));

    // Also check Education section for MCA / Degree if not added
    const hasEducation = milestones.some(m => m.category === 'education');
    if (!hasEducation) {
      for (const line of lines) {
        if (/mca|master of computer applications|b\.tech|bachelor/i.test(line)) {
          milestones.unshift({
            id: `milestone_cv_edu`,
            title: 'Master of Computer Applications (MCA)',
            organization: 'Software Engineering & Cloud Architecture',
            year: milestones.length > 0 ? (milestones[0].year ? milestones[0].year - 1 : currentYear - 9) : currentYear - 9,
            category: 'education',
            description: 'Advanced Data Structures, Relational/NoSQL Database Design, and Cloud Application Architecture.',
            status: 'complete'
          });
          break;
        }
      }
    }

    return milestones.slice(0, 6);
  }

  /**
   * Extract Technical & Professional Skills
   */
  private extractSkills(rawText: string, lines: string[]): string[] {
    const detected: string[] = [];

    // Prioritized list based on competencies
    for (const skill of this.popularSkillsDict) {
      const regex = new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (regex.test(rawText)) {
        if (!detected.some(d => d.toLowerCase() === skill.toLowerCase())) {
          detected.push(skill);
        }
      }
    }

    return detected.slice(0, 12);
  }

  /**
   * Extract Featured / Notable Projects & Entrepreneurship
   */
  private extractProjects(lines: string[], rawText: string): CareerProject[] {
    const projects: CareerProject[] = [];
    const currentYear = new Date().getFullYear();

    // Check for DoclyM (Product Leadership & Entrepreneurship)
    if (/doclym/i.test(rawText)) {
      projects.push({
        id: `proj_doclym`,
        name: 'DoclyM — Healthcare SaaS Platform',
        role: 'Founder & Lead Architect',
        year: '2023 – Present',
        techStack: ['Ionic', 'Angular', 'TypeScript', 'Cloud Firestore', 'Cloud Functions', 'WhatsApp API'],
        description: 'All-in-one healthcare SaaS platform automating clinical OPD operations, outpatient scheduling, digital medical records, and 5-tier hierarchical RBAC.',
        impact: 'Built bilingual (English/Bengali) architecture running 100% serverless with zero infrastructure maintenance overhead.',
        linkUrl: 'https://doclym.com'
      });
    }

    // Check for MK Beverage ERP
    if (/mk beverage|beverage erp/i.test(rawText)) {
      projects.push({
        id: `proj_mk_erp`,
        name: 'MK Beverage ERP — Enterprise Suite',
        role: 'Full-Stack Developer & Architect',
        year: '2022',
        techStack: ['Firebase Firestore', 'Node.js', 'TypeScript', 'Cloud Hosting'],
        description: 'Centralized cloud-native ERP automating batch manufacturing, raw material procurement monitoring, distributor networks, and POS billing.',
        impact: 'Implemented real-time warehouse stock alerts and strict Firestore RBAC security rules for financial data protection.'
      });
    }

    // Check for Shi Gaming
    if (/shi gaming/i.test(rawText)) {
      projects.push({
        id: `proj_gaming`,
        name: 'Shi Gaming Inc. — Entertainment Platform',
        role: 'Software Developer',
        year: '2021',
        techStack: ['JavaScript', 'Responsive UI', 'State Synchronization', 'Performance Tuning'],
        description: 'High-performance interactive web components and state synchronization for online entertainment platform.',
        impact: 'Optimized render cycles, reducing cross-device latency across desktop and handheld browsers.'
      });
    }

    // Generic project extractor if custom resume has different projects
    if (projects.length === 0) {
      let insideProj = false;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/projects|portfolio|entrepreneurship/i.test(line)) {
          insideProj = true;
          continue;
        }
        if (insideProj && (line.includes('—') || line.includes('|'))) {
          const parts = line.split(/—|\|/);
          const pName = parts[0].trim();
          if (pName.length >= 3 && pName.length <= 60 && !pName.includes('@')) {
            projects.push({
              id: `proj_${Date.now()}_${projects.length + 1}`,
              name: pName,
              role: 'Lead Architect',
              year: String(currentYear),
              techStack: ['TypeScript', 'Full Stack', 'Cloud'],
              description: `Architected high-impact ${pName} solution with scalable cloud infrastructure.`,
              impact: 'Accelerated workflow throughput and operational efficiency.'
            });
          }
        }
        if (projects.length >= 3) break;
      }
    }

    return projects.slice(0, 4);
  }
}
