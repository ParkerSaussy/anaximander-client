import './LoadingSpinner.css'

function LoadingSpinner() {
  return (
    <div className="loading-overlay" role="status" aria-label="Loading content">
      <div className="loading-spinner" aria-hidden="true">
        <div className="loading-spinner__ring" />
        <img src="/favicon.svg" alt="" />
      </div>
    </div>
  )
}

export default LoadingSpinner
