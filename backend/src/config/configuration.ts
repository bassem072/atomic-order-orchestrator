export default () => ({
    port: parseInt(process.env.PORT || '3001', 10),
    database: {
        host: process.env.DATABASE_HOST || 'localhost',
        port: parseInt(process.env.DATABASE_PORT || '5432', 10),
        username: process.env.DATABASE_USER || 'postgres',
        password: process.env.DATABASE_PASSWORD || 'postgres',
        name: process.env.DATABASE_NAME || 'orchestrator',
    },
    redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
    },
    shopify: {
        apiRateLimit: parseInt(process.env.SHOPIFY_API_RATE_LIMIT || '2', 10),
        webhookSecret: process.env.SHOPIFY_WEBHOOK_SECRET || 'dev-secret',
    },
});
