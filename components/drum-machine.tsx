"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react"
import {
  AudioLines,
  CircleHelp,
  Disc3,
  Drum,
  Headphones,
  RotateCcw,
  Shuffle,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react"

const STEPS = 16

const TRACKS = [
  { id: "kick", name: "Kick", detail: "Deep punch", key: "K", color: "coral" },
  { id: "snare", name: "Snare", detail: "Sharp crack", key: "S", color: "gold" },
  { id: "hat", name: "Closed hat", detail: "Tight shimmer", key: "H", color: "mint" },
  { id: "open", name: "Open hat", detail: "Long wash", key: "O", color: "lavender" },
] as const

type TrackId = (typeof TRACKS)[number]["id"]
type Pattern = Record<TrackId, boolean[]>
type Mutes = Record<TrackId, boolean>

const INITIAL_PATTERN: Pattern = {
  kick: [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
  snare: [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
  hat: [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
  open: [false, false, false, false, false, false, false, true, false, false, false, false, false, false, false, true],
}

function createNoise(context: AudioContext, duration: number) {
  const buffer = context.createBuffer(1, context.sampleRate * duration, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

function playSound(context: AudioContext, destination: AudioNode, track: TrackId, time: number) {
  const output = context.createGain()
  output.connect(destination)

  if (track === "kick") {
    const oscillator = context.createOscillator()
    const volume = context.createGain()
    oscillator.type = "sine"
    oscillator.frequency.setValueAtTime(150, time)
    oscillator.frequency.exponentialRampToValueAtTime(42, time + 0.16)
    volume.gain.setValueAtTime(0.9, time)
    volume.gain.exponentialRampToValueAtTime(0.001, time + 0.34)
    oscillator.connect(volume).connect(output)
    oscillator.start(time)
    oscillator.stop(time + 0.35)
  } else if (track === "snare") {
    const noise = context.createBufferSource()
    const noiseFilter = context.createBiquadFilter()
    const noiseVolume = context.createGain()
    noise.buffer = createNoise(context, 0.2)
    noiseFilter.type = "highpass"
    noiseFilter.frequency.value = 1400
    noiseVolume.gain.setValueAtTime(0.48, time)
    noiseVolume.gain.exponentialRampToValueAtTime(0.001, time + 0.19)
    noise.connect(noiseFilter).connect(noiseVolume).connect(output)
    noise.start(time)
    noise.stop(time + 0.2)

    const body = context.createOscillator()
    const bodyVolume = context.createGain()
    body.type = "triangle"
    body.frequency.setValueAtTime(180, time)
    bodyVolume.gain.setValueAtTime(0.28, time)
    bodyVolume.gain.exponentialRampToValueAtTime(0.001, time + 0.1)
    body.connect(bodyVolume).connect(output)
    body.start(time)
    body.stop(time + 0.11)
  } else {
    const noise = context.createBufferSource()
    const filter = context.createBiquadFilter()
    const volume = context.createGain()
    noise.buffer = createNoise(context, track === "open" ? 0.55 : 0.12)
    filter.type = "highpass"
    filter.frequency.value = track === "open" ? 6500 : 7800
    volume.gain.setValueAtTime(track === "open" ? 0.22 : 0.16, time)
    volume.gain.exponentialRampToValueAtTime(0.001, time + (track === "open" ? 0.45 : 0.055))
    noise.connect(filter).connect(volume).connect(output)
    noise.start(time)
    noise.stop(time + (track === "open" ? 0.46 : 0.06))
  }
}

export function DrumMachine() {
  const [pattern, setPattern] = useState<Pattern>(INITIAL_PATTERN)
  const [mutes, setMutes] = useState<Mutes>({ kick: false, snare: false, hat: false, open: false })
  const [tempo, setTempo] = useState(112)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [volume, setVolume] = useState(75)
  const contextRef = useRef<AudioContext | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const patternRef = useRef(pattern)
  const mutesRef = useRef(mutes)
  const tempoRef = useRef(tempo)
  const volumeRef = useRef(volume)

  useEffect(() => { patternRef.current = pattern }, [pattern])
  useEffect(() => { mutesRef.current = mutes }, [mutes])
  useEffect(() => { tempoRef.current = tempo }, [tempo])
  useEffect(() => { volumeRef.current = volume }, [volume])

  const toggleStep = (track: TrackId, step: number) => {
    setPattern((current) => ({
      ...current,
      [track]: current[track].map((active, index) => index === step ? !active : active),
    }))
  }

  const toggleMute = (track: TrackId) => {
    setMutes((current) => ({ ...current, [track]: !current[track] }))
  }

  const stop = useCallback(() => {
    setIsPlaying(false)
    setCurrentStep(-1)
  }, [])

  useEffect(() => {
    if (!isPlaying) return
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      setCurrentStep(step)
      const context = contextRef.current
      const master = masterRef.current
      if (context && master) {
        master.gain.setTargetAtTime(volumeRef.current / 100, context.currentTime, 0.015)
        TRACKS.forEach(({ id }) => {
          if (patternRef.current[id][step] && !mutesRef.current[id]) {
            playSound(context, master, id, context.currentTime)
          }
        })
      }
      step = (step + 1) % STEPS
      timer = setTimeout(tick, 60_000 / tempoRef.current / 4)
    }
    tick()
    return () => clearTimeout(timer)
  }, [isPlaying])

  const start = async () => {
    const AudioContextConstructor = window.AudioContext
    if (!AudioContextConstructor) return
    if (!contextRef.current) {
      contextRef.current = new AudioContextConstructor()
      masterRef.current = contextRef.current.createGain()
      masterRef.current.gain.value = volumeRef.current / 100
      masterRef.current.connect(contextRef.current.destination)
    }
    if (contextRef.current.state === "suspended") await contextRef.current.resume()
    setIsPlaying(true)
  }

  const randomize = () => {
    setPattern({
      kick: Array.from({ length: STEPS }, (_, i) => i % 4 === 0 || Math.random() > 0.86),
      snare: Array.from({ length: STEPS }, (_, i) => i % 8 === 4 || (i % 4 === 2 && Math.random() > 0.75)),
      hat: Array.from({ length: STEPS }, () => Math.random() > 0.35),
      open: Array.from({ length: STEPS }, (_, i) => i % 8 === 7 && Math.random() > 0.45),
    })
  }

  const adjustTempo = (amount: number) => setTempo((current) => Math.min(180, Math.max(60, current + amount)))

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <a className="brand" href="#" aria-label="Pocket Rhythm home">
          <span className="brand-mark"><AudioLines size={21} strokeWidth={2.2} /></span>
          <span>pocket<span className="brand-light">rhythm</span></span>
        </a>
        <div className="header-note"><span className="status-dot" /> YOUR LITTLE BEAT STUDIO</div>
        <div className="icon-button help-button" aria-hidden="true">
          <CircleHelp size={19} />
        </div>
      </header>

      <section className="studio-content" aria-label="Drum machine">
        <div className="intro-row">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" /> A PLAYGROUND FOR YOUR INNER PRODUCER</p>
            <h1>Find your <span>rhythm.</span></h1>
            <p className="intro-copy">A few little sounds. A whole lot of feeling. Make a beat that’s yours.</p>
          </div>
          <div className="intro-sticker" aria-hidden="true">
            <Disc3 size={34} strokeWidth={1.4} />
            <span>LOOP<br />YOURSELF<br />IN</span>
          </div>
        </div>

        <section className="machine-card" aria-label="Sequencer controls">
          <div className="machine-topline">
            <div className="machine-name"><span className="machine-led" /> BEAT MACHINE <span className="machine-version">NO. 001</span></div>
            <div className="machine-right-note"><Headphones size={14} /> BEST WITH HEADPHONES</div>
          </div>

          <div className="transport">
            <div className="transport-main">
              <button
                className={`play-button ${isPlaying ? "playing" : ""}`}
                onClick={isPlaying ? stop : start}
                aria-label={isPlaying ? "Pause playback" : "Start playback"}
              >
                {isPlaying ? <Square size={18} fill="currentColor" /> : <span className="play-triangle" />}
                <span>{isPlaying ? "PAUSE" : "PLAY BEAT"}</span>
              </button>
              <button className="transport-icon" onClick={stop} aria-label="Stop playback" title="Stop">
                <Square size={16} />
              </button>
              <div className="transport-divider" />
              <div className="tempo-control">
                <span className="control-label">TEMPO</span>
                <div className="tempo-readout">
                  <button onClick={() => adjustTempo(-1)} aria-label="Decrease tempo">−</button>
                  <strong>{tempo}</strong>
                  <button onClick={() => adjustTempo(1)} aria-label="Increase tempo">+</button>
                </div>
                <span className="tempo-unit">BPM</span>
              </div>
              <input
                className="tempo-slider"
                aria-label="Tempo"
                type="range"
                min="60"
                max="180"
                value={tempo}
                onChange={(event) => setTempo(Number(event.target.value))}
                style={{ "--range-progress": `${((tempo - 60) / 120) * 100}%` } as CSSProperties}
              />
            </div>
            <div className="transport-actions">
              <button className="action-button" onClick={randomize}><Shuffle size={15} /> <span>Surprise me</span></button>
              <button className="action-button" onClick={() => setPattern({ kick: Array(STEPS).fill(false), snare: Array(STEPS).fill(false), hat: Array(STEPS).fill(false), open: Array(STEPS).fill(false) })}><RotateCcw size={15} /> <span>Clear</span></button>
            </div>
          </div>

          <div className="sequencer-wrap">
            <div className="step-numbers" aria-hidden="true">
              <div className="track-heading"><Drum size={15} /> <span>INSTRUMENT</span></div>
              {Array.from({ length: STEPS }, (_, i) => (
                <div key={i} className={`step-number ${i % 4 === 0 ? "bar-start" : ""}`}>{i + 1}</div>
              ))}
              <div className="track-tools-heading">MUTE</div>
            </div>
            <div className="track-list">
              {TRACKS.map((track) => (
                <div className={`track-row track-${track.color}`} key={track.id}>
                  <div className="track-label">
                    <span className="track-indicator" />
                    <span className="track-copy"><strong>{track.name}</strong><small>{track.detail}</small></span>
                  </div>
                  {pattern[track.id].map((active, index) => (
                    <button
                      key={index}
                      className={`step-cell ${active ? "active" : ""} ${currentStep === index ? "current" : ""} ${index % 4 === 0 ? "bar-start" : ""}`}
                      onClick={() => toggleStep(track.id, index)}
                      aria-label={`${active ? "Deactivate" : "Activate"} ${track.name} on step ${index + 1}`}
                      aria-pressed={active}
                    >
                      <span />
                    </button>
                  ))}
                  <button
                    className={`mute-button ${mutes[track.id] ? "muted" : ""}`}
                    onClick={() => toggleMute(track.id)}
                    aria-label={`${mutes[track.id] ? "Unmute" : "Mute"} ${track.name}`}
                    aria-pressed={mutes[track.id]}
                  >
                    {mutes[track.id] ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="machine-footer">
            <div className="step-legend"><span className="legend-dot" /> <span>STEP ACTIVE</span><span className="legend-playhead" /> <span>PLAYHEAD</span></div>
            <div className="master-volume"><Volume2 size={15} /><input type="range" min="0" max="100" value={volume} aria-label="Master volume" style={{ "--range-progress": `${volume}%` } as CSSProperties} onChange={(event) => setVolume(Number(event.target.value))} /><span>VOL</span></div>
          </div>
        </section>

        <div className="bottom-note">
          <p><span className="sparkle">✳</span> Made for happy accidents.</p>
          <p>NO RULES. JUST RHYTHM.</p>
        </div>
      </section>
    </main>
  )
}
