package com.theatre.controller;

import com.theatre.dto.TheatreBookingDTO;
import com.theatre.service.TheatreService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/theatre-bookings")
@CrossOrigin
public class TheatreController {

    private final TheatreService service;

    public TheatreController(TheatreService service) {
        this.service = service;
    }

    // BookingAdd : POST -> 201
    @PostMapping
    public ResponseEntity<TheatreBookingDTO> bookingAdd(@Valid @RequestBody TheatreBookingDTO dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addBooking(dto));
    }

    // BookingDisplay : GET -> 200
    @GetMapping
    public ResponseEntity<List<TheatreBookingDTO>> bookingDisplay() {
        return ResponseEntity.ok(service.getAllBookings());
    }

    // BookingGetById : GET -> 200
    @GetMapping("/{id}")
    public ResponseEntity<TheatreBookingDTO> bookingGetById(@PathVariable("id") Integer id) {
        return ResponseEntity.ok(service.getBookingById(id));
    }

    // BookingUpdate : PUT -> 200
    @PutMapping("/{id}")
    public ResponseEntity<TheatreBookingDTO> bookingUpdate(@PathVariable("id") Integer id,
                                                           @Valid @RequestBody TheatreBookingDTO dto) {
        return ResponseEntity.ok(service.updateBooking(id, dto));
    }

    // BookingCancel : DELETE -> 204
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> bookingCancel(@PathVariable("id") Integer id) {
        service.cancelBooking(id);
        return ResponseEntity.noContent().build();
    }

    // Rep: Date : GET -> 200
    @GetMapping("/reports/date")
    public ResponseEntity<List<TheatreBookingDTO>> reportByDate(
            @RequestParam("showDate") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate showDate) {
        return ResponseEntity.ok(service.getBookingsByDate(showDate));
    }

    // Rep: Movie : GET -> 200
    @GetMapping("/reports/movie")
    public ResponseEntity<List<TheatreBookingDTO>> reportByMovie(@RequestParam("movieName") String movieName) {
        return ResponseEntity.ok(service.getBookingsByMovie(movieName));
    }

    // Rep: Customer : GET -> 200
    @GetMapping("/reports/customer")
    public ResponseEntity<List<TheatreBookingDTO>> reportByCustomer(@RequestParam("customerName") String customerName) {
        return ResponseEntity.ok(service.getBookingsByCustomer(customerName));
    }

    // Helper for the web page: price of a single seat
    @GetMapping("/unit-price")
    public ResponseEntity<Map<String, Object>> unitPrice() {
        return ResponseEntity.ok(Map.of("unitPrice", service.getUnitPrice()));
    }
}
