import TextInput from './TextInput'

export default function QuantityInput({ ticker, value, onValueChange }) {
  return (
    <TextInput
      type="number"
      min="1"
      step="1"
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      aria-label={`Quantity of ${ticker} shares`}
      size="sm"
      fullWidth={false}
      className="w-16 text-right tabular-nums"
    />
  )
}
