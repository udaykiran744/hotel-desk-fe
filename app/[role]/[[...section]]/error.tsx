'use client'
export default function WorkspaceError({ reset }: { error: Error; reset: () => void }) {
  return <div className="access-panel" role="alert"><h1>Something went wrong</h1><p>This section could not be displayed. Your data has not been changed.</p><button type="button" className="workflow-button" onClick={reset}>Try again</button></div>
}
