import { useEffect, useRef, useState } from 'react'
import { useValley } from '../store'

// Background song: autoplays on load (or on first pointer/key interaction if browser blocks autoplay)
// and toggles independently via the top-right corner button.
// Put your track at public/music/song.mp3 (or change SRC below).
const SRC = '/music/song.mp3'

const playIcon = <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" /></svg>
const pauseIcon = <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>

export default function SongPlayer() {
  const audio = useRef(null)
  const userPaused = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    const a = new Audio(SRC)
    a.loop = true
    a.autoplay = true
    a.volume = 0.5
    audio.current = a

    a.onerror = () => setMissing(true)
    a.onplay = () => setPlaying(true)
    a.onpause = () => setPlaying(false)

    const tryAutoplay = () => {
      if (userPaused.current || !a.paused) return
      a.play().then(() => {
        removeUnlock()
      }).catch(() => {
        setPlaying(false)
      })
    }

    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel']
    const removeUnlock = () => events.forEach((e) => window.removeEventListener(e, tryAutoplay))
    events.forEach((e) => window.addEventListener(e, tryAutoplay, { passive: true }))

    // Attempt immediate autoplay on mount
    tryAutoplay()

    // Also sync if global sound state is toggled explicitly
    const unsub = useValley.subscribe((s, prev) => {
      if (s.sound !== prev.sound) {
        if (s.sound) {
          userPaused.current = false
          a.play().catch(() => setPlaying(false))
        } else {
          userPaused.current = true
          a.pause()
        }
      }
    })

    return () => {
      removeUnlock()
      unsub()
      a.pause()
      a.src = ''
    }
  }, [])

  const toggle = (e) => {
    e.stopPropagation()
    const a = audio.current
    if (!a || missing) return
    if (a.paused) {
      userPaused.current = false
      a.play().catch(() => setPlaying(false))
    } else {
      userPaused.current = true
      a.pause()
    }
  }

  return (
    <button
      className="pill icon song-corner-btn"
      onClick={toggle}
      disabled={missing}
      aria-label={playing ? 'Pause song' : 'Play song'}
      aria-pressed={playing}
      title={missing ? 'Add public/music/song.mp3 to play a song' : playing ? 'Pause song' : 'Play song'}
      style={{ position: 'fixed', top: 18, right: 18, zIndex: 50 }}
    >
      {playing ? pauseIcon : playIcon}
    </button>
  )
}
