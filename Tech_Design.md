# 幸福设计系统 - 技术设计文档

> 版本：1.0
> 更新日期：2026/04/06

---

## 1. 技术栈选择

### 1.1 技术选型

| 层级 | 技术选型 | 说明 |
|------|----------|------|
| 前端 | React + Tailwind CSS | 响应式设计适配移动端，组件化开发便于构建复杂的对话交互界面 |
| 后端 | Python (FastAPI) | 原生支持异步处理，极大提升 AI 接口响应速度，生态拥有丰富的 AI 与数据分析库 |
| 数据库 | PostgreSQL | 用于存储用户信息、每日分数和结构化日志 |
| 大模型 | GPT-4o / Claude 3.5 Sonnet | 提供高水平逻辑推理能力，用于执行复杂的追问指令与事实提取 |
| 语音处理 | OpenAI Whisper | 语音转文字准确率极高，支持口语化输入识别 |

### 1.2 设计优先级

- 开发效率
- AI 集成便捷性
- 移动端适配

---

## 2. 项目结构

```
/happiness-system
├── /frontend              # 前端代码
│   ├── /src
│   │   ├── /components    # 对话框、雷达图、底线预警卡片
│   │   ├── /hooks         # 语音录入与 API 请求逻辑
│   │   └── /pages         # 对话页、分析页、日志详情页
│   └── package.json
├── /backend               # 后端代码
│   ├── /app
│   │   ├── /api           # 路由逻辑
│   │   ├── /core          # AI 提示词管理
│   │   ├── /models        # 数据库模型定义
│   │   └── /services      # 事实提取与评分逻辑
│   └── main.py
├── /docker                # 环境部署配置文件
└── README.md
```

### 2.1 前端结构

| 目录 | 职责 |
|------|------|
| /components | 对话框、雷达图、底线预警卡片等 UI 组件 |
| /hooks | 语音录入与 API 请求逻辑 |
| /pages | 页面路由：对话页、分析页、日志详情页 |

### 2.2 后端结构

| 目录 | 职责 |
|------|------|
| /api | 路由逻辑，定义 RESTful 接口 |
| /core | AI 提示词管理，维护对话模板 |
| /models | 数据库模型定义 (SQLAlchemy 等) |
| /services | 业务逻辑：事实提取与评分逻辑 |

---

## 3. 数据模型设计

### 3.1 用户表 (users)

存储基础信息及设定的生存底线阈值。

| 字段 | 类型 | 说明 |
|------|------|------|
| user_id | UUID | 主键 |
| username | VARCHAR | 用户名 |
| email | VARCHAR | 邮箱 |
| created_at | TIMESTAMP | 创建时间 |
|底线阈值 | JSON | 各要素的底线值 (1-10) |

### 3.2 每日日志表 (daily_logs)

| 字段 | 类型 | 说明 |
|------|------|------|
| log_id | UUID | 主键 |
| user_id | UUID | 外键，关联用户 |
| date | DATE | 记录日期 |
| raw_transcript | TEXT | 原始对话全文本 |
| summary_text | TEXT | AI 生成的结构化日志摘要 |
| current_dimension | INTEGER | 当前对话维度索引 (0-6)，用于断点续录 |
| created_at | TIMESTAMP | 创建时间 |
| updated_at | TIMESTAMP | 更新时间 |

### 3.3 要素评分表 (daily_scores)

存储八个维度的量化数据，与每日日志表外键关联。

| 字段 | 类型 | 说明 |
|------|------|------|
| score_id | UUID | 主键 |
| log_id | UUID | 外键，关联每日日志 |
| user_id | UUID | 外键，关联用户 |
| date | DATE | 记录日期 |
| health | INTEGER | 健康分数 (1-10) |
| economy | INTEGER | 经济分数 (1-10) |
| autonomy | INTEGER | 自主分数 (1-10) |
| passion_skill | INTEGER | 热爱与擅长分数 (1-10) |
| relationship | INTEGER | 人际分数 (1-10) |
| virtue | INTEGER | 美德分数 (1-10) |
| meaning | INTEGER | 意义分数 (1-10) |

> **注意**：当前数据模型包含 7 个要素，与 PRD 中的"八要素"定义存在差异，需确认第 8 个要素的名称。

---

## 4. 关键技术点与挑战

### 4.1 语音交互的实时性与断点处理

| 维度 | 说明 |
|------|------|
| 难点 | 语音输入可能因网络波动中断 |
| 方案 | 前端实现局部状态持久化，对话中途断开后，重新打开时根据后端已存的维度索引 (current_dimension) 自动恢复进度 |

**实现要点**：
- 后端存储 `current_dimension` 索引
- 前端在 `localStorage` 中缓存当前进度
- 重新连接时，后端返回上次中断的维度，AI 从该维度继续提问

### 4.2 AI 提取事实的准确性

| 维度 | 说明 |
|------|------|
| 难点 | 用户可能提供无效回答或虚假信息 |
| 方案 | 在提示词中加入事实校验逻辑，AI 会根据各维度定义检查内容，不符合积极定义则自动触发追问 |

**实现要点**：
- 定义各维度的"积极行为"标准
- 提示词中加入事实提取器指令
- AI 判定内容不满足事实标准时，自动追问具体动作/时间/产出

### 4.3 数据的私密性与安全

| 维度 | 说明 |
|------|------|
| 难点 | 日记包含极度私密的生活细节 |
| 方案 | 数据库采用 AES-256 加密存储；调用外部 AI 接口前，对姓名、地点、联系方式等敏感信息进行模糊化处理 |

**实现要点**：
- PostgreSQL 使用 pgcrypto 扩展进行字段加密
- AI 调用前，使用 NER 或正则规则识别敏感信息并替换为占位符
- 敏感信息列表：姓名、手机号、邮箱、地址、公司名称等

### 4.4 跨时间维度的数据关联分析

| 维度 | 说明 |
|------|------|
| 难点 | 科学计算不同维度数据间的相关性 |
| 方案 | 后端利用 Pandas 进行滑动窗口分析，计算维度间相关系数，显著负相关标记为"系统毒药"并在前端预警 |

**实现要点**：
- 使用 Pandas 的 `corr()` 计算相关系数矩阵
- 定义阈值：|r| > 0.7 为显著相关
- 负相关且绝对值 > 0.7 → 标记为"系统毒药"
- 前端展示预警提示和相关性图表

---

## 5. API 接口设计 (待补充)

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/logs | POST | 创建新日志 |
| /api/logs/{log_id} | GET | 获取日志详情 |
| /api/logs/{log_id}/next | POST | 进入下一维度 |
| /api/scores | GET | 获取评分数据 |
| /api/analysis | GET | 获取分析结果 |

---

## 6. 部署设计

### 6.1 Docker 配置

```dockerfile
# docker-compose.yml
services:
  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
  
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/happiness
  
  db:
    image: postgres:15
    volumes:
      - pgdata:/var/lib/postgresql/data
```

---

> **修订记录**：
> - 2026/04/06: 初始版本