'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Check, ChevronRight, CircleHelp, Copy, ExternalLink, LoaderCircle, Music2, Pause, Play, Plus, QrCode, Radio, SkipForward, Sparkles, Users, Volume2, X } from 'lucide-react';
import { isConfigured, Song, supabase, youtubeId } from '../../lib/supabase';

declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }
type SearchResult = { id: string; title: string; channel: string; duration: string; thumbnail: string };

export default function Room({ roomId, guestMode }: { roomId: string; guestMode: boolean }) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [link, setLink] = useState(''); const [nickname, setNickname] = useState(''); const [joined, setJoined] = useState(false);
  const [search, setSearch] = useState(''); const [results, setResults] = useState<SearchResult[]>([]); const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState(''); const [qr, setQr] = useState(''); const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false); const [playing, setPlaying] = useState(false); const [volume, setVolume] = useState(75);
  const player = useRef<any>(null); const busy = useRef(false);
  const lastSkipNonce = useRef<string | null>(null);
  const current = songs.find(s => s.status === 'playing') || null;
  const queued = songs.filter(s => s.status === 'queued').sort((a,b) => a.created_at.localeCompare(b.created_at));
  const currentRef = useRef<Song | null>(null);
  const queuedRef = useRef<Song[]>([]);
  currentRef.current = current;
  queuedRef.current = queued;
  const inviteUrl = typeof window !== 'undefined' ? `${window.location.origin}/room/${encodeURIComponent(roomId)}?join=1` : '';
  const advance = useCallback(async () => {
    const active = currentRef.current;
    if (!active || !supabase || busy.current) return;
    busy.current = true;
    const next = queuedRef.current[0];
    const { error } = await supabase.from('songs').update({ status: 'played' }).eq('id', active.id);
    if (!error && next) {
      await supabase.from('songs').update({ status: 'playing' }).eq('id', next.id);
      setPlaying(true);
      await supabase.from('room_controls').upsert({ room_id: roomId, is_playing: true }, { onConflict: 'room_id' });
    }
    if (!next) {
      setPlaying(false);
      await supabase.from('room_controls').upsert({ room_id: roomId, is_playing: false }, { onConflict: 'room_id' });
    }
    busy.current = false;
  }, [roomId]);
  const loadSongs = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('songs').select('*').eq('room_id', roomId).neq('status', 'played').order('created_at');
    if (data) setSongs(data as Song[]);
  }, [roomId]);

  useEffect(() => { QRCode.toDataURL(`${window.location.origin}/room/${encodeURIComponent(roomId)}?join=1`, { width: 300, margin: 1, color: { dark: '#15111c', light: '#ffffff' } }).then(setQr).catch(() => {}); }, [roomId]);
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    void loadSongs();
    const channel = client.channel(`room-${roomId}`).on('postgres_changes', { event: '*', schema: 'public', table: 'songs', filter: `room_id=eq.${roomId}` }, () => void loadSongs()).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId, loadSongs]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    const applyState = (row: any, fromEvent = false) => {
      if (!active) return;
      setPlaying(Boolean(row.is_playing));
      setVolume(Number(row.volume ?? 75));
      if (row.skip_nonce) {
        if (fromEvent && row.skip_nonce !== lastSkipNonce.current && !guestMode) void advance();
        lastSkipNonce.current = row.skip_nonce;
      }
      if (!guestMode && ready && player.current) {
        player.current.setVolume(Number(row.volume ?? 75));
        if (row.is_playing) player.current.playVideo(); else player.current.pauseVideo();
      }
    };
    const load = async () => {
      const { data } = await client.from('room_controls').select('*').eq('room_id', roomId).maybeSingle();
      if (data) { applyState(data); return; }
      if (!guestMode) {
        const { data: created } = await client.from('room_controls').upsert({ room_id: roomId, is_playing: true, volume: 75 }, { onConflict: 'room_id', ignoreDuplicates: true }).select('*').single();
        if (created) applyState(created);
      }
    };
    const channel = client.channel(`controls-${roomId}`).on('postgres_changes', { event: '*', schema: 'public', table: 'room_controls', filter: `room_id=eq.${roomId}` }, payload => applyState(payload.new, true)).subscribe();
    void load();
    return () => { active = false; void client.removeChannel(channel); };
  }, [advance, guestMode, ready, roomId]);

  useEffect(() => {
    if (guestMode || !supabase) return;
    let cancelled = false;
    const boot = () => {
      if (cancelled || !window.YT?.Player || player.current) return;
      player.current = new window.YT.Player('youtube-player', { playerVars: { autoplay: 1, controls: 1, rel: 0, modestbranding: 1, playsinline: 1 }, events: {
        onReady: (e: any) => { setReady(true); e.target.setVolume(volume); },
        onStateChange: (e: any) => {
          if (e.data === 1) setPlaying(true);
          if (e.data === 2) setPlaying(false);
          if (e.data === 0) void advance();
        },
        onError: () => { void advance(); },
      } });
    };
    if (window.YT?.Player) boot();
    else {
      const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existing) { const script = document.createElement('script'); script.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(script); }
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { previous?.(); boot(); };
    }
    return () => { cancelled = true; if (player.current) { player.current.destroy(); player.current = null; setReady(false); } };
  }, [advance, guestMode]);

  useEffect(() => {
    if (guestMode || !ready || !player.current || !current) return;
    player.current.loadVideoById(current.video_id);
    setPlaying(true);
  }, [current?.video_id, guestMode, ready]);

  async function join(e: FormEvent) { e.preventDefault(); if (!nickname.trim()) return; setJoined(true); }
  async function queueSong(id: string, title: string) {
    if (!supabase) return;
    setMessage('กำลังเพิ่มเพลง…');
    const { error } = await supabase.from('songs').insert({ room_id: roomId, video_id: id, title, requested_by: nickname.trim() || 'เพื่อน', status: current ? 'queued' : 'playing' });
    if (error) {
      console.error('Supabase song insert failed:', error);
      setMessage(`เพิ่มเพลงไม่สำเร็จ: ${error.message}${error.code ? ` (${error.code})` : ''}`);
    } else { setMessage('ส่งเพลงเข้าคิวแล้ว! ✨'); setLink(''); setResults(results => results.filter(item => item.id !== id)); }
  }
  async function addSong(e: FormEvent) {
    e.preventDefault(); setMessage(''); const id = youtubeId(link); if (!id) { setMessage('วางลิงก์ YouTube ให้ถูกต้องก่อนนะ'); return; }
    let title = `YouTube • ${id}`;
    try { const r = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`); if (r.ok) title = (await r.json()).title || title; } catch {}
    await queueSong(id, title);
  }
  async function searchSongs(e: FormEvent) {
    e.preventDefault();
    if (search.trim().length < 2) { setMessage('พิมพ์ชื่อเพลงอย่างน้อย 2 ตัวอักษร'); return; }
    setSearching(true); setMessage(''); setResults([]);
    try {
      const response = await fetch(`/api/youtube-search?q=${encodeURIComponent(search.trim())}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'ค้นหาไม่สำเร็จ');
      setResults(body.results || []);
      if (!body.results?.length) setMessage('ไม่เจอเพลงที่ค้นหา ลองคำอื่นหรือวางลิงก์ได้เลย');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ค้นหาไม่สำเร็จ ลองอีกครั้งนะ');
    } finally { setSearching(false); }
  }
  const skip = async () => { if (!current || !supabase || busy.current) return; await advance(); if (!queuedRef.current.length) player.current?.stopVideo(); };
  const saveRoomControl = async (changes: { is_playing?: boolean; volume?: number; skip_nonce?: string }) => {
    if (!supabase) return;
    const { error } = await supabase.from('room_controls').upsert({ room_id: roomId, ...changes }, { onConflict: 'room_id' });
    if (error) setMessage(`รีโมตใช้ไม่ได้: ${error.message}`);
  };
  const toggle = () => { const next = !playing; setPlaying(next); if (player.current) { if (next) player.current.playVideo(); else player.current.pauseVideo(); } void saveRoomControl({ is_playing: next }); };
  const remoteSkip = () => { if (current) { setPlaying(true); void saveRoomControl({ is_playing: true, skip_nonce: crypto.randomUUID() }); } };
  const copy = async () => { await navigator.clipboard.writeText(inviteUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); };

  if (!isConfigured) return <main className="setup-page"><a className="brand" href="/"><span className="brand-mark"><Music2 size={20}/></span> คืนข้ามปี<span className="brand-dot">.</span></a><div className="setup-card"><span className="setup-icon"><Radio size={26}/></span><div className="eyebrow">เกือบได้เวลาเคานต์ดาวน์</div><h1>ตั้งค่าห้องให้พร้อม<br/>อีกนิดเดียว</h1><p>การเล่นคิวร่วมกันจากหลายมือถือจำเป็นต้องมีฐานข้อมูลกลางแบบเรียลไทม์ เปิดโปรเจกต์ Supabase แล้วใส่ URL และ Anon Key ใน Environment Variables ของ Vercel</p><ol><li>สร้างโปรเจกต์ฟรีที่ <a href="https://supabase.com" target="_blank">supabase.com <ExternalLink size={13}/></a></li><li>รันสคริปต์ SQL ใน <code>supabase/schema.sql</code></li><li>เพิ่มค่าจาก <code>.env.example</code> ใน Vercel แล้ว Deploy ใหม่</li></ol><a className="setup-back" href="/">กลับหน้าแรก <ArrowLeft size={15}/></a></div></main>;

  if (guestMode && !joined) return <main className="guest-page"><a className="brand" href="/"><span className="brand-mark"><Music2 size={20}/></span> คืนข้ามปี<span className="brand-dot">.</span></a><form className="guest-card" onSubmit={join}><span className="guest-emoji">🎤</span><div className="eyebrow">YOU’RE INVITED</div><h1>ขอชื่อหน่อย<br/>แล้วส่งเพลงกัน</h1><p>เข้าร่วมห้อง <b>{roomId}</b></p><label htmlFor="nickname">ชื่อที่เพื่อนจะเห็น</label><input id="nickname" value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="เช่น นัท" maxLength={28} autoFocus/><button className="primary-btn" type="submit">เข้าร่วมปาร์ตี้ <ChevronRight size={17}/></button><small>ไม่ต้องสมัครสมาชิก • ข้อมูลไม่ถูกบันทึก</small></form></main>;
  if (guestMode) return <main className="guest-page"><a className="brand" href="/"><span className="brand-mark"><Music2 size={20}/></span> คืนข้ามปี<span className="brand-dot">.</span></a><section className="guest-card joined-card"><span className="guest-emoji">🎶</span><div className="eyebrow">ห้อง {roomId}</div><h1>ส่งเพลงที่<br/>อยากร้องเลย</h1><p>สวัสดี {nickname} เพลงจะไปต่อท้ายคิวให้เอง</p><form onSubmit={addSong}><label htmlFor="song-link">วางลิงก์ YouTube</label><div className="guest-input"><input id="song-link" value={link} onChange={e=>setLink(e.target.value)} placeholder="วางลิงก์เพลงที่นี่"/><button aria-label="เพิ่มเพลง"><Plus size={20}/></button></div><span className="field-hint">รองรับ youtube.com และ youtu.be</span><button className="primary-btn" type="submit">ส่งขึ้นคิว <Sparkles size={16}/></button></form><div className="search-divider"><span>หรือค้นหาเพลง</span></div><form className="song-search" onSubmit={searchSongs}><label htmlFor="song-search">ชื่อเพลงหรือศิลปิน</label><div className="guest-input"><input id="song-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="เช่น แค่คุณ Musketeers"/><button aria-label="ค้นหาเพลง" disabled={searching}>{searching?<LoaderCircle className="spin" size={19}/>:<Music2 size={19}/>}</button></div></form>{message && <p className="form-message">{message}</p>}{results.length>0 && <div className="search-results"><div className="search-results-head">ผลการค้นหา <span>{results.length} เพลง</span></div>{results.map((song,index)=><button className="search-result" key={song.id} type="button" onClick={()=>void queueSong(song.id,song.title)}><span className="result-index">{String(index+1).padStart(2,'0')}</span><img src={song.thumbnail} alt=""/><span className="result-info"><b>{song.title}</b><small>{song.channel}{song.duration?` · ${song.duration}`:''}</small></span><Plus size={17}/></button>)}</div>}<section className="remote-card"><div className="remote-head"><div><span className="eyebrow">REMOTE CONTROL</span><b>รีโมตจอหลัก</b></div><span className="remote-state"><i/> {current ? (playing?'กำลังเล่น':'พักอยู่') : 'ยังไม่มีเพลง'}</span></div><div className="remote-buttons"><button onClick={toggle} disabled={!current}>{playing?<Pause size={17}/>:<Play size={17}/>} {playing?'พักเพลง':'เล่นต่อ'}</button><button onClick={remoteSkip} disabled={!current}><SkipForward size={17}/> ข้ามเพลง</button></div><label className="remote-volume"><Volume2 size={15}/><span>เสียง</span><input type="range" min="0" max="100" step="5" value={volume} onChange={e=>{const next=Number(e.target.value);setVolume(next);void saveRoomControl({volume:next});}}/><b>{volume}%</b></label></section><div className="guest-queue"><div className="guest-queue-heading">กำลังเล่น <span>{queued.length} เพลงรออยู่</span></div>{queued.slice(0,3).map((song,i)=><div className="guest-song" key={song.id}><span>{String(i+1).padStart(2,'0')}</span><b>{song.title}</b><small>{song.requested_by}</small></div>)}</div><a className="back-link" href={`/room/${encodeURIComponent(roomId)}`}>ดูจอหลัก <ExternalLink size={14}/></a></section></main>;

  return <main className="room-page"><header className="room-nav"><a className="brand" href="/"><span className="brand-mark"><Music2 size={19}/></span> คืนข้ามปี<span className="brand-dot">.</span></a><div className="room-nav-center"><span className="live-dot"/> LIVE <b>{roomId}</b></div><button className="invite-button" onClick={copy}><span><QrCode size={16}/></span>{copied ? 'คัดลอกแล้ว' : 'ชวนเพื่อน'}<Copy size={14}/></button></header>
    <section className="room-heading"><div><div className="eyebrow"><Sparkles size={13}/> PARTY IN SESSION</div><h1>{roomId} <span className="heading-star">✳</span></h1></div><div className="crowd-chip"><Users size={16}/><b>{new Set(songs.map(s=>s.requested_by)).size || 1}</b><span>คนในห้อง</span></div></section>
    <div className="room-grid"><section className="player-column"><div className="player-frame"><div id="youtube-player" className="youtube-player"/>{!current && <div className="empty-player"><span className="empty-disc"><Music2 size={32}/></span><b>เวทีพร้อมแล้ว</b><span>สแกน QR แล้วส่งเพลงแรกขึ้นมาเลย</span></div>}<div className="player-badge"><span className="live-dot"/> ON AIR</div></div><div className="now-playing"><div className="now-art"><Music2 size={20}/></div><div className="now-info"><small>กำลังเล่นอยู่</small><b>{current?.title || 'รอเพลงแรกของคืนนี้'}</b><span>{current ? `ขอโดย ${current.requested_by}` : 'เพลงดี ๆ เริ่มจากคุณ'}</span></div><div className="player-controls"><button onClick={toggle} aria-label={playing?'หยุดชั่วคราว':'เล่น'}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><button onClick={skip} aria-label="ข้ามเพลง"><SkipForward size={18}/></button></div><div className="volume-control"><Volume2 size={16}/><input type="range" min="0" max="100" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);player.current?.setVolume(v);void saveRoomControl({volume:v});}}/></div></div><div className="player-tip"><CircleHelp size={15}/> แตะเล่นหนึ่งครั้งบนจอหลัก หากเบราว์เซอร์ยังไม่เริ่มเพลงอัตโนมัติ</div></section>
      <aside className="side-column"><section className="queue-card"><div className="card-head"><div><span className="eyebrow">UP NEXT</span><h2>คิวเพลง <span>{String(queued.length).padStart(2,'0')}</span></h2></div><span className="queue-live"><i/> เรียลไทม์</span></div><div className="queue-list">{queued.length ? queued.map((song,i)=><article className="queue-song" key={song.id}><span className="song-index">{String(i+1).padStart(2,'0')}</span><span className="song-cover" style={{backgroundImage:`linear-gradient(0deg,rgba(15,12,20,.2),rgba(15,12,20,.2)),url(https://i.ytimg.com/vi/${song.video_id}/mqdefault.jpg)`}}><Music2 size={15}/></span><span className="song-details"><b>{song.title}</b><small>ขอโดย {song.requested_by}</small></span><span className="song-more">•••</span></article>) : <div className="queue-empty"><Music2 size={21}/><span>คิวว่างแล้ว ส่งเพลงแรกของคืนนี้กันเลย</span></div>}</div><div className="queue-foot"><span><span className="live-dot"/> อัปเดตสดทุกเครื่อง</span><span>{queued.length} เพลง</span></div></section>
      <section className="invite-card"><div className="invite-copy"><span className="eyebrow">PASS THE MIC</span><h3>เพื่อนยังไม่มา<br/>ส่ง QR ให้เลย</h3><button onClick={copy}>{copied?'คัดลอกลิงก์แล้ว':'คัดลอกลิงก์ห้อง'} <ArrowLeft size={14}/></button></div><div className="room-qr">{qr ? <img src={qr} alt="QR Code สำหรับเข้าร่วมห้อง"/> : <QrCode size={58}/>}<span>สแกนเพื่อขอเพลง</span></div></section></aside></div>
    <footer className="room-footer"><span><span className="footer-star">✦</span> ทำให้ทุกเพลงเป็นความทรงจำ</span><a href="/">สร้างห้องใหม่ <ArrowLeft size={13}/></a></footer>
  </main>;
}
