(() => {
  const START_HOUR = 8;
  const END_HOUR = 18;
  const SLOT_HEIGHT = 76;
  const STEP_MINUTES = 30;

  const appointments = [
    { doctor: "anaya", name: "Amara Okonkwo", detail: "Invisalign check", time: "08:30", duration: 60, status: "arrived" },
    { doctor: "anaya", name: "Lena Kowalski", detail: "New patient exam", time: "09:30", duration: 60, status: "confirmed" },
    { doctor: "anaya", name: "Tobias Nielson", detail: "Filling", time: "14:00", duration: 60, status: "confirmed" },
    { doctor: "wei", name: "Rafael Mendoza", detail: "Implant follow-up", time: "09:00", duration: 60, status: "arrived" },
    { doctor: "wei", name: "Priya Raman", detail: "Cleaning", time: "13:00", duration: 90, status: "pending" },
    { doctor: "wei", name: "Kenji Matsumoto", detail: "Bridge fitting", time: "16:00", duration: 60, status: "pending" },
    { doctor: "sofia", name: "Desmond Hale", detail: "Extraction consult", time: "11:00", duration: 60, status: "confirmed" },
    { doctor: "sofia", name: "Selina Yang", detail: "Whitening", time: "15:00", duration: 60, status: "confirmed" }
  ];

  function toMinutes(timeText) {
    const parts = timeText.split(":").map(Number);
    return (parts[0] * 60) + parts[1];
  }

  function slotToTopPx(timeText) {
    const dayStartMinutes = START_HOUR * 60;
    const minuteOffset = toMinutes(timeText) - dayStartMinutes;
    return (minuteOffset / STEP_MINUTES) * (SLOT_HEIGHT / 2);
  }

  function durationToHeightPx(durationMinutes) {
    return (durationMinutes / STEP_MINUTES) * (SLOT_HEIGHT / 2);
  }

  function createTimeColumn() {
    const timeCol = document.getElementById("booking-time-col");
    if (!timeCol) return;

    const head = document.createElement("div");
    head.className = "booking-col-head";
    timeCol.appendChild(head);

    for (let hour = START_HOUR; hour <= END_HOUR; hour += 1) {
      const label = document.createElement("div");
      label.className = "booking-time-label";
      label.textContent = `${String(hour).padStart(2, "0")}:00`;
      timeCol.appendChild(label);
    }
  }

  function createSlots() {
    const doctorGrids = document.querySelectorAll(".booking-col-grid");
    doctorGrids.forEach((grid) => {
      for (let hour = START_HOUR; hour <= END_HOUR; hour += 1) {
        const slot = document.createElement("div");
        slot.className = "booking-slot";
        grid.appendChild(slot);
      }
    });
  }

  function renderAppointments() {
    appointments.forEach((item) => {
      const col = document.querySelector(`.booking-col-grid[data-doctor="${item.doctor}"]`);
      if (!col) return;

      const card = document.createElement("article");
      card.className = `booking-appointment booking-status-${item.status}`;
      card.style.top = `${slotToTopPx(item.time)}px`;
      card.style.height = `${durationToHeightPx(item.duration)}px`;

      card.innerHTML = `
        <h4>${item.name}</h4>
        <p>${item.detail}</p>
        <span class="booking-chip chip-${item.status}">${item.status}</span>
      `;

      col.appendChild(card);
    });
  }

  createTimeColumn();
  createSlots();
  renderAppointments();
})();
