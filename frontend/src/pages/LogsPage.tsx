import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

interface LogEntry {
  log_id: string
  date: string
  summary: string
  dimensions: { dimension: string; score: number | null }[]
}

export default function LogsPage() {
  const navigate = useNavigate()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchHistoryLogs()
  }, [])

  const fetchHistoryLogs = async () => {
    try {
      const response = await fetch('/api/logs/history')
      const data = await response.json()
      setLogs(data.logs || [])
    } catch (error) {
      console.error('Failed to fetch logs:', error)
    } finally {
      setLoading(false)
    }
  }

  const getScoreColor = (score: number | null) => {
    if (score === null) return 'bg-gray-100'
    if (score < 6) return 'bg-red-100 text-red-700'
    return 'bg-green-100 text-green-700'
  }

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-white">
      {/* Header */}
      <header className="flex items-center px-4 py-3 border-b border-gray-200">
        <button onClick={() => navigate('/')} className="text-gray-600 hover:text-gray-800">
          ← 返回
        </button>
        <h1 className="flex-1 text-lg font-medium text-center text-gray-800">历史日志</h1>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-500">加载中...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-gray-500 mb-4">暂无历史日志</p>
            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              开始今日复盘
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map(log => (
              <div key={log.log_id} className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-gray-800 font-medium">{log.date}</span>
                </div>
                <p className="text-gray-600 text-sm mb-3">{log.summary}</p>
                <div className="flex flex-wrap gap-1">
                  {log.dimensions.map((dim, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-1 text-xs rounded ${getScoreColor(dim.score)}`}
                    >
                      {dim.dimension}: {dim.score ?? '-'}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}