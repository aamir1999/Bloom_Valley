import { useEffect, useRef, useState } from 'react'
import { useValley } from '../store'
import { REEL, CODE } from '../night/tod'

// Background song: autoplays on load (or on first pointer/key/wheel gesture if blocked)
// and toggles via the top-right corner button.
// Put your track at public/music/song.mp3 (or change SRC below).
const SRC = '/music/song.mp3'

const playIcon = <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" /></svg>
const pauseIcon = <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>

export default function SongPlayer() {
  const audioRef = useRef(null)
  const userPaused = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [missing, setMissing] = useState(false)
  const hideIcon = REEL && CODE

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.volume = 0.5

    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel']
    const removeUnlock = () => events.forEach((ev) => window.removeEventListener(ev, unlockOnGesture, true))

    const unlockOnGesture = (e) => {
      if (e.target?.closest?.('.song-corner-btn')) {
        removeUnlock()
        return
      }
      if (userPaused.current || !a.paused) {
        removeUnlock()
        return
      }
      a.play()
        .then(() => {
          setBlocked(false)
          removeUnlock()
        })
        .catch(() => {})
    }

    events.forEach((ev) => window.addEventListener(ev, unlockOnGesture, { capture: true, passive: true }))

    a.play()
      .then(() => {
        setBlocked(false)
        removeUnlock()
      })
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
    }
  }, [])

  const toggle = (e) => {
    e.stopPropagation()
    const a = audioRef.current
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

  const showPrompt = REEL && !CODE && blocked && !playing && !missing

  return (
    <>
      <audio
        ref={audioRef}
        src={SRC}
        loop
        preload="auto"
        playsInline
        onPlay={() => {
          setPlaying(true)
          setBlocked(false)
        }}
        onPause={() => setPlaying(false)}
        onError={() => setMissing(true)}
      />
      {!hideIcon && (
        <button
          type="button"
          className={`pill ${showPrompt ? 'song-prompt' : 'icon'} song-corner-btn`}
          onClick={toggle}
          disabled={missing}
          aria-label={playing ? 'Pause song' : 'Play song'}
          aria-pressed={playing}
          title={missing ? 'Add public/music/song.mp3 to play a song' : playing ? 'Pause song' : 'Play song'}
          style={{ position: 'fixed', top: 18, right: 18, zIndex: 999 }}
        >
          {playing ? pauseIcon : playIcon}
          {showPrompt && <span>Tap for music</span>}
        </button>
      )}
    </>
  )
}