import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'คืนข้ามปี — คาราโอเกะปาร์ตี้',
  description: 'เปิดห้องคาราโอเกะ สแกน QR แล้วชวนเพื่อนต่อคิวเพลง YouTube แบบเรียลไทม์',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}</body></html>;
}
