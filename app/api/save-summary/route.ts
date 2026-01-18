import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { ArticleAnalysis } from "@/types";

export async function POST(request: Request) {
  const { articleId, analysis } = await request.json() as {
    articleId: string;
    analysis: ArticleAnalysis;
  };

  if (!articleId || !analysis) {
    return NextResponse.json(
      { success: false, error: "缺少必要参数" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  // 构建保存的总结对象
  const savedSummary = {
    summary: analysis.summary,
    insights: analysis.insights || [],
    quotes: analysis.quotes || [],
    newConcepts: analysis.newConcepts || [],
    worthReading: analysis.worthReading ?? true,
    reason: analysis.reason || "",
    saved_at: new Date().toISOString(),
  };

  // 更新文章的 saved_summary 字段
  const { error } = await supabase
    .from("articles")
    .update({ saved_summary: savedSummary })
    .eq("id", articleId);

  if (error) {
    console.error("保存总结失败:", error);
    return NextResponse.json(
      { success: false, error: "保存失败，请重试" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "总结已保存",
  });
}
