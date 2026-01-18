import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { scrapeWechatArticle } from "@/lib/scraper";

// POST /api/scrape-content - 抓取文章正文内容
export async function POST(request: Request) {
  try {
    const supabase = getSupabaseAdmin();
    const body = await request.json().catch(() => ({}));
    const limit = body.limit || 10;

    // 获取没有内容的文章
    const { data: articles, error } = await supabase
      .from("articles")
      .select("id, title, link")
      .or("content.is.null,content.eq.")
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
        message: "没有需要抓取内容的文章",
        scraped: 0,
      });
    }

    const results: { id: string; title: string; success: boolean; error?: string }[] = [];

    for (const article of articles) {
      try {
        const content = await scrapeWechatArticle(article.link);

        if (content && content.length > 100) {
          const { error: updateError } = await supabase
            .from("articles")
            .update({ content })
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
        } else {
          results.push({
            id: article.id,
            title: article.title,
            success: false,
            error: "无法提取正文内容",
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
      scraped: successCount,
      total: articles.length,
      results,
    });
  } catch (error) {
    console.error("抓取内容错误:", error);
    return NextResponse.json(
      { success: false, error: "服务器内部错误" },
      { status: 500 }
    );
  }
}
