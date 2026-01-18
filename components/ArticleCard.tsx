"use client";

import type { Article } from "@/types";

interface ArticleCardProps {
  article: Article;
  onDelete?: (id: string) => void;
  onAnalyze?: (article: Article) => void;
}

export default function ArticleCard({ article, onDelete, onAnalyze }: ArticleCardProps) {
  const pubDate = article.pub_date
    ? new Date(article.pub_date).toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  const savedSummary = article.saved_summary;
  const isSaved = !!savedSummary;

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-lg shadow-sm border p-4 hover:shadow-md transition-shadow ${
      isSaved 
        ? "border-green-300 dark:border-green-700" 
        : "border-gray-200 dark:border-gray-700"
    }`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex-1 text-lg font-semibold text-gray-900 dark:text-white line-clamp-2">
          {article.title}
        </h3>
        
        {isSaved && (
          <span className="shrink-0 px-2 py-1 text-xs rounded-full font-medium bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            已保存
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 mt-2 text-sm text-gray-500 dark:text-gray-400">
        {article.source && (
          <span className="bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
            {article.source}
          </span>
        )}
        {pubDate && <span>{pubDate}</span>}
      </div>

      {/* 已保存的摘要预览 */}
      {savedSummary && (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-2">
            {savedSummary.summary}
          </p>
          {savedSummary.insights && savedSummary.insights.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {savedSummary.insights.slice(0, 2).map((insight, i) => (
                <span 
                  key={i}
                  className="text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded"
                >
                  {insight.point}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 操作按钮 */}
      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-2">
          <a 
            href={article.link} 
            target="_blank" 
            rel="noopener noreferrer"
            className="px-3 py-1.5 text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            查看原文 ↗
          </a>
          <button
            type="button"
            onClick={() => onAnalyze?.(article)}
            className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            {isSaved ? "查看总结" : "AI 分析"}
          </button>
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(article.id)}
            className="text-xs px-2 py-1 text-red-500 hover:text-white hover:bg-red-500 dark:text-red-400 dark:hover:text-white dark:hover:bg-red-500 rounded transition-colors"
          >
            删除
          </button>
        )}
      </div>
    </div>
  );
}
