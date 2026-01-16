import { IsString, IsOptional, IsObject, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class ShippingAddressDto {
    @IsString()
    @IsOptional()
    first_name?: string;

    @IsString()
    @IsOptional()
    last_name?: string;

    @IsString()
    @IsOptional()
    address1?: string;

    @IsString()
    @IsOptional()
    address2?: string;

    @IsString()
    @IsOptional()
    city?: string;

    @IsString()
    @IsOptional()
    province?: string;

    @IsString()
    @IsOptional()
    country?: string;

    @IsString()
    @IsOptional()
    zip?: string;

    @IsString()
    @IsOptional()
    phone?: string;
}

export class ShopifyWebhookPayloadDto {
    @IsNumber()
    id: number;

    @IsString()
    @IsOptional()
    order_number?: string;

    @IsString()
    @IsOptional()
    email?: string;

    @IsString()
    @IsOptional()
    updated_at?: string;

    @IsString()
    @IsOptional()
    created_at?: string;

    @IsString()
    @IsOptional()
    fulfillment_status?: string;

    @IsString()
    @IsOptional()
    financial_status?: string;

    @IsString()
    @IsOptional()
    total_price?: string;

    @IsString()
    @IsOptional()
    total_shipping_price_set?: {
        shop_money?: {
            amount?: string;
        };
    };

    @IsObject()
    @IsOptional()
    @Type(() => ShippingAddressDto)
    shipping_address?: ShippingAddressDto;

    @IsObject()
    @IsOptional()
    customer?: {
        first_name?: string;
        last_name?: string;
        email?: string;
    };
}

export class CourierStatusUpdateDto {
    @IsString()
    orderId: string;

    @IsString()
    status: string;

    @IsString()
    @IsOptional()
    trackingNumber?: string;

    @IsString()
    @IsOptional()
    trackingUrl?: string;

    @IsString()
    @IsOptional()
    carrier?: string;

    @IsString()
    @IsOptional()
    estimatedDelivery?: string;

    @IsString()
    @IsOptional()
    timestamp?: string;
}
