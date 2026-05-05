# CAN Analytics — Honda Fit GK F-CAN Trace Analyzer

Honda Fit GK の OBD2 から取得した F-CAN トレースファイル (Vector ASC形式) を可視化・解析する Web アプリケーション。

## 機能

- CAN ID 一覧表示（フレーム数、送信レート、DLC、データ変動率）
- ID 選択で各バイトの時系列グラフを表示
- ソート・フィルタ対応のダッシュボード

## アプリケーションフロー

```mermaid
graph LR
    A[trace.asc] -->|マウント| B[API - NestJS]
    B -->|ASC パース| C[CAN フレームデータ]
    C -->|REST API| D[Web - Vue.js]
    D -->|ID一覧| E[ダッシュボード]
    D -->|バイト時系列| F[Chart.js グラフ]
```

## ローカル環境構築手順

### 前提

- Docker / Docker Compose

### 起動

```bash
# trace.asc をプロジェクトルートに配置
docker compose up -d
```

- Web UI: http://localhost:5173
- API: http://localhost:3000
- Swagger: http://localhost:3000/api-docs

### 停止

```bash
docker compose down
```

## 本番デプロイ手順

(未実装 — ローカル動作確認後に CDK で構築予定)
