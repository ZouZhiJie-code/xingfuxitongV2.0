import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import VoiceRecorder from '../components/VoiceRecorder'
import ChatMessage from '../components/ChatMessage'
import type { Message } from '../components/ChatMessage'

interface DimensionData {
  dimension: string
  score: number | null
  fact: string
  confirmed: boolean
}

export default function ChatPage() {
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([])
  const [currentDimension, setCurrentDimension] = useState(0)
  const [dimensionData, setDimensionData] = useState<DimensionData[]>([])
  const [isRecording, setIsRecording] = useState(false)
  const [logId, setLogId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const dimensions = ['健康', '经济', '自主', '热爱与擅长', '人际', '美德', '意义']

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const startNewLog = async () => {
    try {
      const response = await fetch('/api/logs/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })
      const data = await response.json()
      setLogId(data.log_id)
      setDimensionData(dimensions.map(d => ({
        dimension: d,
        score: null,
        fact: '',
        confirmed: false
      })))
      setCurrentDimension(0)
      setMessages([{
        role: 'assistant',
        content: `晚上好，今天是 ${data.date}，我们来开始日复盘。第一个维度是${dimensions[0]}。请问昨晚睡了多少小时？`
      }])
    } catch (error) {
      console.error('Failed to start log:', error)
    }
  }

  const handleVoiceInput = async (text: string) => {
    if (!logId) return

    const userMessage: Message = { role: 'user', content: text }
    setMessages(prev => [...prev, userMessage])

    try {
      const response = await fetch(`/api/logs/${logId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, dimension: currentDimension })
      })
      const data = await response.json()

      if (data.score !== undefined) {
        const scoreMessage: Message = {
          role: 'assistant',
          content: data.response
        }
        setMessages(prev => [...prev, scoreMessage])

        if (data.score !== null) {
          setDimensionData(prev => prev.map((d, i) =>
            i === currentDimension
              ? { ...d, score: data.score, fact: data.fact, confirmed: false }
              : d
          ))
        }
      } else {
        const aiMessage: Message = { role: 'assistant', content: data.response }
        setMessages(prev => [...prev, aiMessage])
      }
    } catch (error) {
      console.error('Failed to send message:', error)
    }
  }

  const confirmScore = async () => {
    if (!logId || dimensionData[currentDimension].score === null) return

    setDimensionData(prev => prev.map((d, i) =>
      i === currentDimension ? { ...d, confirmed: true } : d
    ))

    if (currentDimension < dimensions.length - 1) {
      const nextDim = currentDimension + 1
      setCurrentDimension(nextDim)
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `好的，${dimensions[currentDimension]}维度${dimensionData[currentDimension].score}分。进入下一个维度，${dimensions[nextDim]}。请问今天有什么具体行动？`
      }])
    } else {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '今日复盘已完成。感谢你的参与。'
      }])
    }
  }

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-white">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h1 className="text-lg font-medium text-gray-800">幸福设计系统</h1>
        <nav className="flex gap-3">
          <button
            onClick={() => navigate('/analysis')}
            className="text-sm text-gray-600 hover:text-gray-800"
          >
            分析
          </button>
          <button
            onClick={() => navigate('/logs')}
            className="text-sm text-gray-600 hover:text-gray-800"
          >
            日志
          </button>
        </nav>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-gray-500 mb-4">点击开始进行今日复盘</p>
            <button
              onClick={startNewLog}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              开始复盘
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, idx) => (
              <ChatMessage key={idx} message={msg} />
            ))}
            {dimensionData[currentDimension].score !== null && !dimensionData[currentDimension].confirmed && (
              <div className="flex gap-2 mt-2">
                <button
                  onClick={confirmScore}
                  className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  同意分数
                </button>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Voice Input */}
      {logId && (
        <div className="px-4 py-3 border-t border-gray-200">
          <VoiceRecorder
            onRecordingChange={setIsRecording}
            onTranscript={handleVoiceInput}
            disabled={dimensionData[currentDimension].confirmed}
          />
        </div>
      )}
    </div>
  )
}