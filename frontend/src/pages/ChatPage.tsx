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
  const [waitingAI, setWaitingAI] = useState(false)
  const [progress, setProgress] = useState(0)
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
      setDimensionData(dimensions.map((d, i) => ({
        dimension: d,
        score: null,
        fact: '',
        confirmed: false
      })))
      setCurrentDimension(0)
      setMessages([{
        role: 'assistant',
        content: data.question
      }])
      setProgress(0)
    } catch (error) {
      console.error('Failed to start log:', error)
    }
  }

  const handleVoiceInput = async (text: string) => {
    if (!logId || waitingAI) return

    const userMessage: Message = { role: 'user', content: text }
    setMessages(prev => [...prev, userMessage])
    setWaitingAI(true)

    try {
      const response = await fetch(`/api/logs/${logId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, dimension: currentDimension })
      })
      const data = await response.json()

      // 添加进度显示
      let responseText = data.response
      if (data.progress !== null && data.progress !== undefined) {
        setProgress(data.progress)
      }

      const aiMessage: Message = { role: 'assistant', content: responseText }
      setMessages(prev => [...prev, aiMessage])

      if (data.score !== null && data.fact) {
        setDimensionData(prev => prev.map((d, i) =>
          i === currentDimension
            ? { ...d, score: data.score, fact: data.fact, confirmed: false }
            : d
        ))
      }
    } catch (error) {
      console.error('Failed to send message:', error)
    } finally {
      setWaitingAI(false)
    }
  }

  const confirmScore = async () => {
    if (!logId || dimensionData[currentDimension].score === null) return

    const currentData = dimensionData[currentDimension]

    try {
      const response = await fetch(`/api/logs/${logId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: currentData.score,
          fact: currentData.fact
        })
      })
      const data = await response.json()

      setDimensionData(prev => prev.map((d, i) =>
        i === currentDimension ? { ...d, confirmed: true } : d
      ))

      if (data.is_complete) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: '今日复盘已��成。感谢你的参与。'
        }])
      } else if (data.next_question) {
        setCurrentDimension(data.next_dimension)
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.next_question
        }])
        setProgress(0)
      }
    } catch (error) {
      console.error('Failed to confirm score:', error)
    }
  }

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-white">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <h1 className="text-lg font-medium text-gray-800">幸福设计系统</h1>
        <nav className="flex gap-3">
          <button onClick={() => navigate('/analysis')} className="text-sm text-gray-600">分析</button>
          <button onClick={() => navigate('/logs')} className="text-sm text-gray-600">日志</button>
        </nav>
      </header>

      {/* Progress Bar */}
      {logId && progress > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">当前维度：{dimensions[currentDimension]}</span>
            <span className="text-gray-500">探索进度：{progress}%</span>
          </div>
          <div className="mt-1 h-1 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-gray-500 mb-4">点击开始进行今日复盘</p>
            <button onClick={startNewLog} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
              开始复盘
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg, idx) => (
              <ChatMessage key={idx} message={msg} />
            ))}
            {!dimensionData[currentDimension]?.confirmed && dimensionData[currentDimension]?.score !== null && (
              <div className="flex gap-2 mt-2">
                <button onClick={confirmScore} className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                  同意分数
                </button>
              </div>
            )}
            {waitingAI && (
              <div className="flex justify-start">
                <div className="bg-gray-100 px-4 py-2 rounded-lg">
                  <span className="text-gray-500 text-sm">思考中...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Voice Input */}
      {logId && !waitingAI && (
        <div className="px-4 py-3 border-t border-gray-200">
          <VoiceRecorder onRecordingChange={setIsRecording} onTranscript={handleVoiceInput} disabled={dimensionData[currentDimension]?.confirmed} />
        </div>
      )}
    </div>
  )
}