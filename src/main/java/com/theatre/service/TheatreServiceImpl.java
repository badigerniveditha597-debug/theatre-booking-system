package com.theatre.service;

import com.theatre.dto.TheatreBookingDTO;
import com.theatre.entity.TheatreBooking;
import com.theatre.exception.InvalidBookingException;
import com.theatre.exception.ResourceNotFoundException;
import com.theatre.repository.TheatreRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@Transactional
public class TheatreServiceImpl implements TheatreService {

    // Accepts 7:30 PM, 07:30 pm, 7:30PM ... (12-hour clock with AM/PM)
    private static final Pattern TIME_PATTERN =
            Pattern.compile("^(\\d{1,2}):([0-5]\\d)\\s?(AM|PM)$", Pattern.CASE_INSENSITIVE);

    private final TheatreRepository repository;
    private final BigDecimal unitPrice;

    public TheatreServiceImpl(TheatreRepository repository,
                              @Value("${theatre.unit-price:150.00}") BigDecimal unitPrice) {
        this.repository = repository;
        this.unitPrice = unitPrice;
    }

    // ------------------------------------------------------------------ CRUD

    @Override
    public TheatreBookingDTO addBooking(TheatreBookingDTO dto) {
        TheatreBooking booking = new TheatreBooking();
        applyDtoToEntity(dto, booking);
        return toDto(repository.save(booking));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TheatreBookingDTO> getAllBookings() {
        return repository.findAll().stream().map(this::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public TheatreBookingDTO getBookingById(Integer id) {
        return toDto(findOrThrow(id));
    }

    @Override
    public TheatreBookingDTO updateBooking(Integer id, TheatreBookingDTO dto) {
        TheatreBooking existing = findOrThrow(id);
        applyDtoToEntity(dto, existing);
        return toDto(repository.save(existing));
    }

    @Override
    public void cancelBooking(Integer id) {
        repository.delete(findOrThrow(id));
    }

    // --------------------------------------------------------------- Reports

    @Override
    @Transactional(readOnly = true)
    public List<TheatreBookingDTO> getBookingsByDate(LocalDate showDate) {
        return repository.findByShowDate(showDate).stream().map(this::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TheatreBookingDTO> getBookingsByMovie(String movieName) {
        return repository.findByMovieNameIgnoreCase(movieName.trim()).stream().map(this::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TheatreBookingDTO> getBookingsByCustomer(String customerName) {
        return repository.findByCustomerNameIgnoreCase(customerName.trim()).stream().map(this::toDto).toList();
    }

    @Override
    public BigDecimal getUnitPrice() {
        return unitPrice.setScale(2, RoundingMode.HALF_UP);
    }

    // --------------------------------------------------------------- Helpers

    private TheatreBooking findOrThrow(Integer id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking with ID " + id + " was not found"));
    }

    /** Validations and calculations of the business logic layer. */
    private void applyDtoToEntity(TheatreBookingDTO dto, TheatreBooking entity) {
        // Validation 1: seats booked > 0
        if (dto.getSeatsBooked() == null || dto.getSeatsBooked() <= 0) {
            throw new InvalidBookingException("Seats booked must be greater than 0");
        }
        // Validation 2: show time format check
        String normalizedTime = normalizeShowTime(dto.getShowTime());

        entity.setCustomerName(dto.getCustomerName().trim());
        entity.setMovieName(dto.getMovieName().trim());
        entity.setShowDate(dto.getShowDate());
        entity.setShowTime(normalizedTime);
        entity.setSeatsBooked(dto.getSeatsBooked());

        // Calculation: TotalAmount = SeatsBooked x UnitPrice
        BigDecimal price = dto.getUnitPrice() != null ? dto.getUnitPrice() : unitPrice;
        if (price.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidBookingException("Ticket price must be greater than 0");
        }
        entity.setTotalAmount(price
                .multiply(BigDecimal.valueOf(dto.getSeatsBooked()))
                .setScale(2, RoundingMode.HALF_UP));
    }

    private String normalizeShowTime(String raw) {
        Matcher m = TIME_PATTERN.matcher(raw == null ? "" : raw.trim());
        if (!m.matches()) {
            throw new InvalidBookingException("Show time must look like '07:30 PM' (hh:mm AM/PM)");
        }
        int hour = Integer.parseInt(m.group(1));
        if (hour < 1 || hour > 12) {
            throw new InvalidBookingException("Show time hour must be between 1 and 12");
        }
        return String.format("%02d:%s %s", hour, m.group(2), m.group(3).toUpperCase());
    }

    private TheatreBookingDTO toDto(TheatreBooking e) {
        TheatreBookingDTO dto = new TheatreBookingDTO();
        dto.setBookingId(e.getBookingId());
        dto.setCustomerName(e.getCustomerName());
        dto.setMovieName(e.getMovieName());
        dto.setShowDate(e.getShowDate());
        dto.setShowTime(e.getShowTime());
        dto.setSeatsBooked(e.getSeatsBooked());
        dto.setTotalAmount(e.getTotalAmount());
        if (e.getSeatsBooked() != null && e.getSeatsBooked() > 0) {
            dto.setUnitPrice(e.getTotalAmount().divide(BigDecimal.valueOf(e.getSeatsBooked()), 2, RoundingMode.HALF_UP));
        }
        return dto;
    }
}
