'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Disc3, Headphones, Music2, QrCode, Sparkles, Volume2 } from 'lucide-react';

const suggestions = ['โต๊ะริม', 'ฤดูที่ฉันเหงา', 'เพื่อนเล่น ไม่เล่นเพื่อน'];
function makeRoomId(name: string) {
  const slug = name.trim().toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '');
  return slug || Math.random().toString(36).slice(2, 8);
}

export default function Landing() {
  const [name, setName] = useState('');
  const router = useRouter();
  const open = (value = name) => { const id = makeRoomId(value); router.push(`/room/${encodeURIComponent(id)}`); };
  return <main className="landing">
    <nav className="nav"><a className="brand" href="/"><span className="brand-mark"><Disc3 size={21}/></span> คืนข้ามปี<span className="brand-dot">.</span></a><span className="nav-note"><span className="live-dot"/> ปาร์ตี้ของคุณ เริ่มได้เลย</span></nav>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><Sparkles size={14}/> NEW YEAR, NEW PLAYLIST</div>
        <h1>คืนที่ดี<br/>ต้องมี <span className="gradient-text">เพลงเรา</span></h1>
        <p className="hero-desc">เปิดห้องคาราโอเกะให้เพื่อน สแกน QR แล้วส่งเพลงที่ชอบขึ้นจอใหญ่ได้เลย ไม่ต้องสมัคร ไม่ต้องแย่งไมค์</p>
        <form className="create-form" onSubmit={e => { e.preventDefault(); open(); }}>
          <label htmlFor="room-name">ตั้งชื่อห้องของคุณ</label>
          <div className="input-row"><input id="room-name" value={name} onChange={e => setName(e.target.value)} placeholder="เช่น บ้านริมน้ำ countdown" maxLength={48}/><button type="submit">เปิดห้อง <ArrowUpRight size={17}/></button></div>
          <span className="form-hint"><span className="live-dot"/> สร้างห้องฟรี • แชร์ลิงก์ได้ทันที</span>
        </form>
        <div className="suggestions"><span>ลองชื่อนี้</span>{suggestions.map(s => <button key={s} onClick={() => open(s)}>{s}</button>)}</div>
      </div>
      <div className="hero-art" aria-label="ตัวอย่างจอคาราโอเกะและคิวเพลง">
        <div className="glow glow-pink"/><div className="glow glow-blue"/>
        <div className="screen-card">
          <div className="screen-top"><span><i/> LIVE ROOM</span><span className="screen-room">บ้านริมน้ำ <span>↗</span></span></div>
          <div className="video-box"><div className="video-wash"/><div className="equalizer"><b/><b/><b/><b/><b/><b/><b/><b/><b/><b/><b/></div><div className="play-orb"><span/></div><div className="video-caption"><small>NOW PLAYING</small><strong>แค่คุณ — Musketeers</strong></div><span className="video-time">03:42</span></div>
          <div className="screen-bottom"><div className="screen-queue"><div className="queue-title"><span>คิวต่อไป</span><b>03 เพลง</b></div>{[['01','ภาพจำ','ป๊อบ'],['02','เธอทั้งนั้น','กร'],['03','ฤดูที่ฉันเหงา','Flure']].map(([n,t,a])=><div className="mini-song" key={n}><span className="mini-n">{n}</span><span className="mini-art">♫</span><span className="mini-info"><b>{t}</b><small>{a}</small></span><span className="mini-dot">•••</span></div>)}</div><div className="qr-tile"><div className="fake-qr"><QrCode size={63}/></div><span>สแกนเพื่อขอเพลง</span><small>join party ↗</small></div></div>
        </div>
        <div className="float-pill float-one"><span className="pill-icon pink"><Music2 size={16}/></span> เพลงเข้าแล้ว <b>+1</b></div>
        <div className="float-pill float-two"><span className="avatar-stack"><i>น</i><i>พ</i><i>ต</i></span> <span>เพื่อนกำลังฟัง <b>12 คน</b></span></div>
      </div>
    </section>
    <section className="feature-strip"><div><span className="feature-icon"><QrCode/></span><span><b>สแกนแล้วส่งเพลง</b><small>มือถือทุกคนเป็นรีโมต</small></span></div><div><span className="feature-icon"><Volume2/></span><span><b>คิวเดียว เล่นต่อเนื่อง</b><small>เพลงไม่สะดุด ปาร์ตี้ไม่พัก</small></span></div><div><span className="feature-icon"><Headphones/></span><span><b>ไม่ต้องมีบัญชี</b><small>แค่มีลิงก์ YouTube ก็พอ</small></span></div></section>
    <footer><span>ทำให้ทุกเพลงเป็นความทรงจำ <span className="gradient-text">✦</span></span><span>สำหรับทุกคืนที่เราอยากจำ</span></footer>
  </main>;
}
