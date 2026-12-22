type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; hint?: string }
export function TextField({ label, name, hint, id, ...props }: InputProps) {
  const fieldId = id ?? `field-${name}`
  return <div className="workflow-field"><label htmlFor={fieldId}>{label}{props.required ? ' *' : ''}</label><input id={fieldId} name={name} {...props}/>{hint && <small className="field-hint">{hint}</small>}</div>
}
type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; name: string; options: { value: string; label: string }[]; placeholder?: string }
export function SelectField({ label, name, options, placeholder, id, ...props }: SelectProps) {
  const fieldId = id ?? `field-${name}`
  return <div className="workflow-field"><label htmlFor={fieldId}>{label}{props.required ? ' *' : ''}</label><select id={fieldId} name={name} {...props}>{placeholder && <option value="">{placeholder}</option>}{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
}
export function Fields({ children }: { children: React.ReactNode }) { return <div className="workflow-fields">{children}</div> }
