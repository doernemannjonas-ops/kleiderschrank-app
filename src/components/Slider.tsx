import { useId, type InputHTMLAttributes } from 'react'
import styles from './Slider.module.css'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string
  display: string
  value: number
  onChange: (value: number) => void
}

export function Slider({ label, display, onChange, ...rest }: Props) {
  const id = useId()
  return (
    <div className={styles.slider}>
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{display}</output>
      <input id={id} type="range" onChange={(e) => onChange(e.target.valueAsNumber)} {...rest} />
    </div>
  )
}
