# The Atomic Order Orchestrator

A bidirectional synchronization engine for high-volume logistics, built with NestJS (backend) and Next.js (frontend). This system handles real-time order synchronization between a mock Shopify store and Fincart's logistics backend with robust conflict resolution and rate limiting.

## 🚀 Features

### Backend (NestJS + PostgreSQL)
- **Idempotent Webhook Handler**: Handles duplicate deliveries and out-of-order events using SHA256-based idempotency keys
- **Rate-Limit Management**: Leaky bucket algorithm to never exceed Shopify's API rate limits
- **Atomic Transactions**: Financial data (shipping fees) updated atomically with order status
- **Internal Message Bus**: BullMQ-based queue for separating ingestion from processing
- **Real-time Updates**: WebSocket gateway for live order updates

### Frontend (Next.js + React)
- **Real-Time Dashboard**: Live logistics feed with WebSocket updates
- **State Conflict Resolution**: Merge conflict UI when background syncs conflict with user edits
- **Virtualized Lists**: Efficient rendering of thousands of orders using TanStack Virtual
- **Optimistic Locking**: Version-based conflict detection

## 📊 System Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Shopify/Courier│────▶│  Webhook Handler │────▶│  Ingestion Queue│
│    Webhooks     │     │   (Idempotent)   │     │    (BullMQ)     │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                                                          ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│    Shopify API  │◀────│  Outbound Queue  │◀────│ Processing Queue│
│  (Rate Limited) │     │ (Leaky Bucket)   │     │    (Workers)    │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                              ┌────────────────────────────┘
                              ▼
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   PostgreSQL    │◀────│   Sync Service   │────▶│ WebSocket Events│
│   (Atomic Tx)   │     │(Pessimistic Lock)│     │   (Socket.io)   │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                                                          ▼
                                                 ┌─────────────────┐
                                                 │  Next.js Client │
                                                 │  (Real-time UI) │
                                                 └─────────────────┘
```

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| Backend Framework | NestJS 10 |
| Database | PostgreSQL 15 |
| Message Queue | BullMQ + Redis |
| ORM | TypeORM |
| WebSocket | Socket.io |
| Frontend | Next.js 15 + React 19 |
| State Management | Zustand |
| Virtual Scrolling | TanStack Virtual |
| Containerization | Docker + Docker Compose |

## 📦 Quick Start

### Prerequisites
- Node.js 20+
- Docker & Docker Compose
- npm or yarn

### Option 1: Docker Compose (Recommended)

```bash
# Clone and start all services
docker-compose up --build

# Frontend will be at http://localhost:3000
# Backend API at http://localhost:3001
```

### Option 2: Local Development

```bash
# Terminal 1: Start PostgreSQL and Redis
docker-compose up postgres redis

# Terminal 2: Start Backend
cd backend
cp .env.example .env
npm install
npm run start:dev

# Terminal 3: Start Frontend
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

## 🔥 Chaos Test

The chaos test sends 100 simultaneous conflicting updates to verify database consistency:

```bash
# Make sure the backend is running first
cd backend
npx ts-node test/chaos-test.ts
```

Expected output:
```
╔══════════════════════════════════════════════════════════════╗
║   ✅ CHAOS TEST PASSED - Database remained consistent!       ║
╚══════════════════════════════════════════════════════════════╝
```

## 📡 API Endpoints

### Webhooks
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/webhooks/shopify` | Receive Shopify webhooks |
| POST | `/api/webhooks/courier` | Receive courier status updates |
| POST | `/api/webhooks/simulate/shopify` | Simulate webhooks (testing) |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/orders` | List all orders (paginated) |
| GET | `/api/orders/statistics` | Order statistics |
| GET | `/api/orders/recent` | Recent orders for feed |
| GET | `/api/orders/queue/status` | Queue status |
| GET | `/api/orders/:id` | Get single order |
| GET | `/api/orders/:id/history` | Order history & events |
| PUT | `/api/orders/:id` | Update order (with version) |

### WebSocket Events
| Event | Direction | Description |
|-------|-----------|-------------|
| `order:updated` | Server → Client | Order was updated |
| `order:created` | Server → Client | New order created |
| `order:conflict` | Server → Client | Version conflict detected |
| `queue:status` | Server → Client | Queue status update |
| `subscribe:order` | Client → Server | Subscribe to order updates |

## 🔒 Key Design Decisions

### Idempotency Strategy
Each webhook generates a unique key using `SHA256(topic + order_id + shopify_timestamp)`. Duplicate webhooks are detected and safely ignored.

### Out-of-Order Event Handling
Every order stores a `lastEventTimestamp`. If an event arrives with an older timestamp than the stored value, it's logged but not applied—preventing data regression.

### Optimistic Locking
Orders have a `version` column that auto-increments on each update. The frontend sends its known version; if it doesn't match, a conflict modal appears.

### Rate Limiting
A leaky bucket algorithm ensures outbound Shopify API calls never exceed 2 requests/second. Requests are queued and "leaked" at a constant rate.

## 📁 Project Structure

```
atomic-order-orchestrator/
├── backend/
│   ├── src/
│   │   ├── config/           # Configuration
│   │   ├── database/         # Entities, enums, migrations
│   │   ├── gateway/          # WebSocket gateway
│   │   ├── orders/           # Orders CRUD
│   │   ├── queue/            # BullMQ producers, consumers, rate limiter
│   │   ├── sync/             # Sync service (atomic transactions)
│   │   └── webhooks/         # Webhook handlers
│   ├── test/
│   │   └── chaos-test.ts     # Chaos test script
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/              # Next.js pages
│   │   ├── components/       # React components
│   │   ├── hooks/            # Custom hooks
│   │   ├── lib/              # API, socket clients
│   │   ├── store/            # Zustand stores
│   │   └── types/            # TypeScript types
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## 🧪 Testing the Integration

### 1. Simulate Order Creation
```bash
curl -X POST http://localhost:3001/api/webhooks/simulate/shopify \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "orders/create",
    "payload": {
      "id": 12345,
      "order_number": "1001",
      "email": "customer@example.com",
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-15T10:00:00Z",
      "total_price": "99.99",
      "shipping_address": {
        "first_name": "John",
        "last_name": "Doe",
        "address1": "123 Main St",
        "city": "New York",
        "country": "USA",
        "zip": "10001"
      }
    }
  }'
```

### 2. View in Dashboard
Open http://localhost:3000 to see the order appear in real-time.

### 3. Test Conflict Resolution
1. Open the dashboard and click on an order
2. Click "Edit Order"
3. While editing, use curl to send an update webhook for the same order
4. The conflict modal will appear

## 📝 Environment Variables

### Backend (.env)
```env
NODE_ENV=development
PORT=3001
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres
DATABASE_NAME=orchestrator
REDIS_HOST=localhost
REDIS_PORT=6379
SHOPIFY_WEBHOOK_SECRET=your-secret
SHOPIFY_API_RATE_LIMIT=2
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=http://localhost:3001
```

## 🏆 Bonus Features Implemented

- ✅ **Docker**: Full Docker Compose setup
- ✅ **Testing**: Chaos test demonstrating consistency
- ✅ **Documentation**: Comprehensive README
- ✅ **TypeScript**: Fully typed frontend and backend
- ✅ **Real-time**: WebSocket integration
- ✅ **Performance**: Virtualized list for large datasets
- ✅ **Conflict Resolution**: Visual merge conflict UI

## 📄 License

MIT

---

Built with ❤️ for the Fincart Technical Assessment
