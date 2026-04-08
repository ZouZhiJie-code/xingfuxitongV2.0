import { useState, useRef, useEffect, useCallback } from 'react'

interface VoiceRecorderProps {
  onRecordingChange: (isRecording: boolean) => void
  onTranscript: (text: string) => void
  disabled?: boolean
}

export default function VoiceRecorder({
  onRecordingChange,
  onTranscript,
  disabled = false
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [supportSpeechAPI, setSupportSpeechAPI] = useState(false)

  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    // 检查浏览器是否支持 Web Speech API
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (SpeechRecognition) {
      setSupportSpeechAPI(true)
      recognitionRef.current = new SpeechRecognition()

      // 配置识别器
      recognitionRef.current.continuous = false
      recognitionRef.current.interimResults = true
      recognitionRef.current.lang = 'zh-CN'

      // 识别结果
      recognitionRef.current.onresult = (event: any) => {
        const results = event.results
        const lastResult = results[results.length - 1]
        const transcript = lastResult[0].transcript.trim()

        if (lastResult.isFinal && transcript) {
          console.log('Recognized:', transcript)
          onTranscript(transcript)
          setIsRecording(false)
          onRecordingChange(false)
          setIsProcessing(false)
        }
      }

      // 错误处理
      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech error:', event.error)
        setError('识别错误: ' + event.error)
        setIsRecording(false)
        onRecordingChange(false)
        setIsProcessing(false)
      }

      // 结束
      recognitionRef.current.onend = () => {
        console.log('Recognition ended')
        setIsRecording(false)
        onRecordingChange(false)
        setIsProcessing(false)
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }
    }
  }, [onRecordingChange, onTranscript])

  const startRecording = async () => {
    if (!supportSpeechAPI) {
      setError('浏览器不支持语音识别，请使用 Chrome 或 Edge')
      return
    }

    setError(null)
    setIsProcessing(true)

    try {
      console.log('Starting speech recognition...')
      recognitionRef.current.start()
      setIsRecording(true)
      onRecordingChange(true)
    } catch (err) {
      console.error('Failed to start:', err)
      setError('启动失败，请重试')
      setIsProcessing(false)
    }
  }

  const stopRecording = () => {
    if (recognitionRef.current && isRecording) {
      recognitionRef.current.stop()
    }
  }

  if (!supportSpeechAPI) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-red-500 text-sm">浏览器不支持语音识别</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={isRecording ? stopRecording : startRecording}
        disabled={disabled || isProcessing}
        className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${
          disabled || isProcessing
            ? 'bg-gray-300 cursor-not-allowed'
            : isRecording
            ? 'bg-red-500 hover:bg-red-600'
            : 'bg-green-600 hover:bg-green-700'
        }`}
      >
        {isProcessing ? (
          <svg className="w-6 h-6 text-white animate-spin" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : isRecording ? (
          <svg className="w-6 h-6 text-white" viewBox="0 0 24 24">
            <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
          </svg>
        ) : (
          <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        )}
      </button>

      <div className="flex flex-col">
        <span className="text-sm text-gray-600">
          {isProcessing
            ? '请说话...'
            : isRecording
            ? '识别中，松开结束'
            : '点击说话'}
        </span>
        {error && (
          <span className="text-xs text-red-500">{error}</span>
        )}
      </div>
    </div>
  )
}