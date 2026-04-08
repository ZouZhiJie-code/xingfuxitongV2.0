import { useState } from 'react'

interface TextInputProps {
  onTranscript: (text: string) => void
  disabled?: boolean
}

export default function TextInput({
  onTranscript,
  disabled = false
}: TextInputProps) {
  const [text, setText] = useState('')

  const handleSubmit = () => {
    if (text.trim() && !disabled) {
      onTranscript(text.trim())
      setText('')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="输入你的回答... 按回车发送"
        disabled={disabled}
        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
      />
      <button
        onClick={handleSubmit}
        disabled={disabled || !text.trim()}
        className={`px-4 py-3 rounded-lg transition-colors ${
          disabled || !text.trim()
            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            : 'bg-green-600 text-white hover:bg-green-700'
        }`}
      >
        发送
      </button>
    </div>
  )
}