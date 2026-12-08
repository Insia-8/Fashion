import { useState, useCallback } from 'react'
import { detectClothing } from '../api'

export default function UploadScreen({ onDetected }) {
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState(null)
  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleFile = (f) => {
    if (!f || !f.type.startsWith('image/')) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setError(null)
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }, [])

  const handleDetect = async () => {
    if (!file) return
    setLoading(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('image', file)
      const { data } = await detectClothing(form)
      // data.items = array of detected clothing items
      onDetected(data.items || [])
    } catch (err) {
      setError(err.response?.data?.error || 'Detection failed. Is your Flask API running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="screen">
      <h1 className="screen-title">Upload Wardrobe Photo</h1>
      <p className="screen-sub">Drop a flat-lay or outfit photo. YOLOv8 will detect and classify each item.</p>

      <div
        className={`drop-zone ${dragging ? 'drag-over' : ''} ${preview ? 'has-preview' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input').click()}
      >
        {preview ? (
          <img src={preview} alt="Preview" className="preview-img" />
        ) : (
          <div className="drop-hint">
            <span className="drop-icon">📸</span>
            <p>Drag &amp; drop an image here</p>
            <p className="drop-sub">or click to browse</p>
          </div>
        )}
      </div>

      <input
        id="file-input"
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFile(e.target.files[0])}
      />

      {preview && (
        <div className="upload-actions">
          <button className="btn-secondary" onClick={() => { setPreview(null); setFile(null) }}>
            Clear
          </button>
          <button className="btn-primary" onClick={handleDetect} disabled={loading}>
            {loading ? '🔍 Detecting...' : '🔍 Detect Items'}
          </button>
        </div>
      )}

      {error && <div className="error-banner">{error}</div>}

      {loading && (
        <div className="loading-bar">
          <div className="loading-fill" />
          <p>Running YOLOv8 detection…</p>
        </div>
      )}
    </div>
  )
}