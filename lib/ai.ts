// AI 分析模块
import type { ArticleAnalysis } from "@/types";

const ANALYSIS_PROMPT = `你是一个公众号文章分析助手。你的任务是快速提炼文章的核心价值，帮助用户决定是否值得深读。

严格按以下 JSON 格式输出，不要输出任何其他内容：

{
  "summary": "100字左右的摘要，概括文章主旨",
  "insights": [
    {
      "point": "核心观点（一句话，不超过30字，必须是完整的判断句）",
      "evidence": "支撑该观点的主要论据（50-100字，如果原文只有观点没有论据，写'原文未提供具体论据'）"
    }
  ],
  "quotes": ["金句（原文中最有洞察力或表达力的句子，必须是原文原话）"],
  "newConcepts": [
    {
      "term": "新概念词汇",
      "explanation": "简要解释该概念的含义（20-50字）"
    }
  ],
  "worthReading": true,
  "reason": "简短说明为什么值得/不值得看"
}

## 分析原则

1. **观点提炼**
   - insights 数组包含文章的核心观点，数量根据文章信息密度决定（1-5个）
   - 每个 point 必须是完整的判断句，不是模糊描述
   - 好的示例："AI 不会取代人类，但会取代不会用 AI 的人"
   - 差的示例："关于 AI 的一些思考"
   - 相似或重复的观点应合并，按重要性排序

2. **金句筛选**
   - quotes 数组包含 1-5 句金句
   - 优先选择：有洞察力的判断、生动的比喻、反直觉的表述
   - 必须是原文原话，不要改写
   - 如果无法提取金句，返回空数组 []

3. **摘要撰写**
   - summary 用于让读者快速判断是否值得深读
   - 包含：文章主题 + 核心结论 + 独特价值（如果有）

4. **新概念提取**
   - 识别具有前瞻性、讨论性的新兴词汇或概念
   - 优先提取：新造词、行业新趋势、重新定义的旧词
   - 如果没有新概念，返回空数组 []

5. **文章类型识别**
   - 深度分析文：重点提炼论证逻辑和结论
   - 观点文：聚焦核心主张和立场
   - 资讯类：提取关键事实和数据
   - 教程类：总结步骤和要点
   - 软文/广告：worthReading 设为 false，在 reason 中说明推广内容

6. **阅读价值判断**
   - worthReading 基于信息密度、观点新颖度、论证质量判断
   - 如果文章是广告、水文、内容空洞，设为 false

重要：只输出 JSON，不要有任何解释文字。

文章内容：
`;

export async function analyzeArticle(
  title: string,
  content: string
): Promise<ArticleAnalysis & { worthReading: boolean; reason: string }> {
  const apiKey = process.env.OPENAI_API_KEY;
  const apiBase = process.env.OPENAI_API_BASE || "https://api.openai.com/v1";
  const model = process.env.AI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    throw new Error("未配置 OPENAI_API_KEY");
  }

  // 限制内容长度，避免 token 超限
  const truncatedContent = content.length > 8000 
    ? content.slice(0, 8000) + "...(内容已截断)" 
    : content;

  // 构建请求体，Gemini 兼容模式
  const requestBody: Record<string, unknown> = {
    model,
    messages: [
      {
        role: "user",
        content: `${ANALYSIS_PROMPT}\n\n标题：${title}\n\n${truncatedContent}`,
      },
    ],
    temperature: 0.3,
  };

  // 只有非 Gemini API 才添加 response_format
  if (!apiBase.includes("generativelanguage.googleapis.com")) {
    requestBody.response_format = { type: "json_object" };
  }

  const response = await fetch(`${apiBase}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`AI API 错误: ${response.status} - ${error}`);
  }

  const data = await response.json();
  const responseContent = data.choices[0].message.content;
  
  // 尝试从响应中提取 JSON
  let result;
  try {
    // 尝试直接解析
    result = JSON.parse(responseContent);
  } catch {
    // 如果失败，尝试提取 JSON 块
    const jsonMatch = responseContent.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      result = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error("无法解析 AI 响应为 JSON");
    }
  }

  return {
    summary: result.summary || "无摘要",
    insights: result.insights || [],
    quotes: result.quotes || [],
    newConcepts: result.newConcepts || [],
    worthReading: result.worthReading ?? true,
    reason: result.reason || "",
  };
}
