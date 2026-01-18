import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { scrapeWechatArticle } from "@/lib/scraper";

export async function POST(request: Request) {
  const { articleId } = await request.json();

  if (!articleId) {
    return NextResponse.json(
      { success: false, error: "缺少 articleId 参数" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  // 获取文章链接
  const { data: article, error: fetchError } = await supabase
    .from("articles")
    .select("id, title, link")
    .eq("id", articleId)
    .single();

  if (fetchError || !article) {
    return NextResponse.json(
      { success: false, error: "文章不存在" },
      { status: 404 }
    );
  }

  // 抓取正文内容
  const content = await scrapeWechatArticle(article.link);

  if (!content) {
    return NextResponse.json(
      { success: false, error: "无法抓取文章内容，可能被微信反爬限制" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      id: article.id,
      title: article.title,
      content,
    },
  });
}
