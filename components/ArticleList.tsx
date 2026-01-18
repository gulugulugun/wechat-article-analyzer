"use client";

import { useState } from "react";
import ArticleCard from "./ArticleCard";
import AnalysisDialog from "./AnalysisDialog";
import AddArticleDialog from "./AddArticleDialog";
import type { Article } from "@/types";

interface ArticleListProps {
  initialArticles: Article[];
}

export default function ArticleList({ initialArticles }: ArticleListProps) {
  const [articles, setArticles] = useState(initialArticles);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<"all" | "saved">("all");
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);

  const fetchNewArticles = async () => {
    setLoading(true);
    setMessage("");

    const response = await fetch("/api/fetch-articles", { method: "POST" });
    const data = await response.json();

    if (data.success) {
      setMessage(`✅ 抓取完成：新增 ${data.newCount} 篇文章`);
      window.location.reload();
    } else {
      setMessage(`❌ 抓取失败：${data.error}`);
    }
    setLoading(false);
  };

  const [deleting, setDeleting] = useState<string | null>(null);

  const deleteArticle = async (id: string) => {
    const confirmed = window.confirm("确定要删除这篇文章吗？");
    if (!confirmed) return;
    
    setDeleting(id);
    setMessage("正在删除...");
    
    const response = await fetch("/api/delete-article", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await response.json();

    if (data.success) {
      setArticles(articles.filter((a) => a.id !== id));
      setMessage("✅ 已删除文章");
    } else {
      setMessage(`❌ 删除失败：${data.error}`);
    }
    setDeleting(null);
  };

  const handleAnalyze = (article: Article) => {
    setSelectedArticle(article);
  };

  const handleSaveComplete = () => {
    // 刷新页面获取最新数据
    window.location.reload();
  };

  const handleAddSuccess = (newArticle: Article) => {
    setMessage("✅ 文章添加成功，正在分析...");
    // 将新文章添加到列表顶部
    setArticles([newArticle, ...articles]);
    // 直接打开分析弹窗
    setSelectedArticle(newArticle);
  };

  const isProcessing = loading || deleting !== null;

  // 筛选文章
  const filteredArticles = articles.filter((article) => {
    if (filter === "all") return true;
    if (filter === "saved") return !!article.saved_summary;
    return true;
  });

  // 统计
  const stats = {
    total: articles.length,
    saved: articles.filter((a) => !!a.saved_summary).length,
  };

  return (
    <div>
      {/* 操作栏 */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          文章列表
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAddDialog(true)}
            disabled={isProcessing}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
          >
            添加文章
          </button>
          <button
            onClick={fetchNewArticles}
            disabled={isProcessing}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
          >
            {loading ? "抓取中..." : "抓取文章"}
          </button>
        </div>
      </div>

      {/* 筛选器 */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setFilter("all")}
          className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
            filter === "all"
              ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
          }`}
        >
          全部 ({stats.total})
        </button>
        <button
          onClick={() => setFilter("saved")}
          className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
            filter === "saved"
              ? "bg-green-600 text-white"
              : "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50"
          }`}
        >
          已保存 ({stats.saved})
        </button>
      </div>

      {/* 消息 */}
      {message && (
        <div className="mb-4 p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm">
          {message}
        </div>
      )}

      {/* 文章列表 */}
      {filteredArticles.length === 0 ? (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">
          <p className="text-lg mb-2">暂无文章</p>
          <p className="text-sm">点击「抓取文章」获取订阅源最新内容</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredArticles.map((article) => (
            <ArticleCard 
              key={article.id} 
              article={article} 
              onDelete={deleteArticle}
              onAnalyze={handleAnalyze}
            />
          ))}
        </div>
      )}

      {/* 分析弹窗 */}
      {selectedArticle && (
        <AnalysisDialog
          article={selectedArticle}
          isOpen={!!selectedArticle}
          onClose={() => setSelectedArticle(null)}
          onSave={handleSaveComplete}
        />
      )}

      {/* 添加文章弹窗 */}
      <AddArticleDialog
        isOpen={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        onSuccess={handleAddSuccess}
      />
    </div>
  );
}
