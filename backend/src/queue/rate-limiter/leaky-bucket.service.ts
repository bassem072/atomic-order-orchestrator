import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Leaky Bucket Rate Limiter
 * 
 * This service implements a leaky bucket algorithm to ensure
 * outbound API requests don't exceed Shopify's rate limits.
 * 
 * The bucket "leaks" at a constant rate (e.g., 2 requests/second),
 * ensuring consistent, predictable request timing.
 */
@Injectable()
export class LeakyBucketService {
    private readonly logger = new Logger(LeakyBucketService.name);
    private readonly leakRate: number; // requests per second
    private readonly bucketSize: number; // max queued requests
    private lastLeakTime: number = Date.now();
    private tokens: number;

    constructor(private readonly configService: ConfigService) {
        this.leakRate = this.configService.get('shopify.apiRateLimit') || 2;
        this.bucketSize = 40; // Shopify's typical bucket size
        this.tokens = this.bucketSize;
    }

    /**
     * Execute a function with rate limiting
     * Will wait if necessary to respect the rate limit
     */
    async executeWithRateLimit<T>(fn: () => Promise<T>): Promise<T> {
        await this.waitForToken();
        return fn();
    }

    /**
     * Wait for a token to become available
     */
    private async waitForToken(): Promise<void> {
        // Refill tokens based on time passed
        this.refillTokens();

        if (this.tokens >= 1) {
            this.tokens -= 1;
            this.logger.debug(`Token consumed. Remaining: ${this.tokens.toFixed(2)}`);
            return;
        }

        // Calculate wait time for next token
        const waitTime = (1 / this.leakRate) * 1000; // ms per token
        this.logger.debug(`Rate limited. Waiting ${waitTime}ms for next token`);

        await new Promise((resolve) => setTimeout(resolve, waitTime));

        // Refill and consume
        this.refillTokens();
        this.tokens = Math.max(0, this.tokens - 1);
    }

    /**
     * Refill tokens based on elapsed time
     */
    private refillTokens(): void {
        const now = Date.now();
        const elapsedSeconds = (now - this.lastLeakTime) / 1000;
        const tokensToAdd = elapsedSeconds * this.leakRate;

        this.tokens = Math.min(this.bucketSize, this.tokens + tokensToAdd);
        this.lastLeakTime = now;
    }

    /**
     * Get current bucket status
     */
    getBucketStatus(): { tokens: number; bucketSize: number; leakRate: number } {
        this.refillTokens();
        return {
            tokens: this.tokens,
            bucketSize: this.bucketSize,
            leakRate: this.leakRate,
        };
    }

    /**
     * Check if a request can be made immediately
     */
    canMakeRequest(): boolean {
        this.refillTokens();
        return this.tokens >= 1;
    }
}
