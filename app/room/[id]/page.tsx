import Room from '../../ui/Room';

export default function RoomPage({ params, searchParams }: { params: { id: string }; searchParams: { join?: string } }) {
  return <Room roomId={decodeURIComponent(params.id)} guestMode={searchParams.join === '1'} />;
}
