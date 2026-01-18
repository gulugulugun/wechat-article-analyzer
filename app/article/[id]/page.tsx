import { getSupabaseClient } from "@/lib/supabase";
import Link from "next/link";
import type { Article } from "@/types";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function getArticle(id: string): Promise<Article | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    console.error("获取文章失败:", error);
    return null;
  }

  return data;
}

export default async function ArticlePage({ params }: PageProps) {
  const { id } = await params;
  const article = await getArticle(id);

  if (!article) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">文章不存在</p>
        <Link href="/" className="text-blue-600 hover:underline mt-4 inline-block">
          返回首页
        </Link>
      </div>
    );
  }

  const pubDate = article.pub_date
    ? new Date(article.pub_date).toLocaleDateString("zh-CN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const savedSummary = article.saved_summary;

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        href="/"
        className="inline-flex items-center text-gray-500 hover:text-gray-700 mb-6"
      >
        ← 返回列表
      </Link>

      <article className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border p-6">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            {article.title}
          </h1>
          <div className="flex items-center gap-3 text-sm text-gray-500">
            {article.source && (
              <span className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                {article.source}
              </span>
            )}
            {pubDate && <span>{pubDate}</span>}
            <a
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              查看原文 ↗
            </a>
          </div>
        </header>

        {/* 已保存的总结 */}
        {savedSummary ? (
          <section className="space-y-6">
            {/* 阅读价值 */}
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                savedSummary.worthReading
                  ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300"
                  : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
              }`}>
                {savedSummary.worthReading ? "✓ 值得阅读" : "可跳过"}
              </span>
              {savedSummary.reason && (
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {savedSummary.reason}
                </span>
              )}
            </div>

            {/* 摘要 */}
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <h3 className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">摘要</h3>
              <p className="text-gray-700 dark:text-gray-300">{savedSummary.summary}</p>
            </div>

            {/* 核心观点 */}
            {savedSummary.insights && savedSummary.insights.length > 0 && (
              <div>
                <h3 className="font-medium text-gray-700 dark:text-gray-300 mb-3">核心观点</h3>
                <div className="space-y-3">
                  {savedSummary.insights.map((insight, i) => (
                    <div key={i} className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                      <p className="font-medium text-gray-900 dark:text-white">{insight.point}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{insight.evidence}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 金句 */}
            {savedSummary.quotes && savedSummary.quotes.length > 0 && (
              <div>
                <h3 className="font-medium text-gray-700 dark:text-gray-300 mb-3">金句摘录</h3>
                <div className="space-y-2">
                  {savedSummary.quotes.map((quote, i) => (
                    <blockquote
                      key={i}
                      className="pl-4 border-l-2 border-purple-400 text-gray-600 dark:text-gray-400 italic"
                    >
                      "{quote}"
                    </blockquote>
                  ))}
                </div>
              </div>
            )}

            {/* 新概念 */}
            {savedSummary.newConcepts && savedSummary.newConcepts.length > 0 && (
              <div>
                <h3 className="font-medium text-gray-700 dark:text-gray-300 mb-3">新概念</h3>
                <div className="flex flex-wrap gap-2">
                  {savedSummary.newConcepts.map((concept, i) => (
                    <div
                      key={i}
                      className="px-3 py-2 bg-orange-50 dark:bg-orange-900/30 rounded-lg"
                    >
                      <span className="font-medium text-orange-700 dark:text-orange-300">{concept.term}</span>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{concept.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 保存时间 */}
            <p className="text-xs text-gray-400 dark:text-gray-500">
              保存于 {new Date(savedSummary.saved_at).toLocaleString("zh-CN")}
            </p>
          </section>
        ) : (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <p>该文章尚未保存总结</p>
            <Link href="/" className="text-blue-600 hover:underline mt-2 inline-block">
              返回列表进行 AI 分析
            </Link>
          </div>
        )}
      </article>
    </div>
  );
}
