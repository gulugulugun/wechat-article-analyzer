import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "公众号文章 AI 摘要系统",
  description: "自动抓取订阅的公众号文章，使用 AI 提炼核心观点",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b">
          <div className="max-w-6xl mx-auto px-4 py-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              📰 公众号文章 AI 摘要
            </h1>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
