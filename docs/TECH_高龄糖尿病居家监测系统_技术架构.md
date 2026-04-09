## 1.Architecture design
```mermaid
graph TD
  A["用户浏览器（含微信内置浏览器）"] --> B["React PWA 前端应用"]
  B --> C["IndexedDB（本地数据）"]
  B --> D["WebCrypto（PIN/加密导入导出）"]
  B --> E["PWA Service Worker（离线缓存）"]
  B --> F["PDF 生成（本地）"]

  subgraph "Frontend Layer"
    B
    C
    D
    E
    F
  end
```

## 2.Technology Description
- Frontend: React@18 + vite + TypeScript + PWA（Service Worker）
- UI: tailwindcss@3（或等价的组件库/样式方案）
- Backend: 可选（当前不依赖后端；数据默认存储在 IndexedDB，可通过加密包共享到其他设备）
- Excel解析: SheetJS（xlsx）
- PDF生成: pdf-lib 或 jsPDF（前端生成）
- 语音录入: Web Speech API（SpeechRecognition）；不可用时降级为手动输入

## 3.Route definitions
| Route | Purpose |
|-------|---------|
| /login | PIN 初始化/登录、身份切换 |
| / | 监测首页：概览、录入、语音录入、Excel导入入口 |
| /history | 历史记录与趋势展示 |
| /reports | PDF报告生成、下载/分享 |
| /admin | 管理：用户角色、绑定关系、加密导入/导出共享（仅管理员可访问） |

## 4. 本地数据策略
- 默认存储：IndexedDB（单机/家庭规模用户量）
- 账号安全：PIN 通过 PBKDF2 哈希（不明文保存）
- 共享：导出/导入 AES-GCM 加密数据包（用户自定义密码）
- 限制：本地模式无法提供“服务器强制权限隔离”，权限分级属于 UI/流程约束

## 5.Data model(if applicable)

### 5.1 Data model definition
```mermaid
erDiagram
  ACCOUNTS ||--o{ PATIENT_LINKS : "manages"
  PATIENTS ||--o{ MEASUREMENTS : "records"

  ACCOUNTS {
    string id PK
    string display_name
    string role
    string pin_salt_b64
    string pin_hash_b64
    string patient_id
    string created_at
  }

  PATIENTS {
    string id PK
    string label
    string created_at
  }

  PATIENT_LINKS {
    uuid id PK
    string patient_id
    string caregiver_account_id
    string doctor_account_id
    string status
    timestamptz created_at
  }

  MEASUREMENTS {
    uuid id PK
    string patient_id
    string recorded_by_account_id
    string metric_code
    numeric metric_value
    string unit
    timestamptz measured_at
    string note
    string source
    timestamptz created_at
  }
```

### 5.2 Data Definition Language
本地模式不使用数据库DDL；数据以 JSON 结构保存于 IndexedDB。
