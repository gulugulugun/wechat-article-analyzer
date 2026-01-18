// 订阅源类型
export interface Subscription {
  id: string;
  name: string;
  rss_url: string;
  is_active: boolean;
  created_at: string;
}

// 文章类型（元数据 + 可选的已保存总结）
export interface Article {
  id: string;
  title: string;
  link: string;
  source: string | null;
  pub_date: string | null;
  saved_summary: SavedSummary | null;  // 用户满意后保存的总结
  created_at: string;
}

// 用户保存的总结
export interface SavedSummary {
  summary: string;
  insights: {
    point: string;
    evidence: string;
  }[];
  quotes: string[];
  newConcepts: {
    term: string;
    explanation: string;
  }[];
  worthReading: boolean;
  reason: string;
  saved_at: string;
}

// AI 分析结果类型（与 SavedSummary 结构一致，但不含 saved_at）
export interface ArticleAnalysis {
  summary: string;
  insights: {
    point: string;
    evidence: string;
  }[];
  quotes: string[];
  newConcepts: {
    term: string;
    explanation: string;
  }[];
  worthReading: boolean;
  reason: string;
}

// 对话消息类型
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

// RSS 解析后的文章
export interface RSSArticle {
  title: string;
  link: string;
  content?: string;
  contentSnippet?: string;
  pubDate?: string;
  creator?: string;
}
