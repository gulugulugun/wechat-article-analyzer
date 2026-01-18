import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { parseRSS, parseWeWeJSON } from "@/lib/rss";
import type { Subscription } from "@/types";

export async function POST() {
  try {
    const supabase = getSupabaseAdmin();

    // 1. 获取所有活跃的订阅源
    const { data: subscriptions, error: subError } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("is_active", true);

    if (subError) {
      return NextResponse.json(
        { success: false, error: "获取订阅源失败" },
        { status: 500 }
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json(
        { success: false, error: "没有活跃的订阅源" },
        { status: 400 }
      );
    }

    let totalNew = 0;
    const results: { name: string; count: number; error?: string }[] = [];

    // 2. 遍历每个订阅源
    for (const sub of subscriptions as Subscription[]) {
      try {
        // 根据 URL 类型选择解析方式
        const isJSON = sub.rss_url.endsWith(".json");
        const articles = isJSON
          ? await parseWeWeJSON(sub.rss_url)
          : await parseRSS(sub.rss_url);

        let newCount = 0;

        // 3. 存储文章（忽略重复）
        for (const article of articles) {
          if (!article.link) continue;

          // 优先使用文章的 creator（公众号名称），否则回退到订阅源名称
          const articleSource = article.creator || sub.name;

          const { error: insertError } = await supabase.from("articles").upsert(
            {
              title: article.title,
              link: article.link,
              source: articleSource,
              pub_date: article.pubDate ? new Date(article.pubDate).toISOString() : null,
            },
            { onConflict: "link", ignoreDuplicates: true }
          );

          if (!insertError) {
            newCount++;
          }
        }

        totalNew += newCount;
        results.push({ name: sub.name, count: newCount });
      } catch (err) {
        results.push({
          name: sub.name,
          count: 0,
          error: err instanceof Error ? err.message : "未知错误",
        });
      }
    }

    return NextResponse.json({
      success: true,
      newCount: totalNew,
      results,
    });
  } catch (error) {
    console.error("抓取文章错误:", error);
    return NextResponse.json(
      { success: false, error: "服务器内部错误" },
      { status: 500 }
    );
  }
}
