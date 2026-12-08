import { useState, useRef } from 'react'
import axios from 'axios'

export default function TryOnScreen() {
  const [personImg, setPersonImg]     = useState(null)   // object URL for preview
  const [garmentImg, setGarmentImg]   = useState(null)   // object URL for preview
  const [personFile, setPersonFile]   = useState(null)   // raw File object
  const [garmentFile, setGarmentFile] = useState(null)   // raw File object
  const [result, setResult]           = useState(null)   // base64 result from API
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState(null)
  const [progress, setProgress]       = useState('')
  const personRef  = useRef()
  const garmentRef = useRef()

  const PROGRESS_STEPS = [
    'Uploading images…',
    'Analysing body pose…',
    'Warping garment…',
    'Blending result…',
    'Finalising…',
  ]

  const handleTryOn = async () => {
    if (!personFile || !garmentFile) {
      alert('Please upload both a person photo and a garment photo.')
      return
    }
    setLoading(true)
    setError(null)
    setResult(null)

    // Animated progress messages while waiting
    let step = 0
    setProgress(PROGRESS_STEPS[0])
    const progressInterval = setInterval(() => {
      step = (step + 1) % PROGRESS_STEPS.length
      setProgress(PROGRESS_STEPS[step])
    }, 3000)

    try {
      const formData = new FormData()
      formData.append('person',  personFile)
      formData.append('garment', garmentFile)

      // Calls Flask /tryon proxy — which forwards to Colab ngrok
      const response = await axios.post('/api/tryon', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000, // 2 min — VITON-HD inference takes ~30-60s on T4
      })

      const { result_image, mime_type } = response.data
      if (!result_image) throw new Error('No result image returned from server.')

      // Build a data URL from the base64 string
      setResult(`data:${mime_type || 'image/jpeg'};base64,${result_image}`)

    } catch (err) {
      console.error('Try-on error:', err)
      const msg =
        err.response?.data?.error ||
        (err.code === 'ECONNABORTED' ? 'Request timed out — VITON-HD may still be loading. Try again in 30 s.' : null) ||
        err.message ||
        'Something went wrong. Check that your Colab is running.'
      setError(msg)
    } finally {
      clearInterval(progressInterval)
      setProgress('')
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (!result) return
    const a = document.createElement('a')
    a.href = result
    a.download = 'tryon_result.jpg'
    a.click()
  }

  const handleReset = () => {
    setPersonImg(null)
    setPersonFile(null)
    setGarmentImg(null)
    setGarmentFile(null)
    setResult(null)
    setError(null)
  }

  return (
    <div className="screen-pad">
      <div className="screen-header">
        <div>
          <h1 className="screen-title">Virtual Try-On</h1>
          <p className="screen-sub">Powered by VITON-HD</p>
        </div>
        {(result || error) && (
          <button className="btn-secondary" onClick={handleReset}
            style={{ alignSelf: 'center' }}>
            🔄 Try Again
          </button>
        )}
      </div>

      {/* ── Upload row ───────────────────────────────────────────────────── */}
      <div className="tryon-layout">
        <div className="tryon-inputs">
          <UploadBox
            label="Person Photo"
            value={personImg}
            inputRef={personRef}
            onChange={(f) => {
              setPersonFile(f)
              setPersonImg(URL.createObjectURL(f))
              setResult(null)
              setError(null)
            }}
            hint="Front-facing full-body photo"
          />
          <UploadBox
            label="Garment"
            value={garmentImg}
            inputRef={garmentRef}
            onChange={(f) => {
              setGarmentFile(f)
              setGarmentImg(URL.createObjectURL(f))
              setResult(null)
              setError(null)
            }}
            hint="Flat-lay or on-hanger photo"
          />
        </div>

        {/* ── Try-on button ──────────────────────────────────────────────── */}
        <button
          className="btn-tryon"
          onClick={handleTryOn}
          disabled={loading || !personFile || !garmentFile}
        >
          {loading
            ? <span className="tryon-spinner">✨ {progress}</span>
            : '✨ Apply Outfit'}
        </button>

        {/* ── Tips banner ────────────────────────────────────────────────── */}
        {!result && !error && (
          <div className="tryon-tips-banner">
            <span>💡</span>
            <span>Best results: use a well-lit front-facing photo and a garment on a plain background.</span>
          </div>
        )}

        {/* ── Error state ────────────────────────────────────────────────── */}
        {error && (
          <div className="tryon-error">
            <span>⚠️</span>
            <div>
              <strong>Try-On Failed</strong>
              <p>{error}</p>
              <p style={{ marginTop: 6, opacity: 0.75, fontSize: '0.8rem' }}>
                Make sure your Colab notebook is running and the ngrok URL is set in <code>app.py</code>.
              </p>
            </div>
          </div>
        )}

        {/* ── Result ─────────────────────────────────────────────────────── */}
        {result && (
          <div className="tryon-result">
            <div className="tryon-compare">
              <div className="tryon-before">
                <div className="tryon-badge">Before</div>
                <img src={personImg} alt="Before" className="tryon-img" />
              </div>
              <div className="tryon-arrow">→</div>
              <div className="tryon-after">
                <div className="tryon-badge tryon-badge-after">After</div>
                <img src={result} alt="After" className="tryon-img" />
              </div>
            </div>
            <div className="tryon-actions">
              <button className="btn-secondary" onClick={handleReset}>
                🔄 Try Different Garment
              </button>
              <button className="btn-primary" onClick={handleDownload}>
                ⬇️ Download Result
              </button>
            </div>
            <div className="style-tips">
              <strong>Style Tips:</strong> Try lighter tones for summer looks!
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ── UploadBox sub-component ─────────────────────────────────────────────── */
function UploadBox({ label, value, inputRef, onChange, hint }) {
  const handleDrop = (e) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.type.startsWith('image/')) onChange(file)
  }

  return (
    <div
      className="upload-box"
      onClick={() => inputRef.current.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {value ? (
        <>
          <img src={value} alt={label} className="upload-preview" />
          <div className="upload-overlay">
            <span>Click to change</span>
          </div>
        </>
      ) : (
        <div className="upload-hint">
          <span style={{ fontSize: 32 }}>📷</span>
          <div className="upload-hint-label">{label}</div>
          <div className="upload-hint-sub">{hint}</div>
          <div className="upload-hint-sub" style={{ opacity: 0.5, marginTop: 4 }}>
            Click or drag & drop
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files[0]) onChange(e.target.files[0])
        }}
      />
    </div>
  )
}