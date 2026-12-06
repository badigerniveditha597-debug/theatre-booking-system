<img width="1907" height="722" alt="Screenshot 2026-11-29 221702" src="https://github.com/user-attachments/assets/c9592f40-1414-448a-bfb0-4d8561c3e8a9" />
<img width="1665" height="571" alt="Screenshot 2026-11-29 221729" src="https://github.com/user-attachments/assets/53155f65-c87e-4fd5-9168-9c3ea6a30c53" />
<img width="1867" height="845" alt="Screenshot 2026-11-29 221800" src="https://github.com/user-attachments/assets/a71541d1-c708-436f-b24a-2112bf4874ff" />

<img width="1418" height="890" alt="Screenshot 2026-11-29 221827" src="https://github.com/user-attachments/assets/56c2db60-c15c-446e-beac-a88c1c4f5d73" />


<img width="1448" height="880" alt="Screenshot 2026-11-29 222044" src="https://github.com/user-attachments/assets/1ec0ae42-6876-445f-9d70-f3d7adbf9741" />









# Lumen Box Office - Theatre Ticket Booking Management System

Spring Boot REST API + Bootstrap 5 / Vanilla JavaScript front end (no mock data: everything is stored in MySQL).

## Architecture (4 layers)
| Layer | Classes / files |
|---|---|
| 4 - Database (MySQL table `TheatreBookings`) | `sql/schema.sql` (also auto-created by JPA) |
| 3 - Persistence (Spring Data JPA) | `entity/TheatreBooking`, `repository/TheatreRepository` |
| 2 - Business logic (Service) | `service/TheatreService`, `service/TheatreServiceImpl` |
| 1 - Presentation (REST controller + UI) | `controller/TheatreController`, `src/main/resources/static/` (`index.html`, `css/style.css`, `js/app.js`) |

Also: `dto/TheatreBookingDTO`, `exception/*` (JSON error messages with 400 / 404).

## How to run (Eclipse)
1. Install **JDK 17+** and **MySQL 8**, start MySQL.
2. Edit `src/main/resources/application.properties` -> set `spring.datasource.username` and `spring.datasource.password`.
   The database `theatre_db` and the table are created automatically.
3. Eclipse: **File > Import > Maven > Existing Maven Projects** > choose the unzipped folder > Finish.
4. Right click `TheatreBookingApplication.java` > **Run As > Java Application**.
5. Open **http://localhost:8080**

### No MySQL? Quick demo with the in-memory database
Eclipse: Run > Run Configurations > your app > **Arguments** > VM arguments: `-Dspring.profiles.active=h2`
(data is lost when the app stops).

### Common problems
| Message | Fix |
|---|---|
| Access denied for user 'root' | wrong MySQL password in application.properties |
| Communications link failure | MySQL is not running |
| Port 8080 already in use | add `server.port=8081` and open http://localhost:8081 |
| Red errors after import | right click project > Maven > Update Project (Force Update) |

## REST API  (base: `/api/v1/theatre-bookings`)
| Operation | HTTP | Path | Input | Output | Status |
|---|---|---|---|---|---|
| BookingAdd | POST | /api/v1/theatre-bookings | Body: TheatreBookingDTO | TheatreBookingDTO | 201 |
| BookingDisplay | GET | /api/v1/theatre-bookings | none | List<TheatreBookingDTO> | 200 |
| BookingGetById | GET | /api/v1/theatre-bookings/{id} | Path: id | TheatreBookingDTO | 200 |
| BookingUpdate | PUT | /api/v1/theatre-bookings/{id} | Path: id, Body: DTO | TheatreBookingDTO | 200 |
| BookingCancel | DELETE | /api/v1/theatre-bookings/{id} | Path: id | Void | 204 |
| Rep: Date | GET | /api/v1/theatre-bookings/reports/date | Query: showDate | List<TheatreBookingDTO> | 200 |
| Rep: Movie | GET | /api/v1/theatre-bookings/reports/movie | Query: movieName | List<TheatreBookingDTO> | 200 |
| Rep: Customer | GET | /api/v1/theatre-bookings/reports/customer | Query: customerName | List<TheatreBookingDTO> | 200 |

Errors: `{ "timestamp", "status", "error", "message" }` with **400** (validation) or **404** (not found).

### Sample JSON
```json
{
  "customerName": "Ananya Rao",
  "movieName": "Kantara Chapter 1",
  "showDate": "2026-11-20",
  "showTime": "07:30 PM",
  "seatsBooked": 3,
  "unitPrice": 150
}
```
Response adds `bookingId` and `totalAmount` (= seatsBooked x unitPrice). `unitPrice` is optional;
if it is missing the default `theatre.unit-price` (150.00) is used.

### curl examples
```
curl -X POST http://localhost:8080/api/v1/theatre-bookings -H "Content-Type: application/json" -d "{\"customerName\":\"Ananya\",\"movieName\":\"Kantara\",\"showDate\":\"2026-11-20\",\"showTime\":\"07:30 PM\",\"seatsBooked\":2}"
curl http://localhost:8080/api/v1/theatre-bookings
curl "http://localhost:8080/api/v1/theatre-bookings/reports/movie?movieName=Kantara"
curl -X DELETE http://localhost:8080/api/v1/theatre-bookings/1
```

## Validation (service layer + client form)
* Seats booked must be > 0
* Show time format `hh:mm AM/PM` (e.g. `07:30 PM`)
* Ticket price > 0, customer / movie / date required
* TotalAmount = SeatsBooked x UnitPrice

## Front end
Bootstrap 5.3 is bundled in `static/vendor/bootstrap` (works offline). Features: data table, add/edit modal with
validation, delete confirmation modal, report toolbar (date / movie / customer), find by ID, live total,
toast messages, and an **API guide** tab where every POST / GET / PUT / DELETE can be tried live.

## Git (suggested)
```
git init
git add .
git commit -m "Theatre booking REST API and Bootstrap front end"
```
Add screenshots of the running page and of the `TheatreBookings` table in MySQL Workbench to your submission.
https://theatre-booking-system-production-049d66a8.up.railway.app/



