import { IQuestion } from '../db/models';
import { MetaIntelligence } from './strategicAnalysis';

/**
 * Blog draft structure
 */
export interface BlogDraft {
  title: string;
  intro: string;
  sections: BlogSection[];
  conclusion: string;
  metaIntelligence?: MetaIntelligence;  // Optional strategic intelligence
}

export interface BlogSection {
  heading: string;
  keyQuestions: string[];
  body: string;
}

/**
 * Blog service for generating blog drafts from questions
 */
export class BlogService {
  /**
   * Cluster questions into categories
   */
  clusterQuestions(questions: IQuestion[]): Map<string, IQuestion[]> {
    const clusters = new Map<string, IQuestion[]>();

    // Initialize clusters
    const clusterNames = ['getting-started', 'risk-management', 'tools-platforms', 'strategies', 'other'];
    clusterNames.forEach((name) => clusters.set(name, []));

    // Keywords for each cluster
    const clusterKeywords: Record<string, string[]> = {
      'getting-started': ['start', 'begin', 'beginner', 'new', 'first', 'learn', 'basics', 'intro', 'getting started'],
      'risk-management': ['risk', 'safe', 'security', 'protect', 'secure', 'danger', 'warning', 'careful', 'prevent'],
      'tools-platforms': ['tool', 'platform', 'software', 'app', 'service', 'website', 'exchange', 'wallet', 'hardware'],
      'strategies': ['strategy', 'method', 'approach', 'technique', 'tactic', 'plan', 'best practice', 'how to'],
    };

    // Assign questions to clusters
    for (const question of questions) {
      const title = question.title.toLowerCase();
      let assigned = false;

      for (const [clusterName, keywords] of Object.entries(clusterKeywords)) {
        if (keywords.some((keyword) => title.includes(keyword))) {
          clusters.get(clusterName)!.push(question);
          question.clusterTag = clusterName;
          assigned = true;
          break;
        }
      }

      if (!assigned) {
        clusters.get('other')!.push(question);
        question.clusterTag = 'other';
      }
    }

    return clusters;
  }

  /**
   * Generate blog draft from questions
   */
  generateDraft(topicKeyword: string, questions: IQuestion[]): BlogDraft {
    // Cluster questions
    const clusters = this.clusterQuestions(questions);

    // Format keyword for title
    const formattedKeyword = topicKeyword
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    // Generate title
    const title = `Complete Guide to ${formattedKeyword}: Questions and Answers from Reddit`;

    // Generate intro
    const intro = `In this comprehensive guide, we've aggregated the most insightful questions and discussions about ${formattedKeyword} from the Reddit community. We've organized these questions into key categories to help you find the information you need quickly.`;

    // Generate sections
    const sections: BlogSection[] = [];

    const sectionHeadings: Record<string, string> = {
      'getting-started': 'Getting Started',
      'risk-management': 'Risk Management and Safety',
      'tools-platforms': 'Tools and Platforms',
      'strategies': 'Strategies and Best Practices',
      'other': 'Additional Questions',
    };

    for (const [clusterName, clusterQuestions] of clusters.entries()) {
      if (clusterQuestions.length === 0) {
        continue;
      }

      const heading = sectionHeadings[clusterName] || clusterName;
      const keyQuestions = clusterQuestions
        .sort((a, b) => b.upvotes - a.upvotes)
        .slice(0, 10) // Top 10 questions per cluster
        .map((q) => q.title);

      const body = `Here are some of the most popular questions about ${formattedKeyword} in this category, based on community upvotes and engagement. These questions represent common concerns and interests within the Reddit community.`;

      sections.push({
        heading,
        keyQuestions,
        body,
      });
    }

    // Generate conclusion
    const conclusion = `This guide has compiled the most valuable questions and discussions about ${formattedKeyword} from the Reddit community. Whether you're just getting started or looking for advanced strategies, we hope this resource helps you find the answers you're looking for. Remember to always do your own research and consult with professionals when making important decisions.`;

    return {
      title,
      intro,
      sections,
      conclusion,
    };
  }
}

export const blogService = new BlogService();
