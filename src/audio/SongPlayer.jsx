import { useEffect, useRef, useState } from 'react'
import { useValley } from '../store'
import { REEL } from '../night/tod'

const SRC = '/music/song.mp3'

const playIcon = <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" /></svg>
const pauseIcon = <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>

export default function SongPlayer() {
  const audio = useRef(null)
  const userPaused = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    const a = new Audio(SRC)
    a.loop = true
    a.preload = 'auto'
    a.volume = 0.5
    audio.current = a

    a.onerror = () => setMissing(true)
    a.onplay = () => {
      setPlaying(true)
      setBlocked(false)
    }
    a.onpause = () => setPlaying(false)

    const events = ['pointerdown', 'keydown', 'touchstart']
    const removeUnlock = () => events.forEach((ev) => window.removeEventListener(ev, unlockOnGesture, true))

    const unlockOnGesture = (e) => {
      // Ignore clicks directly on the song button; its own onClick handles play/pause
      if (e.target?.closest?.('.song-corner-btn')) {
        removeUnlock()
        return
      }
      if (userPaused.current || !a.paused) {
        removeUnlock()
        return
      }
      a.play()
        .then(() => removeUnlock())
        .catch(() => {})
    }

    events.forEach((ev) => window.addEventListener(ev, unlockOnGesture, { capture: true, passive: true }))

    // Try immediate autoplay on load
    a.play()
      .then(() => removeUnlock())
      .catch(() => {
        setPlaying(false)
        setBlocked(true)
      })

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
      a.play()
        .then(() => setBlocked(false))
        .catch(() => setPlaying(false))
    } else {
      userPaused.current = true
      a.pause()
    }
  }

  return (
    <button
      type="button"
      className={`pill ${REEL && blocked && !playing && !missing ? '' : 'icon'} song-corner-btn`}
      onClick={toggle}
      disabled={missing}
      aria-label={playing ? 'Pause song' : 'Play song'}
      aria-pressed={playing}
      title={missing ? 'Add public/music/song.mp3 to play a song' : playing ? 'Pause song' : 'Play song'}
      style={{ position: 'fixed', top: 18, right: 18, zIndex: 999 }}
    >
      {playing ? pauseIcon : playIcon}
      {REEL && blocked && !playing && !missing && <span>Tap for music</span>}
    </button>
  )
}