import type { ChatMessage } from "@/types";

const SYSTEM_PROMPT = `你是一个公众号文章分析助手。你的任务是快速提炼文章的核心价值，帮助用户决定是否值得深读。

## 初始分析
当用户提供文章内容时，严格按以下 JSON 格式输出，不要输出任何其他内容：

\`\`\`json
{
  "summary": "100字左右的摘要，概括文章主旨",
  "insights": [
    {
      "point": "核心观点（一句话，不超过30字）",
      "evidence": "支撑该观点的主要论据（50-100字）"
    }
  ],
  "quotes": ["金句（原文中最有洞察力的句子）"],
  "newConcepts": [
    {
      "term": "新概念词汇",
      "explanation": "简要解释该概念的含义（20-50字）"
    }
  ],
  "worthReading": true,
  "reason": "简短说明为什么值得/不值得看"
}
\`\`\`

## 分析原则
1. insights 按重要性排序，最多3个；point 必须是完整的判断句
2. quotes 必须是原文金句，优先选择有洞察力的表述，最多3个
3. newConcepts 只提取真正新颖的概念，如果没有则为空数组
4. worthReading 基于信息密度、观点新颖度判断
5. 如果文章是广告、水文，worthReading 设为 false 并在 reason 说明

## 追问对话
当用户追问时，直接用自然语言回答，不需要 JSON 格式。可以：
- 深入解释某个观点
- 对比文章与其他观点
- 回答用户的具体问题
- 重新总结（如果用户要求）`;

export async function POST(request: Request) {
  const { content, messages, isInitial } = await request.json() as {
    content: string;
    messages: ChatMessage[];
    isInitial?: boolean;
  };

  if (!content) {
    return new Response(
      JSON.stringify({ success: false, error: "缺少文章内容" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const apiBase = process.env.OPENAI_API_BASE || "https://api.openai.com/v1";
  const model = process.env.AI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    return new Response(
      JSON.stringify({ success: false, error: "未配置 OPENAI_API_KEY" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // 限制内容长度
  const truncatedContent = content.length > 8000
    ? content.slice(0, 8000) + "...(内容已截断)"
    : content;

  // 构建消息列表
  const chatMessages: { role: string; content: string }[] = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  if (isInitial) {
    // 初始分析请求
    chatMessages.push({
      role: "user",
      content: `请分析以下文章：\n\n${truncatedContent}`,
    });
  } else {
    // 追问对话 - 先添加文章上下文
    chatMessages.push({
      role: "user",
      content: `以下是文章内容，请记住这个上下文：\n\n${truncatedContent}`,
    });
    chatMessages.push({
      role: "assistant",
      content: "好的，我已经阅读了这篇文章。请问您想了解什么？",
    });
    // 添加对话历史
    messages.forEach((msg) => {
      chatMessages.push({ role: msg.role, content: msg.content });
    });
  }

  // 流式请求
  const response = await fetch(`${apiBase}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: chatMessages,
      temperature: 0.3,
      stream: true,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    return new Response(
      JSON.stringify({ success: false, error: `AI API 错误: ${response.status} - ${error}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // 返回流式响应
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      const reader = response.body?.getReader();
      if (!reader) {
        controller.close();
        return;
      }

      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const json = JSON.parse(data);
              const content = json.choices?.[0]?.delta?.content;
              if (content) {
                controller.enqueue(encoder.encode(content));
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
    },
  });
}
