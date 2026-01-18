import { getSupabaseClient } from "@/lib/supabase";
import ArticleList from "@/components/ArticleList";
import type { Article } from "@/types";

export const dynamic = "force-dynamic";

async function getArticles(): Promise<Article[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .order("pub_date", { ascending: false })
    .limit(50);

  if (error) {
    console.error("获取文章失败:", error);
    return [];
  }

  return data || [];
}

export default async function HomePage() {
  const articles = await getArticles();

  return (
    <div>
      <ArticleList initialArticles={articles} />
    </div>
  );
}
