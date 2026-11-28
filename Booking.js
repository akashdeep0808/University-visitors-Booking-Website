(() => {
            const STORAGE_KEY = "university-visitor-bookings-v1";
            const roomTypes = {
                standard: { label: "Standard guest room", capacity: 50, firstRoom: 101, icon: "⌂" },
                ensuite: { label: "Ensuite guest room", capacity: 20, firstRoom: 201, icon: "▣" },
                accessible: { label: "Guest room with pantry", capacity: 20, firstRoom: 301, icon: "↗" }
            };

            const form = document.getElementById("booking-form");
            const nameInput = document.getElementById("guest-name");
            const checkInInput = document.getElementById("check-in");
            const checkOutInput = document.getElementById("check-out");
            const roomTypeInput = document.getElementById("room-type");
            const message = document.getElementById("form-message");
            const roomGrid = document.getElementById("room-grid");
            const dateHint = document.getElementById("date-hint");
            const bookingList = document.getElementById("booking-list");
            const bookingCount = document.getElementById("booking-count");

            function toDateInputValue(date) {
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, "0");
                const day = String(date.getDate()).padStart(2, "0");
                return `${year}-${month}-${day}`;
            }

            function getBookings() {
                const stored = localStorage.getItem(STORAGE_KEY);
                if (!stored) return [];
                const bookings = JSON.parse(stored);
                if (!Array.isArray(bookings)) throw new Error("Saved booking data is not in the expected format.");
                return bookings;
            }

            function saveBookings(bookings) {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
            }

            function overlaps(booking, checkIn, checkOut) {
                return booking.status === "confirmed" && booking.checkIn < checkOut && booking.checkOut > checkIn;
            }

            function isRoomFree(roomNumber, checkIn, checkOut, bookings) {
                return !bookings.some((booking) =>
                    booking.roomNumber === roomNumber &&
                    overlaps(booking, checkIn, checkOut)
                );
            }

            function availableRoomNumbers(type, checkIn, checkOut, bookings) {
                const config = roomTypes[type];
                const available = [];
                for (let roomNumber = config.firstRoom; roomNumber < config.firstRoom + config.capacity; roomNumber += 1) {
                    if (isRoomFree(roomNumber, checkIn, checkOut, bookings)) available.push(roomNumber);
                }
                return available;
            }

            function showMessage(text, kind) {
                message.textContent = text;
                message.className = `message show ${kind}`;
            }

            function clearMessage() {
                message.textContent = "";
                message.className = "message";
            }

            function formatDate(value) {
                return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
                    month: "short", day: "numeric", year: "numeric"
                });
            }

            function renderAvailability() {
                const checkIn = checkInInput.value;
                const checkOut = checkOutInput.value;
                const hasValidDates = checkIn && checkOut && checkOut > checkIn;
                dateHint.textContent = hasValidDates
                    ? `${formatDate(checkIn)} — ${formatDate(checkOut)}`
                    : "Choose arrival and departure dates";
                roomGrid.replaceChildren();

                let bookings;
                try {
                    bookings = getBookings();
                } catch (error) {
                    showMessage(`Could not read saved bookings: ${error.message}`, "error");
                    form.querySelector("button[type='submit']").disabled = true;
                    return;
                }

                Object.entries(roomTypes).forEach(([type, config]) => {
                    const freeCount = hasValidDates
                        ? availableRoomNumbers(type, checkIn, checkOut, bookings).length
                        : config.capacity;
                    const card = document.createElement("article");
                    card.className = "room-card";

                    const top = document.createElement("div");
                    top.className = "room-card-top";
                    const titleBlock = document.createElement("div");
                    const title = document.createElement("h3");
                    title.textContent = config.label;
                    titleBlock.append(title);
                    const icon = document.createElement("span");
                    icon.className = "room-icon";
                    icon.setAttribute("aria-hidden", "true");
                    icon.textContent = config.icon;
                    top.append(titleBlock, icon);

                    const availability = document.createElement("div");
                    availability.className = "availability";
                    const count = document.createElement("strong");
                    count.textContent = String(freeCount);
                    const label = document.createElement("span");
                    label.textContent = hasValidDates ? "rooms available" : "rooms total";
                    const capacity = document.createElement("span");
                    capacity.className = "capacity";
                    capacity.textContent = `of ${config.capacity}`;
                    availability.append(count, label, capacity);
                    card.append(top, availability);
                    roomGrid.append(card);
                });
                form.querySelector("button[type='submit']").disabled = false;
            }

            function renderBookings() {
                const bookings = getBookings().slice().sort((a, b) => b.createdAt - a.createdAt);
                const activeCount = bookings.filter((booking) => booking.status === "confirmed").length;
                bookingCount.textContent = `${activeCount} active`;
                bookingList.replaceChildren();

                if (bookings.length === 0) {
                    const empty = document.createElement("p");
                    empty.className = "empty-state";
                    empty.textContent = "No bookings yet.";
                    bookingList.append(empty);
                    return;
                }

                bookings.forEach((booking) => {
                    const row = document.createElement("article");
                    row.className = "booking-row";
                    const details = document.createElement("div");
                    const guest = document.createElement("div");
                    guest.className = "booking-name";
                    guest.textContent = booking.guestName;
                    const dates = document.createElement("div");
                    dates.className = "booking-detail";
                    dates.textContent = `${formatDate(booking.checkIn)} – ${formatDate(booking.checkOut)} · ${roomTypes[booking.roomType].label}`;
                    details.append(guest, dates);
                    const badge = document.createElement("span");
                    badge.className = "room-badge";
                    badge.textContent = `Room ${booking.roomNumber}`;
                    const cancel = document.createElement("button");
                    cancel.className = "cancel-button";
                    cancel.type = "button";
                    cancel.textContent = booking.status === "confirmed" ? "Cancel" : "Cancelled";
                    cancel.disabled = booking.status !== "confirmed";
                    cancel.setAttribute("aria-label", `Cancel booking for ${booking.guestName}, room ${booking.roomNumber}`);
                    if (booking.status === "confirmed") {
                        cancel.addEventListener("click", () => cancelBooking(booking.id));
                    }
                    row.append(details, badge, cancel);
                    bookingList.append(row);
                });
            }

            function cancelBooking(id) {
                try {
                    const bookings = getBookings();
                    const booking = bookings.find((item) => item.id === id);
                    if (!booking || booking.status !== "confirmed") return;
                    booking.status = "cancelled";
                    saveBookings(bookings);
                    showMessage(`Booking for ${booking.guestName} was cancelled. Campus room ${booking.roomNumber} is available again.`, "success");
                    renderAvailability();
                    renderBookings();
                } catch (error) {
                    showMessage(`Could not cancel this booking: ${error.message}`, "error");
                }
            }

            function bookRoom(event) {
                event.preventDefault();
                clearMessage();
                if (!form.reportValidity()) return;

                const guestName = nameInput.value.trim();
                const checkIn = checkInInput.value;
                const checkOut = checkOutInput.value;
                const type = roomTypeInput.value;
                const today = toDateInputValue(new Date());
                if (!guestName) {
                    showMessage("Please enter the visitor’s name.", "error");
                    nameInput.focus();
                    return;
                }
                if (checkIn < today) {
                    showMessage("Arrival date must be today or a future date.", "error");
                    checkInInput.focus();
                    return;
                }
                if (checkOut <= checkIn) {
                    showMessage("Departure date must be later than arrival date.", "error");
                    checkOutInput.focus();
                    return;
                }

                try {
                    const bookings = getBookings();
                    const roomNumber = availableRoomNumbers(type, checkIn, checkOut, bookings)[0];
                    if (roomNumber === undefined) {
                        showMessage(`No ${roomTypes[type].label} rooms are available for the full visit. Try other dates or a different room option.`, "error");
                        renderAvailability();
                        return;
                    }

                    const id = (window.crypto && window.crypto.randomUUID)
                        ? window.crypto.randomUUID()
                        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
                    const booking = {
                        id,
                        guestName,
                        checkIn,
                        checkOut,
                        roomType: type,
                        roomNumber,
                        status: "confirmed",
                        createdAt: Date.now()
                    };
                    bookings.push(booking);
                    saveBookings(bookings);
                    showMessage(`Campus room booking confirmed for ${guestName}: ${roomTypes[type].label}, room ${roomNumber}, ${formatDate(checkIn)} – ${formatDate(checkOut)}.`, "success");
                    nameInput.value = "";
                    renderAvailability();
                    renderBookings();
                } catch (error) {
                    showMessage(`Could not complete the room booking: ${error.message}`, "error");
                }
            }

            const today = new Date();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            checkInInput.min = toDateInputValue(today);
            checkInInput.value = toDateInputValue(today);
            checkOutInput.min = toDateInputValue(tomorrow);
            checkOutInput.value = toDateInputValue(tomorrow);

            checkInInput.addEventListener("change", () => {
                if (!checkInInput.value) return;
                const nextDay = new Date(`${checkInInput.value}T00:00:00`);
                nextDay.setDate(nextDay.getDate() + 1);
                const earliestCheckOut = toDateInputValue(nextDay);
                checkOutInput.min = earliestCheckOut;
                if (!checkOutInput.value || checkOutInput.value < earliestCheckOut) {
                    checkOutInput.value = earliestCheckOut;
                }
                renderAvailability();
            });
            checkOutInput.addEventListener("change", renderAvailability);
            roomTypeInput.addEventListener("change", clearMessage);
            form.addEventListener("submit", bookRoom);
            window.addEventListener("storage", (event) => {
                if (event.key !== STORAGE_KEY && event.key !== null) return;
                try {
                    renderAvailability();
                    renderBookings();
                } catch (error) {
                    showMessage(`Could not refresh saved bookings: ${error.message}`, "error");
                    form.querySelector("button[type='submit']").disabled = true;
                }
            });

            try {
                renderAvailability();
                renderBookings();
            } catch (error) {
                showMessage(`Could not load room bookings: ${error.message}`, "error");
                form.querySelector("button[type='submit']").disabled = true;
            }
        })();
