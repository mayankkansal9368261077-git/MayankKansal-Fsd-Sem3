import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export function Loading({ label = 'Loading data...', inline = false }) {
  if (inline) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span className="spinner spinner-sm" />
        <span className="text-muted">{label}</span>
      </div>
    );
  }

  return (
    <div className="state-box">
      <span className="spinner" />
      <p className="state-desc">{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="state-box">
      <div className="state-icon state-icon-error">
        <AlertCircle size={24} />
      </div>
      <div className="state-title">{title}</div>
      {message && <div className="state-desc">{message}</div>}
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} /> Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'No records found', description, action }) {
  return (
    <div className="state-box">
      <div className="state-icon">
        <Icon size={24} />
      </div>
      <div className="state-title">{title}</div>
      {description && <div className="state-desc">{description}</div>}
      {action}
    </div>
  );
}

export default Loading;
