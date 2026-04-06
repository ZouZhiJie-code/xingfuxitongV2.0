import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  Tooltip,
  ResponsiveContainer
} from 'recharts'

interface ScoreData {
  dimension: string
  score: number
  date: string
}

export default function AnalysisPage() {
  const navigate = useNavigate()
  const [scores, setScores] = useState<ScoreData[]>([])
  const [loading, setLoading] = useState(true)

  const dimensions = ['健康', '经济', '自主', '热爱与擅长', '人际', '美德', '意义']

  useEffect(() => {
    fetchScores()
  }, [])

  const fetchScores = async () => {
    try {
      const response = await fetch('/api/scores')
      const data = await response.json()
      setScores(data.scores || [])
    } catch (error) {
      console.error('Failed to fetch scores:', error)
    } finally {
      setLoading(false)
    }
  }

  const processChartData = () => {
    const today = new Date().toISOString().split('T')[0]
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]

    return dimensions.map(dim => {
      const todayScore = scores.find(s => s.dimension === dim && s.date === today)
      const yesterdayScore = scores.find(s => s.dimension === dim && s.date === yesterday)

      return {
        dimension: dim,
        today: todayScore?.score || 0,
        yesterday: yesterdayScore?.score || 0,
        isWarning: (todayScore?.score || 0) < 6,
        isConfirmed: !!todayScore
      }
    })
  }

  const chartData = processChartData()

  const getScoreColor = (score: number) => {
    if (score === 0) return '#e5e7eb'
    if (score < 6) return '#ef4444'
    return '#22c55e'
  }

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-white">
      {/* Header */}
      <header className="flex items-center px-4 py-3 border-b border-gray-200">
        <button onClick={() => navigate('/')} className="text-gray-600 hover:text-gray-800">
          ← 返回
        </button>
        <h1 className="flex-1 text-lg font-medium text-center text-gray-800">数据分析</h1>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-500">加载中...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Radar Chart */}
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={chartData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 12 }} />
                  <PolarRadiusAxis angle={90} domain={[0, 10]} tick={{ fontSize: 10 }} />
                  <Radar
                    name="今日"
                    dataKey="today"
                    stroke="#22c55e"
                    fill="#22c55e"
                    fillOpacity={0.3}
                  />
                  <Radar
                    name="昨日"
                    dataKey="yesterday"
                    stroke="#94a3b8"
                    fill="#94a3b8"
                    fillOpacity={0.2}
                  />
                  <Legend />
                  <Tooltip
                    formatter={(value: number) => [`${value}分`, '']}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* Warning Cards */}
            <div>
              <h2 className="text-sm font-medium text-gray-600 mb-2">预警维度</h2>
              <div className="grid grid-cols-2 gap-2">
                {chartData
                  .filter(d => d.isWarning && d.isConfirmed)
                  .map(d => (
                    <div
                      key={d.dimension}
                      className="p-3 bg-red-50 border border-red-200 rounded-lg"
                    >
                      <p className="text-red-700 font-medium">{d.dimension}</p>
                      <p className="text-red-600 text-sm">今日: {d.today}分</p>
                    </div>
                  ))}
                {chartData.filter(d => d.isWarning && d.isConfirmed).length === 0 && (
                  <p className="text-gray-500 text-sm">暂无预警</p>
                )}
              </div>
            </div>

            {/* Dimension Details */}
            <div>
              <h2 className="text-sm font-medium text-gray-600 mb-2">维度详情</h2>
              <div className="space-y-2">
                {chartData.map(d => (
                  <button
                    key={d.dimension}
                    className="w-full p-3 text-left bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-gray-800">{d.dimension}</span>
                      <div className="flex items-center gap-2">
                        {d.isConfirmed ? (
                          <span
                            className="px-2 py-0.5 text-sm rounded"
                            style={{
                              backgroundColor: getScoreColor(d.today),
                              color: d.today > 0 ? 'white' : '#6b7280'
                            }}
                          >
                            {d.today}分
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">未记录</span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}