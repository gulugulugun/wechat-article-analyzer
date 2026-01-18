import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { analyzeArticle } from "@/lib/ai";

// POST /api/analyze - 分析所有未分析的文章
export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();
    const body = await request.json().catch(() => ({}));
    const limit = body.limit || 10; // 每次最多分析10篇

    // 获取未分析的文章（有内容的）
    const { data: articles, error } = await supabase
      .from("articles")
      .select("id, title, content, link")
      .is("analysis", null)
      .not("content", "is", null)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json(
        { success: false, error: "获取文章失败" },
        { status: 500 }
      );
    }

    if (!articles || articles.length === 0) {
      return NextResponse.json({
        success: true,
        message: "没有需要分析的文章",
        analyzed: 0,
      });
    }

    const results: { id: string; title: string; success: boolean; error?: string }[] = [];

    for (const article of articles) {
      try {
        // 如果没有内容，尝试从链接抓取
        let content = article.content;
        if (!content || content.trim() === "") {
          results.push({
            id: article.id,
            title: article.title,
            success: false,
            error: "文章无内容",
          });
          continue;
        }

        // 调用 AI 分析
        const analysis = await analyzeArticle(article.title, content);

        // 更新数据库
        const { error: updateError } = await supabase
          .from("articles")
          .update({ analysis })
          .eq("id", article.id);

        if (updateError) {
          results.push({
            id: article.id,
            title: article.title,
            success: false,
            error: updateError.message,
          });
        } else {
          results.push({
            id: article.id,
            title: article.title,
            success: true,
          });
        }
      } catch (err) {
        results.push({
          id: article.id,
          title: article.title,
          success: false,
          error: err instanceof Error ? err.message : "未知错误",
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;

    return NextResponse.json({
      success: true,
      analyzed: successCount,
      total: articles.length,
      results,
    });
  } catch (error) {
    console.error("分析文章错误:", error);
    return NextResponse.json(
      { success: false, error: "服务器内部错误" },
      { status: 500 }
    );
  }
}
