import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { scrapeArticleMetadata } from "@/lib/scraper";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { url } = body;

    // 验证 URL
    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { success: false, error: "请提供文章链接" },
        { status: 400 }
      );
    }

    const trimmedUrl = url.trim();

    // 简单的 URL 格式验证
    if (!trimmedUrl.startsWith("http://") && !trimmedUrl.startsWith("https://")) {
      return NextResponse.json(
        { success: false, error: "请输入有效的链接" },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    // 检查是否已存在
    const { data: existing } = await supabase
      .from("articles")
      .select("id, title")
      .eq("link", trimmedUrl)
      .single();

    if (existing) {
      return NextResponse.json(
        { success: false, error: `文章已存在：${existing.title}`, isDuplicate: true },
        { status: 400 }
      );
    }

    // 抓取文章元信息
    const metadata = await scrapeArticleMetadata(trimmedUrl);

    if (!metadata) {
      return NextResponse.json(
        { success: false, error: "无法抓取文章信息，请检查链接是否有效" },
        { status: 400 }
      );
    }

    // 插入数据库
    const { data: article, error: insertError } = await supabase
      .from("articles")
      .insert({
        title: metadata.title,
        link: trimmedUrl,
        source: metadata.source,
        pub_date: metadata.pubDate,
      })
      .select()
      .single();

    if (insertError) {
      console.error("插入文章失败:", insertError);
      return NextResponse.json(
        { success: false, error: "保存文章失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      article,
    });
  } catch (error) {
    console.error("添加文章错误:", error);
    return NextResponse.json(
      { success: false, error: "服务器内部错误" },
      { status: 500 }
    );
  }
}
