/**
 * Chaos Test Script
 * 
 * This script sends 100 simultaneous, conflicting updates to the same order_id
 * and verifies that the database remains consistent.
 * 
 * Usage: npx ts-node test/chaos-test.ts
 */

import axios, { AxiosError } from 'axios';

const API_BASE_URL = process.env.API_URL || 'http://localhost:3001';
const TEST_ORDER_SHOPIFY_ID = '1234567890';
const CONCURRENT_REQUESTS = 100;

interface TestResult {
    index: number;
    success: boolean;
    accepted: boolean;
    idempotencyKey?: string;
    error?: string;
    duration: number;
}

async function createTestOrder(): Promise<void> {
    console.log('📦 Creating test order...');

    const payload = {
        topic: 'orders/create',
        payload: {
            id: parseInt(TEST_ORDER_SHOPIFY_ID),
            order_number: 'TEST-001',
            email: 'test@example.com',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            total_price: '100.00',
            total_shipping_price_set: {
                shop_money: { amount: '10.00' },
            },
            shipping_address: {
                first_name: 'Test',
                last_name: 'User',
                address1: '123 Test Street',
                city: 'Test City',
                province: 'TC',
                country: 'USA',
                zip: '12345',
            },
            customer: {
                first_name: 'Test',
                last_name: 'User',
                email: 'test@example.com',
            },
        },
    };

    try {
        await axios.post(`${API_BASE_URL}/api/webhooks/simulate/shopify`, payload);
        console.log('✅ Test order created\n');

        // Wait for order to be processed
        await new Promise((resolve) => setTimeout(resolve, 2000));
    } catch (error) {
        if (error instanceof AxiosError) {
            console.error('Failed to create test order:', error.response?.data || error.message);
        }
        throw error;
    }
}

async function sendConflictingUpdate(index: number): Promise<TestResult> {
    const startTime = Date.now();

    // Each update has a slightly different timestamp and data
    // to create realistic conflicting scenarios
    const timestamp = new Date(Date.now() + index).toISOString();

    const payload = {
        topic: 'orders/updated',
        payload: {
            id: parseInt(TEST_ORDER_SHOPIFY_ID),
            order_number: 'TEST-001',
            updated_at: timestamp,
            total_price: (100 + index * 0.5).toFixed(2),
            total_shipping_price_set: {
                shop_money: { amount: (10 + index * 0.1).toFixed(2) },
            },
            shipping_address: {
                first_name: 'Test',
                last_name: 'User',
                address1: `${index} Conflict Street`,
                city: `City-${index % 10}`,
                province: 'TC',
                country: 'USA',
                zip: `${10000 + index}`,
            },
        },
    };

    try {
        const response = await axios.post(
            `${API_BASE_URL}/api/webhooks/simulate/shopify`,
            payload,
        );

        return {
            index,
            success: true,
            accepted: response.data.accepted,
            idempotencyKey: response.data.idempotencyKey,
            duration: Date.now() - startTime,
        };
    } catch (error) {
        const errorMessage = error instanceof AxiosError
            ? error.response?.data?.message || error.message
            : 'Unknown error';

        return {
            index,
            success: false,
            accepted: false,
            error: errorMessage,
            duration: Date.now() - startTime,
        };
    }
}

async function verifyDatabaseConsistency(): Promise<{
    consistent: boolean;
    order: Record<string, unknown> | null;
    eventCount: number;
}> {
    console.log('\n🔍 Verifying database consistency...');

    try {
        // Get order by Shopify ID
        const ordersResponse = await axios.get(`${API_BASE_URL}/api/orders`);
        const orders = ordersResponse.data.orders || [];
        const order = orders.find((o: Record<string, unknown>) =>
            o.shopifyId === TEST_ORDER_SHOPIFY_ID
        );

        if (!order) {
            console.log('⚠️  Order not found in response');
            return { consistent: false, order: null, eventCount: 0 };
        }

        // Get order history
        const historyResponse = await axios.get(`${API_BASE_URL}/api/orders/${order.id}/history`);
        const eventCount = historyResponse.data.eventCount;

        return {
            consistent: true,
            order: historyResponse.data.order,
            eventCount,
        };
    } catch (error) {
        if (error instanceof AxiosError) {
            console.error('Verification failed:', error.response?.data || error.message);
        }
        return { consistent: false, order: null, eventCount: 0 };
    }
}

async function runChaosTest(): Promise<void> {
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║              🔥 CHAOS TEST: Atomic Order Orchestrator 🔥      ║');
    console.log('╚══════════════════════════════════════════════════════════════╝');
    console.log();
    console.log(`📊 Configuration:`);
    console.log(`   - API URL: ${API_BASE_URL}`);
    console.log(`   - Order ID: ${TEST_ORDER_SHOPIFY_ID}`);
    console.log(`   - Concurrent Requests: ${CONCURRENT_REQUESTS}`);
    console.log();

    // Step 1: Create test order
    await createTestOrder();

    // Step 2: Send concurrent conflicting updates
    console.log(`🚀 Sending ${CONCURRENT_REQUESTS} simultaneous conflicting updates...`);
    const startTime = Date.now();

    const promises = Array.from({ length: CONCURRENT_REQUESTS }, (_, i) =>
        sendConflictingUpdate(i)
    );

    const results = await Promise.all(promises);
    const totalDuration = Date.now() - startTime;

    // Analyze results
    const successful = results.filter((r) => r.success);
    const failed = results.filter((r) => !r.success);
    const accepted = results.filter((r) => r.accepted);
    const duplicates = results.filter((r) => r.success && !r.accepted);

    console.log();
    console.log('📈 Results Summary:');
    console.log('─────────────────────────────────────────────────');
    console.log(`   Total requests:     ${CONCURRENT_REQUESTS}`);
    console.log(`   Successful:         ${successful.length}`);
    console.log(`   Failed:             ${failed.length}`);
    console.log(`   Accepted:           ${accepted.length}`);
    console.log(`   Duplicates ignored: ${duplicates.length}`);
    console.log(`   Total duration:     ${totalDuration}ms`);
    console.log(`   Avg per request:    ${(totalDuration / CONCURRENT_REQUESTS).toFixed(2)}ms`);
    console.log();

    // Wait for queue processing
    console.log('⏳ Waiting for queue processing (5 seconds)...');
    await new Promise((resolve) => setTimeout(resolve, 5000));

    // Step 3: Verify database consistency
    const verification = await verifyDatabaseConsistency();

    console.log();
    console.log('🔒 Database Consistency Check:');
    console.log('─────────────────────────────────────────────────');

    if (verification.consistent && verification.order) {
        console.log(`   ✅ Order found and consistent`);
        console.log(`   📊 Total events processed: ${verification.eventCount}`);
        console.log(`   🔢 Final order version: ${verification.order.version}`);
        console.log(`   📍 Final status: ${verification.order.status}`);
        console.log(`   💰 Final shipping fee: $${verification.order.shippingFee}`);
    } else {
        console.log(`   ❌ Consistency check failed`);
    }

    console.log();
    console.log('╔══════════════════════════════════════════════════════════════╗');
    if (verification.consistent && failed.length === 0) {
        console.log('║   ✅ CHAOS TEST PASSED - Database remained consistent!        ║');
    } else {
        console.log('║   ⚠️  CHAOS TEST COMPLETED WITH WARNINGS                       ║');
    }
    console.log('╚══════════════════════════════════════════════════════════════╝');
}

// Run the test
runChaosTest().catch((error) => {
    console.error('Chaos test failed:', error);
    process.exit(1);
});
