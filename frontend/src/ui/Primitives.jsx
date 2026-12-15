import { AlertCircle, CheckCircle2, Loader2, QrCode, RefreshCw } from 'lucide-react';

const toneClassNames = Object.freeze({
  success: 'tone-success',
  warning: 'tone-warning',
  danger: 'tone-danger',
  neutral: 'tone-neutral',
  accent: 'tone-accent',
});

export function Button({
  children,
  className = '',
  icon: Icon,
  type = 'button',
  variant = 'primary',
  ...props
}) {
  return (
    <button className={`button button-${variant} ${className}`} type={type} {...props}>
      {Icon ? <Icon aria-hidden="true" size={18} /> : null}
      <span>{children}</span>
    </button>
  );
}

export function StatusChip({ children, tone = 'neutral' }) {
  const className = toneClassNames[tone] || toneClassNames.neutral;

  return <span className={`status-chip ${className}`}>{children}</span>;
}

export function MetricCard({
  detail = '',
  icon: Icon,
  label,
  tone = 'neutral',
  value,
}) {
  return (
    <article className="metric-card">
      <div className="metric-card-top">
        {Icon ? <Icon aria-hidden="true" size={20} /> : null}
        <StatusChip tone={tone}>{label}</StatusChip>
      </div>
      <strong>{value}</strong>
      {detail ? <p>{detail}</p> : null}
    </article>
  );
}

export function LoadingState({ label = 'Loading workspace' }) {
  return (
    <div className="state-panel" role="status" aria-live="polite">
      <Loader2 aria-hidden="true" className="spin" size={22} />
      <p>{label}</p>
    </div>
  );
}

export function EmptyState({ title, message }) {
  return (
    <div className="state-panel">
      <CheckCircle2 aria-hidden="true" size={24} />
      <h3>{title}</h3>
      <p>{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-panel state-error" role="alert">
      <AlertCircle aria-hidden="true" size={24} />
      <h3>Something needs attention</h3>
      <p>{message}</p>
      {onRetry ? (
        <Button icon={RefreshCw} onClick={onRetry} variant="outline">
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function UnauthorizedState({ onReturn }) {
  return (
    <div className="state-panel state-error" role="alert">
      <AlertCircle aria-hidden="true" size={24} />
      <h2>Unauthorized</h2>
      <p>Your current role cannot open this workspace.</p>
      <Button onClick={onReturn} variant="outline">
        Return to my workspace
      </Button>
    </div>
  );
}

export function PendingAction({ label, status }) {
  return (
    <div className="pending-action" role="status" aria-live="polite">
      <span>{label}</span>
      <StatusChip tone="warning">{status}</StatusChip>
    </div>
  );
}

export function QRPreview() {
  return (
    <div className="qr-preview" aria-label="QR check-in preview">
      <QrCode aria-hidden="true" size={88} strokeWidth={1.7} />
    </div>
  );
}
