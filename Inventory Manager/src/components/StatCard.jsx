export default function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  variant = 'blue',
  onClick,
}) {
  return (
    <div
      className="stat-card"
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      <div style={{ minWidth: 0 }}>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {helper && <div className="stat-helper">{helper}</div>}
      </div>
      {Icon && (
        <div className={`stat-icon stat-icon-${variant}`}>
          <Icon size={21} />
        </div>
      )}
    </div>
  );
}
