// 文章内容抓取模块

/**
 * 文章元信息类型
 */
export interface ArticleMetadata {
  title: string;
  source: string | null;   // 公众号名称
  pubDate: string | null;  // 发布时间
}

/**
 * 从微信文章链接抓取元信息（标题、来源、发布时间）
 */
export async function scrapeArticleMetadata(url: string): Promise<ArticleMetadata | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      },
    });

    if (!response.ok) {
      console.error(`抓取元信息失败: ${response.status}`);
      return null;
    }

    const html = await response.text();
    return extractMetadata(html);
  } catch (error) {
    console.error(`抓取元信息错误: ${url}`, error);
    return null;
  }
}

/**
 * 从 HTML 中提取元信息
 */
function extractMetadata(html: string): ArticleMetadata {
  // 提取标题
  let title = "无标题";
  // 优先使用 og:title
  const ogTitleMatch = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i) ||
                       html.match(/<meta[^>]*content="([^"]+)"[^>]*property="og:title"/i);
  if (ogTitleMatch) {
    title = decodeHtmlEntities(ogTitleMatch[1]);
  } else {
    // 回退到 <title> 标签
    const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
    if (titleMatch) {
      title = decodeHtmlEntities(titleMatch[1]);
    }
  }

  // 提取公众号名称
  let source: string | null = null;
  // 方法1: js_name 元素
  const jsNameMatch = html.match(/id="js_name"[^>]*>([^<]+)</i);
  if (jsNameMatch) {
    source = jsNameMatch[1].trim();
  }
  // 方法2: profile_nickname
  if (!source) {
    const nicknameMatch = html.match(/var\s+nickname\s*=\s*["']([^"']+)["']/i) ||
                          html.match(/profile_nickname[^>]*>([^<]+)</i);
    if (nicknameMatch) {
      source = nicknameMatch[1].trim();
    }
  }
  // 方法3: og:article:author
  if (!source) {
    const authorMatch = html.match(/<meta[^>]*property="og:article:author"[^>]*content="([^"]+)"/i);
    if (authorMatch) {
      source = decodeHtmlEntities(authorMatch[1]);
    }
  }

  // 提取发布时间
  let pubDate: string | null = null;
  // 方法1: publish_time 变量
  const publishTimeMatch = html.match(/var\s+publish_time\s*=\s*["'](\d+)["']/i) ||
                           html.match(/ct\s*=\s*["'](\d+)["']/i) ||
                           html.match(/"createTime"\s*:\s*(\d+)/i);
  if (publishTimeMatch) {
    const timestamp = parseInt(publishTimeMatch[1]);
    pubDate = new Date(timestamp * 1000).toISOString();
  }
  // 方法2: article:published_time
  if (!pubDate) {
    const pubTimeMatch = html.match(/<meta[^>]*property="article:published_time"[^>]*content="([^"]+)"/i);
    if (pubTimeMatch) {
      pubDate = new Date(pubTimeMatch[1]).toISOString();
    }
  }

  return { title, source, pubDate };
}

/**
 * 解码 HTML 实体
 */
function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code)));
}

/**
 * 从微信文章链接抓取正文内容
 * 注意：微信文章有反爬机制，可能需要代理或浏览器模拟
 */
export async function scrapeWechatArticle(url: string): Promise<string | null> {
  try {
    // 使用 fetch 尝试获取内容
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Cache-Control": "no-cache",
        "Pragma": "no-cache",
      },
    });

    if (!response.ok) {
      console.error(`抓取失败: ${response.status}`);
      return null;
    }

    const html = await response.text();
    
    // 调试日志
    console.log(`HTML 长度: ${html.length}`);
    
    // 提取正文内容
    const content = extractContent(html);
    
    if (!content) {
      console.error('无法提取正文内容，HTML 片段:', html.substring(0, 2000));
    }
    
    return content;
  } catch (error) {
    console.error(`抓取文章错误: ${url}`, error);
    return null;
  }
}

/**
 * 从 HTML 中提取正文
 */
function extractContent(html: string): string | null {
  // 方法1: 找到 js_content 区域并提取到 content_bottom_area 或 js_tags 之前的内容
  const jsContentStart = html.indexOf('id="js_content"');
  if (jsContentStart > -1) {
    // 找结束位置
    let endPos = html.indexOf('id="content_bottom_area"', jsContentStart);
    if (endPos === -1) endPos = html.indexOf('id="js_tags_preview_toast"', jsContentStart);
    if (endPos === -1) endPos = html.indexOf('class="rich_media_tool_area"', jsContentStart);
    if (endPos === -1) endPos = Math.min(jsContentStart + 200000, html.length);
    
    const contentArea = html.substring(jsContentStart, endPos);
    
    // 提取所有 <p> 标签内容（包含 span 和 leaf 属性的文本）
    const paragraphs: string[] = [];
    const pMatches = contentArea.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi);
    for (const match of pMatches) {
      const text = cleanHtml(match[1]).trim();
      // 过滤掉太短的、脚本代码、以及广告相关内容
      if (text.length > 5 && 
          !text.includes('function') && 
          !text.includes('var ') &&
          !text.includes('window.') &&
          !text.startsWith('预览时标签不可点')) {
        paragraphs.push(text);
      }
    }
    
    if (paragraphs.length > 0) {
      return paragraphs.join('\n\n');
    }
  }

  // 方法2: 提取 rich_media_content 区域
  let contentMatch = html.match(/class="rich_media_content[^"]*"[^>]*>([\s\S]*?)(?:<div[^>]*id="content_bottom|<div[^>]*class="[^"]*rich_media_tool)/i);
  if (contentMatch && contentMatch[1].trim().length > 100) {
    return cleanHtml(contentMatch[1]);
  }

  // 方法3: 尝试提取任何 article 区域
  const articleMatch = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  if (articleMatch && articleMatch[1].trim().length > 100) {
    return cleanHtml(articleMatch[1]);
  }

  // 方法4: 最后手段 - 提取所有看起来像正文的段落
  const allParagraphs: string[] = [];
  const globalPMatches = html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi);
  for (const match of globalPMatches) {
    const text = cleanHtml(match[1]).trim();
    if (text.length > 20 && 
        !text.includes('function') && 
        !text.includes('{') && 
        !text.includes('var ') &&
        !text.includes('window.')) {
      allParagraphs.push(text);
    }
  }
  if (allParagraphs.length >= 3) {
    return allParagraphs.join('\n\n');
  }

  return null;
}

/**
 * 清理 HTML，提取纯文本
 */
function cleanHtml(html: string): string {
  return html
    // 移除 script 和 style
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    // 将 br 和 p 转换为换行
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    // 移除所有 HTML 标签
    .replace(/<[^>]+>/g, "")
    // 解码 HTML 实体
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code)))
    // 清理多余空白
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
