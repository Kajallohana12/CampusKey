import { useEffect, useRef, useState } from 'react'
import { BrowserQRCodeReader } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'

const SCAN_HINTS = new Map([
  [DecodeHintType.TRY_HARDER, true],
  [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]],
])

const SCAN_OPTIONS = {
  delayBetweenScanAttempts: 150,
  delayBetweenScanSuccess: 300,
}

async function openCameraStream() {
  const fallback = {
    audio: false,
    video: { facingMode: { ideal: 'environment' } },
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30 },
      },
    })
  } catch (err) {
    if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
      throw err
    }
    return navigator.mediaDevices.getUserMedia(fallback)
  }
}

async function applyContinuousFocus(stream) {
  const [track] = stream.getVideoTracks()
  if (!track?.getCapabilities) return

  try {
    const modes = track.getCapabilities()?.focusMode
    if (Array.isArray(modes) && modes.includes('continuous')) {
      await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] })
    }
  } catch {
    // Focus control is optional; keep the default camera behaviour.
  }
}

/**
 * Camera QR scanner used by the guard identification page and the borrow
 * handover dialog. The token is verified server-side; the camera is only a
 * convenience for reading the rotating QR.
 */
export default function QrScanner({ onScan, disabled = false }) {
  const videoRef = useRef(null)
  const controlsRef = useRef(null)
  const streamRef = useRef(null)
  const scanHandledRef = useRef(false)
  const [running, setRunning] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(
    () => () => {
      controlsRef.current?.stop()
      controlsRef.current = null
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    },
    [],
  )

  function stop() {
    controlsRef.current?.stop()
    controlsRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setRunning(false)
  }

  async function start() {
    if (starting || running || disabled) return
    setError('')
    setNotice('')
    setStarting(true)
    scanHandledRef.current = false

    let stream = null

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires localhost or HTTPS in a modern browser.')
      }

      stream = await openCameraStream()
      streamRef.current = stream
      await applyContinuousFocus(stream)

      const reader = new BrowserQRCodeReader(SCAN_HINTS, SCAN_OPTIONS)
      const controls = await reader.decodeFromStream(
        stream,
        videoRef.current,
        (result) => {
          if (!result || scanHandledRef.current) return
          scanHandledRef.current = true
          stop()
          setNotice('QR captured.')
          onScan(result.getText())
        },
      )
      // A very fast decode can happen before decodeFromStream resolves and
      // gives us its controls object. In that case the callback already
      // stopped the raw stream; do not retain a newly resolved controller.
      if (scanHandledRef.current) {
        controls.stop()
        return
      }
      controlsRef.current = controls
      setRunning(true)
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access and try again.'
          : err?.name === 'NotFoundError'
            ? 'No camera was found. Connect a webcam and try again.'
            : err?.name === 'NotReadableError'
              ? 'The camera is already in use by another app. Close it and try again.'
              : err?.message || 'Could not start the camera.',
      )
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="scanner">
      <div className="scan-video-wrap">
        <video
          ref={videoRef}
          className="scan-video"
          autoPlay
          muted
          playsInline
        />
        {running ? (
          <div className="scan-frame" aria-hidden="true">
            <span />
          </div>
        ) : (
          <div className="scan-placeholder">
            <span className="scan-placeholder-icon">▣</span>
            <p>{starting ? 'Starting camera…' : 'Camera is off'}</p>
          </div>
        )}
      </div>

      <div className="scanner-actions">
        {running ? (
          <button type="button" className="btn btn-ghost" onClick={stop}>
            Stop camera
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={start}
            disabled={starting || disabled}
          >
            {starting ? 'Starting…' : 'Start camera'}
          </button>
        )}
        <span className="muted small">
          Point the camera at the student&apos;s rotating QR. When showing it from a phone,
          tap the QR to enlarge it first.
        </span>
      </div>

      {notice && <p className="notice">{notice}</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
