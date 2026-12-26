import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function readInitialData(html: string): unknown {
  const marker = 'var ytInitialData = ';
  const startAt = html.indexOf(marker);
  if (startAt < 0) throw new Error('YouTube search data was not found');
  const start = startAt + marker.length;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const char = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  throw new Error('YouTube search data was incomplete');
}

function textValue(value: any): string {
  if (typeof value?.simpleText === 'string') return value.simpleText;
  if (Array.isArray(value?.runs)) return value.runs.map((run: any) => run.text || '').join('');
  return '';
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim();
  if (!query || query.length < 2) return NextResponse.json({ results: [] });
  if (query.length > 120) return NextResponse.json({ error: 'คำค้นยาวเกินไป' }, { status: 400 });

  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewYearKaraoke/1.0)', 'Accept-Language': 'th-TH,th;q=0.9,en;q=0.8' },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!response.ok) return NextResponse.json({ error: 'YouTube ค้นหาไม่สำเร็จ ลองอีกครั้งนะ' }, { status: 502 });
    const initialData = readInitialData(await response.text());
    const videos: any[] = [];
    const visit = (node: any) => {
      if (!node || typeof node !== 'object' || videos.length >= 10) return;
      if (node.videoRenderer?.videoId) videos.push(node.videoRenderer);
      if (Array.isArray(node)) { for (const item of node) visit(item); return; }
      for (const value of Object.values(node)) visit(value);
    };
    visit(initialData);
    const results = videos.map(video => ({
      id: video.videoId,
      title: textValue(video.title) || 'YouTube video',
      channel: textValue(video.ownerText) || textValue(video.shortBylineText),
      duration: textValue(video.lengthText),
      thumbnail: video.thumbnail?.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`,
    }));
    return NextResponse.json({ results }, { headers: { 'Cache-Control': 'private, max-age=30' } });
  } catch {
    return NextResponse.json({ error: 'ค้นหา YouTube ไม่สำเร็จในขณะนี้ ลองวางลิงก์เพลงแทนได้เลย' }, { status: 502 });
  }
}
