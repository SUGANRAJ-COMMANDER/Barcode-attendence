document.addEventListener('DOMContentLoaded', () => {
  // DOM refs
  const attendanceTableBody = document.querySelector("#attendance-table tbody");
  const scanResult = document.getElementById('scan-result');
  const newStudentModal = document.getElementById('newStudentModal');
  const newIdSpan = document.getElementById('newId');
  const newNameInput = document.getElementById('newName');
  const newCourseInput = document.getElementById('newCourse');
  const qrcodeCanvas = document.getElementById('qrcode');

  // App state (exposed on window so inline onclick works)
  window.students = JSON.parse(localStorage.getItem("students") || "{}");
  window.attendance = JSON.parse(localStorage.getItem("attendance") || "[]");
  window.scannedToday = new Set();
  window.currentScannedId = null;
  window.scanner = null;
  window.scannerRunning = false;

  // Add a row to the table and wire the delete button
  function addAttendanceRow(entry, index) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${entry.id}</td>
      <td>${entry.name}</td>
      <td>${entry.course}</td>
      <td>${entry.time}</td>
      <td><button class="btn danger" data-index="${index}">Delete</button></td>
    `;
    // attach delete listener directly (safer than inline string)
    const btn = tr.querySelector('button');
    btn.addEventListener('click', () => deleteAttendance(index));
    attendanceTableBody.appendChild(tr);
  }

  // Render table from attendance array
  function loadAttendanceTable() {
    attendanceTableBody.innerHTML = "";
    window.attendance.forEach((entry, index) => addAttendanceRow(entry, index));
  }

  // Mark attendance (used after scanning)
  function markAttendance(id) {
    if (window.students[id]) {
      if (window.scannedToday.has(id)) {
        scanResult.textContent = `${id} already scanned today.`;
        return;
      }
      const student = window.students[id];
      const time = new Date().toLocaleString();
      const record = { id, name: student.name, course: student.course, time };
      window.attendance.push(record);
      localStorage.setItem("attendance", JSON.stringify(window.attendance));
      window.scannedToday.add(id);
      loadAttendanceTable();
      scanResult.textContent = `✅ Attendance marked for ${id}`;
    } else {
      // new student: open modal
      window.currentScannedId = id;
      newIdSpan.textContent = id;
      newNameInput.value = "";
      newCourseInput.value = "";
      newStudentModal.style.display = "flex";
      scanResult.textContent = `⚠️ New student detected: ${id}`;
    }
  }

  // Save new student from modal (then mark attendance)
  function saveNewStudent() {
    const name = newNameInput.value.trim();
    const course = newCourseInput.value.trim();
    if (!name || !course) { alert("Please fill in all fields."); return; }
    const id = window.currentScannedId;
    window.students[id] = { name, course };
    localStorage.setItem("students", JSON.stringify(window.students));
    newStudentModal.style.display = "none";
    markAttendance(id);
    window.currentScannedId = null;
  }

  // Add student manually and generate QR
  function addNewStudentManually() {
    const id = document.getElementById("new-student-id").value.trim();
    const name = document.getElementById("new-student-name").value.trim();
    const course = document.getElementById("new-student-course").value.trim();
    if (!id || !name || !course) { alert("Please fill in all fields."); return; }
    if (window.students[id]) { alert("Student ID already exists."); return; }

    window.students[id] = { name, course };
    localStorage.setItem("students", JSON.stringify(window.students));

    // Generate QR into canvas (QRCode library from CDN)
    if (typeof QRCode === 'undefined') {
      alert("QR generator not loaded (QRCode is undefined). Check your CDN.");
      return;
    }

    QRCode.toCanvas(qrcodeCanvas, id, { width: 200 })
      .then(() => alert("Student added and QR generated."))
      .catch(err => {
        console.error("QR generation error:", err);
        alert("Failed to generate QR code. See console.");
      });
  }

  // Delete an attendance record by index
  function deleteAttendance(index) {
    if (!Number.isInteger(index) || index < 0 || index >= window.attendance.length) {
      console.error("Invalid index for deleteAttendance:", index);
      return;
    }
    if (!confirm("Are you sure you want to delete this record?")) return;
    window.attendance.splice(index, 1);
    localStorage.setItem("attendance", JSON.stringify(window.attendance));
    loadAttendanceTable();
  }

  // Scanner control (Html5Qrcode)
  async function startScan() {
    document.getElementById('scanner').style.display = 'block';
    document.getElementById('cancelBtn').style.display = 'inline-block';
    if (!window.scannerRunning) {
      if (typeof Html5Qrcode === 'undefined') {
        scanResult.textContent = "Html5Qrcode library not loaded. Check CDN.";
        return;
      }
      window.scanner = new Html5Qrcode("scanner");
      try {
        await window.scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 300 },
          (decodedText) => {
            stopScan();
            markAttendance(decodedText.trim());
          },
          (errorMsg) => { /* ignore minor errors */ }
        );
        window.scannerRunning = true;
      } catch (err) {
        console.error("Failed to start scanner:", err);
        scanResult.textContent = `Error starting camera: ${err}`;
      }
    }
  }

  async function stopScan() {
    if (window.scanner && window.scannerRunning) {
      try {
        await window.scanner.stop();
        window.scanner.clear();
      } catch (err) {
        console.warn("Error stopping scanner:", err);
      }
      window.scannerRunning = false;
    }
    document.getElementById('scanner').style.display = 'none';
    document.getElementById('cancelBtn').style.display = 'none';
  }

  // Expose functions globally (so HTML inline onclick still works)
  window.startScan = startScan;
  window.stopScan = stopScan;
  window.addNewStudentManually = addNewStudentManually;
  window.saveNewStudent = saveNewStudent;
  window.deleteAttendance = deleteAttendance;
  window.markAttendance = markAttendance;

  // initial render
  loadAttendanceTable();
});
