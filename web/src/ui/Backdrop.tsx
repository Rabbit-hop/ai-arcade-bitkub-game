// Dimmed room scene behind the menu-style screens (09-14).
import RoomScene from './scenes/RoomScene'

export default function Backdrop({ dim = 0.74 }: { dim?: number }) {
  return (
    <>
      <RoomScene />
      <div className="a" style={{ left: 0, top: 0, width: 844, height: 390, background: '#10262b', opacity: dim }} />
    </>
  )
}
