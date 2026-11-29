package com.theatre.service;

import com.theatre.dto.TheatreBookingDTO;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface TheatreService {

    TheatreBookingDTO addBooking(TheatreBookingDTO dto);

    List<TheatreBookingDTO> getAllBookings();

    TheatreBookingDTO getBookingById(Integer id);

    TheatreBookingDTO updateBooking(Integer id, TheatreBookingDTO dto);

    void cancelBooking(Integer id);

    List<TheatreBookingDTO> getBookingsByDate(LocalDate showDate);

    List<TheatreBookingDTO> getBookingsByMovie(String movieName);

    List<TheatreBookingDTO> getBookingsByCustomer(String customerName);

    BigDecimal getUnitPrice();
}
