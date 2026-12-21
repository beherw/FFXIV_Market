export default function WorkshopSelect({ children, leading, className = '', ...selectProps }) {
  return (
    <span className={`workshop-select ${className}`}>
      {leading && <span className="workshop-select-leading">{leading}</span>}
      <span className="workshop-select-field">
        <select {...selectProps}>{children}</select>
        <span className="workshop-select-chevron" aria-hidden="true" />
      </span>
    </span>
  );
}
