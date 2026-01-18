"use client";

import { useState, useRef, useEffect } from "react";
import type { Article, ArticleAnalysis, ChatMessage } from "@/types";

interface AnalysisDialogProps {
  article: Article;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function AnalysisDialog({
  article,
  isOpen,
  onClose,
  onSave,
}: AnalysisDialogProps) {
  const [loading, setLoading] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ArticleAnalysis | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // 滚动到底部
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingText]);

  // 打开弹窗时：有已保存总结则直接展示，否则开始分析
  useEffect(() => {
    if (isOpen && !content && !loading) {
      if (article.saved_summary) {
        // 已有保存的总结，直接展示
        setAnalysis(article.saved_summary);
        setContent("(已加载保存的总结)");
      } else {
        startAnalysis();
      }
    }
  }, [isOpen, article.saved_summary]);

  // 关闭时重置状态
  useEffect(() => {
    if (!isOpen) {
      setContent(null);
      setAnalysis(null);
      setMessages([]);
      setInput("");
      setStreamingText("");
      setError(null);
    }
  }, [isOpen]);

  const startAnalysis = async () => {
    setLoading(true);
    setError(null);

    // 1. 抓取正文
    const scrapeRes = await fetch("/api/scrape-single", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId: article.id }),
    });

    const scrapeData = await scrapeRes.json();
    if (!scrapeData.success) {
      setError(scrapeData.error || "抓取失败");
      setLoading(false);
      return;
    }

    setContent(scrapeData.data.content);

    // 2. AI 分析（流式）
    setStreaming(true);
    setStreamingText("");

    const analyzeRes = await fetch("/api/analyze-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: scrapeData.data.content,
        messages: [],
        isInitial: true,
      }),
    });

    if (!analyzeRes.ok) {
      setError("AI 分析失败");
      setLoading(false);
      setStreaming(false);
      return;
    }

    const reader = analyzeRes.body?.getReader();
    const decoder = new TextDecoder();
    let fullText = "";

    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      fullText += chunk;
      setStreamingText(fullText);
    }

    setStreaming(false);
    setLoading(false);

    // 解析 JSON 结果
    try {
      const jsonMatch = fullText.match(/```json\s*([\s\S]*?)\s*```/) || 
                        fullText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonStr = jsonMatch[1] || jsonMatch[0];
        const parsed = JSON.parse(jsonStr);
        setAnalysis(parsed);
        setStreamingText("");
      }
    } catch {
      // 保持原始文本显示
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !content || streaming) return;

    const userMessage: ChatMessage = { role: "user", content: input };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setStreaming(true);
    setStreamingText("");

    const res = await fetch("/api/analyze-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content,
        messages: newMessages,
        isInitial: false,
      }),
    });

    if (!res.ok) {
      setMessages([...newMessages, { role: "assistant", content: "抱歉，回复失败，请重试" }]);
      setStreaming(false);
      return;
    }

    const reader = res.body?.getReader();
    const decoder = new TextDecoder();
    let fullText = "";

    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      fullText += chunk;
      setStreamingText(fullText);
    }

    setMessages([...newMessages, { role: "assistant", content: fullText }]);
    setStreamingText("");
    setStreaming(false);
  };

  const handleSave = async () => {
    if (!analysis) return;
    setSaving(true);

    const res = await fetch("/api/save-summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId: article.id, analysis }),
    });

    const data = await res.json();
    setSaving(false);

    if (data.success) {
      onSave();
      onClose();
    } else {
      setError(data.error || "保存失败");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white line-clamp-1">
            {article.title}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 内容区 */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 加载状态 */}
          {loading && !streamingText && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-gray-500">正在抓取文章并分析...</span>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg">
              {error}
            </div>
          )}

          {/* AI 分析结果 */}
          {analysis && (
            <div className="space-y-4">
              {/* 值得看标签 */}
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  analysis.worthReading
                    ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300"
                    : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                }`}>
                  {analysis.worthReading ? "✓ 值得阅读" : "可跳过"}
                </span>
                {analysis.reason && (
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {analysis.reason}
                  </span>
                )}
              </div>

              {/* 摘要 */}
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h4 className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">摘要</h4>
                <p className="text-gray-700 dark:text-gray-300">{analysis.summary}</p>
              </div>

              {/* 核心观点 */}
              {analysis.insights && analysis.insights.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">核心观点</h4>
                  <div className="space-y-2">
                    {analysis.insights.map((insight, i) => (
                      <div key={i} className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <p className="font-medium text-gray-900 dark:text-white">{insight.point}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{insight.evidence}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 金句 */}
              {analysis.quotes && analysis.quotes.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">金句</h4>
                  <div className="space-y-2">
                    {analysis.quotes.map((quote, i) => (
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
              {analysis.newConcepts && analysis.newConcepts.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">新概念</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.newConcepts.map((concept, i) => (
                      <span
                        key={i}
                        className="px-2 py-1 bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 rounded text-sm"
                        title={concept.explanation}
                      >
                        {concept.term}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 流式输出（初始分析时） */}
          {streaming && !analysis && streamingText && (
            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <pre className="whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
                {streamingText}
              </pre>
            </div>
          )}

          {/* 对话历史 */}
          {messages.length > 0 && (
            <div className="border-t dark:border-gray-700 pt-4 space-y-3">
              <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400">对话</h4>
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-lg ${
                    msg.role === "user"
                      ? "bg-blue-100 dark:bg-blue-900/30 ml-8"
                      : "bg-gray-100 dark:bg-gray-800 mr-8"
                  }`}
                >
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {msg.content}
                  </p>
                </div>
              ))}
              {/* 流式输出（对话时） */}
              {streaming && streamingText && (
                <div className="p-3 bg-gray-100 dark:bg-gray-800 mr-8 rounded-lg">
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {streamingText}
                  </p>
                </div>
              )}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* 输入区 */}
        {analysis && (
          <div className="p-4 border-t dark:border-gray-700">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                placeholder="追问更多细节..."
                disabled={streaming}
                className="flex-1 px-4 py-2 border dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || streaming}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                发送
              </button>
            </div>
          </div>
        )}

        {/* 底部操作栏 */}
        <div className="flex items-center justify-between p-4 border-t dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 rounded-b-xl">
          <a
            href={article.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
          >
            查看原文 ↗
          </a>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              关闭
            </button>
            {analysis && (
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {saving ? "保存中..." : "保存总结"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
