package com.example.service;

import com.example.model.Order;
import com.example.model.PaymentResult;
import com.stripe.Stripe;
import com.stripe.exception.ApiConnectionException;
import com.stripe.exception.StripeException;
import com.stripe.model.PaymentIntent;
import com.stripe.param.PaymentIntentCreateParams;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

/**
 * Service for handling payment processing via Stripe.
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    @Value("${stripe.secret.key}")
    private String stripeSecretKey;

    /**
     * Processes a payment for the given order.
     * @param order the order to process
     * @return PaymentResult indicating success or failure
     */
    public PaymentResult processPayment(Order order) {
        Stripe.apiKey = stripeSecretKey;

        PaymentIntentCreateParams params = PaymentIntentCreateParams.builder()
                .setAmount(order.getTotalAmount().multiply(BigDecimal.valueOf(100)).longValue())
                .setCurrency("usd")
                .setDescription("Order #" + order.getId())
                .build();

        try {
            PaymentIntent intent = PaymentIntent.create(params);
            log.info("Payment successful for order {}: {}", order.getId(), intent.getId());
            return PaymentResult.success(intent.getId());
        } catch (ApiConnectionException e) {
            // Bug BUG-005: Exception not handled - fails silently
            log.error("Stripe connection failed for order {}", order.getId(), e);
            return PaymentResult.failure("Network error");
        } catch (StripeException e) {
            log.error("Payment failed for order {}", order.getId(), e);
            return PaymentResult.failure(e.getMessage());
        }
    }

    /**
     * Validates payment amount.
     */
    public boolean validateAmount(BigDecimal amount) {
        return amount != null && amount.compareTo(BigDecimal.ZERO) > 0;
    }

    /**
     * Schedules a payment retry for failed transactions.
     */
    public void scheduleRetry(String orderId) {
        log.info("Scheduling retry for order: {}", orderId);
        // Retry logic implementation
    }
}
