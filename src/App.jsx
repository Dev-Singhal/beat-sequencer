import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createEngine, renderPatternToMp3 } from './audio'
import {
  ChevronIcon,
  CloseIcon,
  DownloadIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  WaveIcon,
} from './icons'
import {
  CUSTOM_COLORS,
  DEFAULT_STEPS,
  MAX_CUSTOM_SOUNDS,
  MAX_STEPS,
  MIN_STEPS,
  TRACKS,
  emptyPattern,
  randomPattern,
  resizePattern,
  wandIcon,
} from './tracks'

const BPM_OPTIONS = [80, 90, 100, 110, 120, 128, 136, 140, 146, 150, 160, 174]
const MAX_FILE_BYTES = 10 * 1024 * 1024

export default function App() {
  const [pattern, setPattern] = useState(() => emptyPattern())
  const [steps, setSteps] = useState(DEFAULT_STEPS)
  const [customTracks, setCustomTracks] = useState([])
  const [soundError, setSoundError] = useState('')
  const [isLoadingSound, setIsLoadingSound] = useState(false)
  const [bpm, setBpm] = useState(146)
  const [playing, setPlaying] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [downloadSeconds, setDownloadSeconds] = useState(5)
  const [isRendering, setIsRendering] = useState(false)
  const [downloadModalOpen, setDownloadModalOpen] = useState(false)
  const downloadModalRef = useRef(null)

  const patternRef = useRef(pattern)
  const bpmRef = useRef(bpm)
  const stepsRef = useRef(steps)
  const samplesRef = useRef(new Map())
  const customCounterRef = useRef(0)
  const fileInputRef = useRef(null)

  const allTracks = useMemo(() => [...TRACKS, ...customTracks], [customTracks])
  const trackIds = useMemo(() => allTracks.map((track) => track.id), [allTracks])

  const isPatternEmpty = useMemo(
    () => Object.values(pattern).every((cells) => cells.every((on) => !on)),
    [pattern],
  )

  useEffect(() => {
    patternRef.current = pattern
  }, [pattern])

  useEffect(() => {
    bpmRef.current = bpm
  }, [bpm])

  useEffect(() => {
    stepsRef.current = steps
  }, [steps])

  const engine = useMemo(
    () =>
      createEngine({
        getPattern: () => patternRef.current,
        getBpm: () => bpmRef.current,
        getSteps: () => stepsRef.current,
        getSamples: () => samplesRef.current,
        onStep: setCurrentStep,
      }),
    [],
  )

  const togglePlay = useCallback(async () => {
    if (engine.isPlaying()) {
      engine.stop()
      setPlaying(false)
      return
    }
    await engine.play()
    setPlaying(true)
  }, [engine])

  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== 'Space') return
      const tag = event.target.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      event.preventDefault()
      togglePlay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay])

  useEffect(() => () => engine.stop(), [engine])

  const isPaintingRef = useRef(false)
  const paintValueRef = useRef(false)

  useEffect(() => {
    const onMouseUp = () => {
      isPaintingRef.current = false
    }
    window.addEventListener('mouseup', onMouseUp)
    return () => window.removeEventListener('mouseup', onMouseUp)
  }, [])

  function setCell(trackId, step, value) {
    setPattern((prev) => {
      if (prev[trackId][step] === value) return prev
      const next = { ...prev, [trackId]: [...prev[trackId]] }
      next[trackId][step] = value
      return next
    })
  }

  function startPaint(trackId, step) {
    const value = !pattern[trackId][step]
    isPaintingRef.current = true
    paintValueRef.current = value
    setCell(trackId, step, value)
  }

  function continuePaint(trackId, step) {
    if (!isPaintingRef.current) return
    setCell(trackId, step, paintValueRef.current)
  }

  function changeSteps(delta) {
    const next = Math.min(MAX_STEPS, Math.max(MIN_STEPS, steps + delta))
    if (next === steps) return
    setSteps(next)
    setPattern((prev) => resizePattern(prev, next))
  }

  async function handleSoundFile(event) {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    if (!file || customTracks.length >= MAX_CUSTOM_SOUNDS) return
    setSoundError('')
    if (file.size > MAX_FILE_BYTES) {
      setSoundError('File is too large (max 10 MB)')
      return
    }
    setIsLoadingSound(true)
    try {
      const buffer = await engine.decode(await file.arrayBuffer())
      customCounterRef.current += 1
      const id = `custom-${customCounterRef.current}`
      const used = new Set(customTracks.map((track) => track.color))
      const color = CUSTOM_COLORS.find((c) => !used.has(c)) ?? CUSTOM_COLORS[0]
      const name = file.name.replace(/\.[^.]+$/, '') || 'Custom sound'
      samplesRef.current.set(id, buffer)
      setCustomTracks((prev) => [...prev, { id, name, color, custom: true }])
      setPattern((prev) => ({ ...prev, [id]: Array(stepsRef.current).fill(false) }))
    } catch {
      setSoundError("Couldn't read that file as audio")
    } finally {
      setIsLoadingSound(false)
    }
  }

  function removeCustomTrack(id) {
    samplesRef.current.delete(id)
    setCustomTracks((prev) => prev.filter((track) => track.id !== id))
    setPattern((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const [bpmOpen, setBpmOpen] = useState(false)
  const bpmRootRef = useRef(null)

  useEffect(() => {
    if (!bpmOpen) return
    function onPointerDown(event) {
      if (bpmRootRef.current && !bpmRootRef.current.contains(event.target)) {
        setBpmOpen(false)
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setBpmOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [bpmOpen])

  useEffect(() => {
    if (!downloadModalOpen) return
    function onPointerDown(event) {
      if (downloadModalRef.current && !downloadModalRef.current.contains(event.target)) {
        setDownloadModalOpen(false)
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setDownloadModalOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [downloadModalOpen])

  async function handleDownload() {
    if (isRendering) return
    setIsRendering(true)
    try {
      const blob = await renderPatternToMp3({
        pattern: patternRef.current,
        bpm: bpmRef.current,
        durationSeconds: downloadSeconds,
        steps: stepsRef.current,
        samples: samplesRef.current,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `beat-${downloadSeconds}s.mp3`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      setDownloadModalOpen(false)
    } finally {
      setIsRendering(false)
    }
  }

  return (
    <div className="app">
      <section className="deck">
        <header className="toolbar">
          <button
            type="button"
            className={['play', playing ? 'playing' : ''].filter(Boolean).join(' ')}
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            aria-pressed={playing}
          >
            <span className="play-pulse" />
            <span className="play-rim">
              <span className="play-shadow" />
              <span className="play-face">
                <span className="play-icon" key={playing ? 'pause' : 'play'}>
                  {playing ? <PauseIcon /> : <PlayIcon />}
                </span>
              </span>
            </span>
          </button>

          <div className="bpm" ref={bpmRootRef}>
            <button
              type="button"
              className="bpm-trigger"
              onClick={() => setBpmOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={bpmOpen}
            >
              <span className="bpm-rim">
                <span className="bpm-shadow" />
                <span className="bpm-face">
                  <span className="bpm-label">BPM</span>
                  <span className="bpm-value">{bpm}</span>
                  <span className="bpm-caret">
                    <ChevronIcon />
                  </span>
                </span>
              </span>
            </button>
            {bpmOpen && (
              <ul className="bpm-menu" role="listbox">
                {BPM_OPTIONS.map((value) => (
                  <li key={value} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={value === bpm}
                      className={['bpm-option', value === bpm ? 'selected' : '']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        setBpm(value)
                        setBpmOpen(false)
                      }}
                    >
                      {value}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="stepper" role="group" aria-label="Number of steps">
            <button
              type="button"
              className="pill pill-icon-only"
              onClick={() => changeSteps(-1)}
              disabled={steps <= MIN_STEPS}
              title="Delete last column"
              aria-label="Delete last column"
            >
              <span className="pill-rim">
                <span className="pill-shadow" />
                <span className="pill-face">
                  <MinusIcon className="pill-icon" />
                </span>
              </span>
            </button>
            <div className="readout" aria-live="polite">
              <span className="readout-label">Steps</span>
              <span className="readout-value">{steps}</span>
            </div>
            <button
              type="button"
              className="pill pill-icon-only"
              onClick={() => changeSteps(1)}
              disabled={steps >= MAX_STEPS}
              title="Add column"
              aria-label="Add column"
            >
              <span className="pill-rim">
                <span className="pill-shadow" />
                <span className="pill-face">
                  <PlusIcon className="pill-icon" />
                </span>
              </span>
            </button>
          </div>

          <div className="spacer" />

          <button
            type="button"
            className="pill"
            onClick={() => setPattern(emptyPattern(trackIds, steps))}
            disabled={isPatternEmpty}
          >
            <span className="pill-rim">
              <span className="pill-shadow" />
              <span className="pill-face">
                <span className="pill-label">Clear</span>
              </span>
            </span>
          </button>
          <button type="button" className="pill pill-icon-only" onClick={() => setPattern(randomPattern(trackIds, steps))} title="Randomize pattern">
            <span className="pill-rim">
              <span className="pill-shadow" />
              <span className="pill-face">
                <img src={wandIcon} alt="Random" className="pill-icon" />
              </span>
            </span>
          </button>

          <button
            type="button"
            className="pill pill-icon-only"
            onClick={() => setDownloadModalOpen(true)}
            disabled={isPatternEmpty}
            title="Download as MP3"
          >
            <span className="pill-rim">
              <span className="pill-shadow" />
              <span className="pill-face">
                <DownloadIcon className="pill-icon" />
              </span>
            </span>
          </button>
        </header>

        {downloadModalOpen && (
          <div className="modal-overlay">
            <div className="modal" role="dialog" aria-modal="true" aria-label="Export as MP3" ref={downloadModalRef}>
              <h2 className="modal-title">Export MP3</h2>
              <p className="modal-subtitle">Choose a length for your download</p>

              <div className="modal-duration">
                <div className="duration-track">
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={downloadSeconds}
                    onChange={(event) => setDownloadSeconds(Number(event.target.value))}
                    className="duration-slider"
                    aria-label="Download length in seconds"
                  />
                </div>
                <span className="duration-value">{downloadSeconds}s</span>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-cancel"
                  onClick={() => setDownloadModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="pill"
                  onClick={handleDownload}
                  disabled={isRendering || isPatternEmpty}
                >
                  <span className="pill-rim">
                    <span className="pill-shadow" />
                    <span className="pill-face">
                      <DownloadIcon className="pill-icon" />
                      <span className="pill-label">{isRendering ? 'Rendering…' : 'Download'}</span>
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="board" style={{ '--steps': steps }}>
          {allTracks.map((track) => (
            <div className="row" key={track.id}>
              <div className="track-slot">
                <button
                  type="button"
                  className="track-btn"
                  style={{ color: track.color }}
                  onClick={() => engine.tap(track.id)}
                  title={`Preview ${track.name}`}
                >
                  {track.custom ? (
                    <WaveIcon className="track-icon track-icon-custom" />
                  ) : (
                    <img src={track.icon} alt="" className="track-icon" />
                  )}
                </button>
                {track.custom && (
                  <button
                    type="button"
                    className="track-remove"
                    onClick={() => removeCustomTrack(track.id)}
                    title={`Remove ${track.name}`}
                    aria-label={`Remove ${track.name}`}
                  >
                    <CloseIcon />
                  </button>
                )}
              </div>
              {(pattern[track.id] ?? []).map((on, step) => {
                const group = Math.floor(step / 4) % 2 === 0 ? 'group-a' : 'group-b'
                return (
                  <button
                    key={`${track.id}-${step}`}
                    type="button"
                    className={[
                      'cell',
                      group,
                      on ? 'on' : '',
                      currentStep === step ? 'playhead' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{ '--accent': track.color }}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      startPaint(track.id, step)
                    }}
                    onMouseEnter={() => continuePaint(track.id, step)}
                    aria-label={`${track.name} step ${step + 1}`}
                    aria-pressed={on}
                  />
                )
              })}
            </div>
          ))}

          {customTracks.length < MAX_CUSTOM_SOUNDS && (
            <div className="add-sound">
              <button
                type="button"
                className="add-sound-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoadingSound}
                title="Add your own sound as a new row"
                aria-label="Add custom sound"
              >
                <PlusIcon className="add-sound-icon" />
              </button>
              <span className={['add-sound-text', soundError ? 'error' : ''].filter(Boolean).join(' ')}>
                {soundError ||
                  (isLoadingSound
                    ? 'Loading sound…'
                    : `Add your own sound (${customTracks.length}/${MAX_CUSTOM_SOUNDS}) — mp3, wav, ogg`)}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="file-input"
                onChange={handleSoundFile}
                aria-label="Upload a sound file"
              />
            </div>
          )}

          <div className="step-numbers">
            <span className="gutter" />
            {Array.from({ length: steps }, (_, step) => (
              <span key={step} className={currentStep === step ? 'active' : ''}>
                {step + 1}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
