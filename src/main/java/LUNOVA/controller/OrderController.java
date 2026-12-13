
package LUNOVA.controller;

import LUNOVA.entity.CustomerOrder;
import LUNOVA.repository.OrderRepository;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderRepository repository;

    public OrderController(OrderRepository repository) {
        this.repository = repository;
    }

    // Place a customer order
    @PostMapping
    public CustomerOrder placeOrder(
            @Valid @RequestBody CustomerOrder order) {

        order.setId(null);
        order.setStatus("PLACED");

        return repository.save(order);
    }

    // View all orders
    @GetMapping
    public List<CustomerOrder> getAllOrders() {
        return repository.findAll();
    }

    // View one order
    @GetMapping("/{id}")
    public ResponseEntity<CustomerOrder> getOrder(
            @PathVariable Long id) {

        return repository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Update order status
    @PutMapping("/{id}/status")
    public ResponseEntity<CustomerOrder> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> request) {

        String status = request.get("status");

        Set<String> allowedStatuses = Set.of(
                "PLACED",
                "CONFIRMED",
                "SHIPPED",
                "DELIVERED",
                "CANCELLED"
        );

        if (status == null || !allowedStatuses.contains(status)) {
            return ResponseEntity.badRequest().build();
        }

        return repository.findById(id)
                .map(order -> {
                    order.setStatus(status);
                    return ResponseEntity.ok(repository.save(order));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // Delete an order
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteOrder(
            @PathVariable Long id) {

        if (!repository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
