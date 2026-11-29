-- Optional: the app creates this automatically (ddl-auto=update). Use only if you want to create it by hand.
CREATE DATABASE IF NOT EXISTS theatre_db;
USE theatre_db;

CREATE TABLE IF NOT EXISTS TheatreBookings (
    BookingID    INT            PRIMARY KEY AUTO_INCREMENT,
    CustomerName VARCHAR(100)   NOT NULL,
    MovieName    VARCHAR(100)   NOT NULL,
    ShowDate     DATE           NOT NULL,
    ShowTime     VARCHAR(20)    NOT NULL,
    SeatsBooked  INT            NOT NULL,
    TotalAmount  DECIMAL(10,2)  NOT NULL
);
