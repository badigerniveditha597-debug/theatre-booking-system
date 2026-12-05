package com.theatre.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public class TheatreBookingDTO {

    private Integer bookingId;

    @NotBlank(message = "Customer name is required")
    @Size(max = 100, message = "Customer name must be at most 100 characters")
    @Pattern(regexp = "^\\s*[A-Za-z]+(\\s+[A-Za-z]+)*\\s*$", message = "Customer name can contain only letters (A-Z, a-z)")
    private String customerName;

    @NotBlank(message = "Movie name is required")
    @Size(max = 100, message = "Movie name must be at most 100 characters")
    private String movieName;

    @NotNull(message = "Show date is required (format yyyy-MM-dd)")
    private LocalDate showDate;

    @NotBlank(message = "Show time is required")
    @Size(max = 20, message = "Show time must be at most 20 characters")
    private String showTime;

    @NotNull(message = "Seats booked is required")
    private Integer seatsBooked;

    // Optional price of ONE seat. If missing, the default from application.properties is used.
    private BigDecimal unitPrice;

    // Calculated by the service layer (SeatsBooked x UnitPrice); any value sent by the client is ignored.
    private BigDecimal totalAmount;

    public TheatreBookingDTO() {
    }

    public Integer getBookingId() { return bookingId; }
    public void setBookingId(Integer bookingId) { this.bookingId = bookingId; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getMovieName() { return movieName; }
    public void setMovieName(String movieName) { this.movieName = movieName; }

    public LocalDate getShowDate() { return showDate; }
    public void setShowDate(LocalDate showDate) { this.showDate = showDate; }

    public String getShowTime() { return showTime; }
    public void setShowTime(String showTime) { this.showTime = showTime; }

    public Integer getSeatsBooked() { return seatsBooked; }
    public void setSeatsBooked(Integer seatsBooked) { this.seatsBooked = seatsBooked; }

    public BigDecimal getUnitPrice() { return unitPrice; }
    public void setUnitPrice(BigDecimal unitPrice) { this.unitPrice = unitPrice; }

    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
}
