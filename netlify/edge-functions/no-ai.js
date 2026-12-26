/* Từ chối các robot AI ngay ở máy chủ. Google, Bing và bản xem trước khi chia sẻ link (Facebook, Zalo, LinkedIn) vẫn vào bình thường.
   Chỉ chặn được robot khai đúng tên; danh sách này đi cùng public/robots.txt. */
export default () => new Response('AI crawlers are not allowed on this site.', { status: 403, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noai, noimageai' } });

export const config = {
  path: '/*',
  excludedPath: '/robots.txt',
  header: { 'user-agent': '(GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|Claude-Web|anthropic-ai|CCBot|PerplexityBot|Perplexity-User|Bytespider|Amazonbot|[Mm]eta-[Ee]xternal[Aa]gent|[Mm]eta-[Ee]xternal[Ff]etcher|FacebookBot|cohere-ai|cohere-training-data-crawler|Diffbot|YouBot|omgili|Timpibot|ImagesiftBot|DuckAssistBot|MistralAI-User|DeepSeekBot|AI2Bot|PetalBot)' },
};
