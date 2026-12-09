const STATE = {
  payload: null,
  filters: {
    section: "ALL",
    result: "ALL",
    subject: "ALL",
    search: "",
  },
  showAllRanked: false,
  expandedSections: new Set(["A"]),
};

const GRADE_COLORS = {
  O: "#14532d",
  "A+": "#1d5e4c",
  A: "#235789",
  B: "#4b7bec",
  C: "#d97706",
  D: "#ea580c",
  F: "#b91c1c",
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const tooltip = document.getElementById("chart-tooltip");

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showTooltip(event, html) {
  tooltip.innerHTML = html;
  tooltip.hidden = false;
  const pad = 12;
  const x = Math.min(window.innerWidth - tooltip.offsetWidth - pad, event.clientX + 14);
  const y = Math.min(window.innerHeight - tooltip.offsetHeight - pad, event.clientY + 14);
  tooltip.style.left = `${Math.max(pad, x)}px`;
  tooltip.style.top = `${Math.max(pad, y)}px`;
}

function hideTooltip() {
  tooltip.hidden = true;
}

// ---- Tabs (matches modern-web-guidance tabs pattern + keyboard fallback) ----
function initTabs() {
  const tablist = document.querySelector(".tablist");
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = [...document.querySelectorAll('[role="tabpanel"]')];

  function selectTab(selected, focusTab = false) {
    for (const tab of tabs) {
      const isSelected = tab === selected;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.toggleAttribute("focusgroupstart", isSelected);
      if (!Object.hasOwn(HTMLElement.prototype, "focusGroup")) {
        tab.tabIndex = isSelected ? 0 : -1;
      }
    }

    for (const panel of panels) {
      const isMatch = panel.id === selected.dataset.panel;
      if (isMatch) {
        panel.removeAttribute("hidden");
        panel.tabIndex = 0;
      } else {
        panel.setAttribute("hidden", "until-found");
        panel.removeAttribute("tabindex");
      }
    }

    selected.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (focusTab) selected.focus();
  }

  tablist.addEventListener("click", (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) selectTab(tab);
  });

  tablist.addEventListener("keydown", (e) => {
    const idx = tabs.indexOf(document.activeElement);
    if (idx === -1) return;
    let next = null;
    if (e.key === "ArrowRight") next = tabs[(idx + 1) % tabs.length];
    else if (e.key === "ArrowLeft") next = tabs[(idx - 1 + tabs.length) % tabs.length];
    else if (e.key === "Home") next = tabs[0];
    else if (e.key === "End") next = tabs[tabs.length - 1];
    if (next) {
      e.preventDefault();
      selectTab(next, true);
    }
  });

  for (const panel of panels) {
    panel.addEventListener("beforematch", () => {
      const owner = tabs.find((t) => t.dataset.panel === panel.id);
      if (owner) selectTab(owner);
    });
  }

  selectTab(tabs[0]);
}

// ---- Sortable Tables (matches modern-web-guidance sortable-table pattern) ----
function wireSortableTable(tableId, statusId) {
  const table = document.getElementById(tableId);
  const status = document.getElementById(statusId);
  const tbody = table.tBodies[0];

  function sortRows(rows, index, type, direction) {
    const factor = direction === "ascending" ? 1 : -1;
    const val = (row) => row.cells[index].dataset.value ?? row.cells[index].textContent.trim();
    return rows.sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      if (type === "number") {
        const na = va === "" ? -Infinity : Number(va);
        const nb = vb === "" ? -Infinity : Number(vb);
        return factor * (na - nb);
      }
      return factor * collator.compare(va, vb);
    });
  }

  function sortBy(button) {
    const th = button.closest("th");
    const direction = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
    for (const header of table.tHead.rows[0].cells) header.removeAttribute("aria-sort");
    th.setAttribute("aria-sort", direction);

    const rows = sortRows([...tbody.rows], th.cellIndex, th.dataset.type, direction);
    for (const row of rows) {
      if (typeof tbody.moveBefore === "function") {
        tbody.moveBefore(row, null);
      } else {
        tbody.appendChild(row);
      }
    }
    status.textContent = `Sorted by ${button.textContent.trim()}, ${direction}, ${rows.length} rows`;
  }

  table.addEventListener("command", (event) => {
    if (event.command === "--sort") sortBy(event.source);
  });

  if (!("commandForElement" in HTMLButtonElement.prototype)) {
    for (const btn of table.tHead.querySelectorAll('button[command="--sort"]')) {
      btn.addEventListener("click", () => sortBy(btn));
    }
  }
}

// ---- Filtering Helpers ----
function getFilteredData() {
  const { students, marks, attendance, config } = STATE.payload;
  const { section, result, subject, search } = STATE.filters;
  const q = search.trim().toLowerCase();

  const filteredStudents = students.filter((s) => {
    if (section !== "ALL" && s.section !== section) return false;
    if (result !== "ALL" && s.final_result !== result) return false;
    if (q && !s.student_id.toLowerCase().includes(q) && !s.student_name.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const ids = new Set(filteredStudents.map((s) => s.student_id));
  const filteredMarks = marks.filter(
    (m) => ids.has(m.student_id) && (subject === "ALL" || m.subject_code === subject)
  );
  const filteredAtt = attendance.filter(
    (a) => ids.has(a.student_id) && (subject === "ALL" || a.subject_code === subject)
  );

  return { filteredStudents, filteredMarks, filteredAtt, config };
}

function marksByStudentMap() {
  const map = new Map();
  for (const m of STATE.payload.marks) {
    if (!map.has(m.student_id)) map.set(m.student_id, {});
    map.get(m.student_id)[m.subject_code] = m;
  }
  return map;
}

// ---- Rendering: Page 1 (Overview) ----
function renderOverview(data) {
  const { filteredStudents, filteredMarks, config } = data;
  const total = filteredStudents.length;
  const passed = filteredStudents.filter((s) => s.final_result === "PASS").length;
  const passRate = total ? (passed / total) * 100 : 0;

  // If a specific subject is selected in the slicer, reflect subject average in subtext and card
  const subjectFilter = STATE.filters.subject;
  let avgPct = 0;
  let avgSub = "Overall percentage across 5 subjects";
  if (subjectFilter === "ALL") {
    avgPct = total ? filteredStudents.reduce((acc, s) => acc + s.percentage, 0) / total : 0;
  } else {
    const valid = filteredMarks.filter((m) => m.marks !== null);
    avgPct = valid.length ? valid.reduce((acc, m) => acc + m.marks, 0) / valid.length : 0;
    const subjName = config.subjects.find((s) => s.code === subjectFilter)?.name || subjectFilter;
    avgSub = `Mean score in ${subjectFilter} (${subjName})`;
  }

  const withAtt = filteredStudents.filter((s) => s.attendance_pct !== null);
  const avgAtt = withAtt.length
    ? withAtt.reduce((acc, s) => acc + s.attendance_pct, 0) / withAtt.length
    : 0;
  const lowAttCount = filteredStudents.filter((s) => s.low_attendance_flag === "Y").length;
  const absentCount = filteredMarks.filter((m) => m.is_absent === "Y").length;
  const topScore = total ? Math.max(...filteredStudents.map((s) => s.percentage)) : 0;

  document.getElementById("kpi-total").textContent = total;
  document.getElementById("kpi-total-sub").textContent =
    STATE.filters.section === "ALL" ? "All sections combined" : `Filtered to Section ${STATE.filters.section}`;
  document.getElementById("kpi-pass-rate").textContent = `${passRate.toFixed(1)}%`;
  document.getElementById("kpi-pass-sub").textContent = `${passed} passed / ${total - passed} failed`;
  document.getElementById("kpi-avg-pct").textContent = `${avgPct.toFixed(2)}%`;
  document.getElementById("kpi-avg-sub").textContent = avgSub;
  document.getElementById("kpi-low-att").textContent = lowAttCount;
  document.getElementById("kpi-low-att-sub").textContent = `Out of ${withAtt.length} students with attendance`;

  document.getElementById("mini-passed").textContent = passed;
  document.getElementById("mini-avg-att").textContent = withAtt.length ? `${avgAtt.toFixed(2)}%` : "N/A";
  document.getElementById("mini-absent").textContent = absentCount;
  document.getElementById("mini-top-score").textContent = total ? `${topScore.toFixed(1)}%` : "N/A";

  renderGradeDonut(filteredStudents, config.grade_order);
  renderOverviewNotes(filteredStudents, filteredMarks);
}

function renderGradeDonut(students, gradeOrder) {
  const svg = document.getElementById("grade-donut");
  const legend = document.getElementById("grade-legend");
  const counts = new Map(gradeOrder.map((g) => [g, 0]));
  for (const s of students) counts.set(s.overall_grade, (counts.get(s.overall_grade) || 0) + 1);

  const total = students.length || 1;
  const cx = 110;
  const cy = 110;
  const r = 74;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  const segments = [];
  const legendRows = [];

  for (const grade of gradeOrder) {
    const count = counts.get(grade) || 0;
    const pct = (count / total) * 100;
    const color = GRADE_COLORS[grade] || "#64748b";
    if (count > 0) {
      const len = (count / total) * circumference;
      segments.push(
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="28" ` +
          `stroke-dasharray="${len} ${circumference - len}" stroke-dashoffset="${-offset}" ` +
          `transform="rotate(-90 ${cx} ${cy})" data-grade="${grade}" data-count="${count}" data-pct="${pct.toFixed(1)}"/>`
      );
      offset += len;
    }
    legendRows.push(
      `<li class="legend-item">` +
        `<span class="legend-left"><i class="swatch" style="background:${color}"></i><strong>Grade ${grade}</strong></span>` +
        `<span class="mono">${count} (${students.length ? pct.toFixed(1) : "0.0"}%)</span>` +
      `</li>`
    );
  }

  svg.innerHTML =
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e5e9e6" stroke-width="28"/>` +
    segments.join("") +
    `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="24" font-weight="700" fill="#1d262c">${students.length}</text>` +
    `<text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="11.5" fill="#526069">Students</text>`;
  legend.innerHTML = legendRows.join("");

  svg.querySelectorAll("circle[data-grade]").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      showTooltip(e, `<strong>Grade ${el.dataset.grade}</strong><br>${el.dataset.count} students (${el.dataset.pct}%)`);
    });
    el.addEventListener("mouseleave", hideTooltip);
  });
}

function renderOverviewNotes(students, marks) {
  const container = document.getElementById("overview-notes");
  const orphan = students.find((s) => s.attendance_pct === null);
  const tiedCount = (() => {
    const freq = new Map();
    for (const s of students) freq.set(s.class_rank, (freq.get(s.class_rank) || 0) + 1);
    return students.filter((s) => freq.get(s.class_rank) > 1).length;
  })();

  const lowAtt = students.filter((s) => s.low_attendance_flag === "Y");
  const regAtt = students.filter((s) => s.low_attendance_flag === "N");
  const lowPassRate = lowAtt.length
    ? ((lowAtt.filter((s) => s.final_result === "PASS").length / lowAtt.length) * 100).toFixed(1)
    : "N/A";
  const regPassRate = regAtt.length
    ? ((regAtt.filter((s) => s.final_result === "PASS").length / regAtt.length) * 100).toFixed(1)
    : "N/A";

  const abMarks = marks.filter((m) => m.is_absent === "Y").length;

  container.innerHTML = `
    <div class="note-row">
      <strong>Attendance vs. Pass Rate</strong>
      Below 75% attendance: <code>${lowPassRate}%</code> pass rate (${lowAtt.length} students).
      At/above 75% (or N/A): <code>${regPassRate}%</code> (${regAtt.length} students).
    </div>
    <div class="note-row">
      <strong>Absent &amp; Invalid Marks Handling</strong>
      <code>${abMarks}</code> subject entries are flagged <code>is_absent = 'Y'</code> (stored as NULL, count as 0 toward total and force overall FAIL).
    </div>
    <div class="note-row">
      <strong>Rank Ties &amp; Orphan Record</strong>
      <code>${tiedCount}</code> students share a <code>class_rank</code> in the current selection.
      ${orphan ? `Orphan attendance record: <code>${escapeHtml(orphan.student_id)}</code> (${escapeHtml(orphan.student_name)}) has NULL attendance.` : "No orphan attendance record in current filter."}
    </div>
  `;
}

// ---- Rendering: Page 2 (Class Results) ----
function renderClassResults(data) {
  const { filteredStudents, filteredMarks, config } = data;
  renderSubjectBarChart(filteredMarks, config);
  renderSectionPassChart(filteredStudents);
  renderDrilldownMatrix(filteredStudents, config);
}

function renderSubjectBarChart(marks, config) {
  const svg = document.getElementById("subject-bar-chart");
  const subjects = STATE.filters.subject === "ALL"
    ? config.subjects
    : config.subjects.filter((s) => s.code === STATE.filters.subject);

  const stats = subjects.map((sub) => {
    const rows = marks.filter((m) => m.subject_code === sub.code);
    const valid = rows.filter((r) => r.marks !== null);
    const avg = valid.length ? valid.reduce((a, b) => a + b.marks, 0) / valid.length : 0;
    const absent = rows.filter((r) => r.is_absent === "Y").length;
    const failed = rows.filter((r) => r.is_absent === "Y" || r.marks < config.pass_mark).length;
    return { ...sub, avg, absent, failed, count: rows.length };
  });

  const W = 560, H = 280;
  const pad = { top: 20, right: 20, bottom: 52, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const yOf = (v) => pad.top + plotH - (v / 100) * plotH;
  const grid = [0, 20, 40, 60, 80, 100].map((v) => {
    const y = yOf(v);
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#e3e7e4" stroke-width="1"/>` +
           `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#526069">${v}</text>`;
  }).join("");

  const passY = yOf(config.pass_mark);
  const passLine = `<line x1="${pad.left}" y1="${passY}" x2="${W - pad.right}" y2="${passY}" stroke="#b45309" stroke-dasharray="5 4" stroke-width="1.5"/>`;

  const slotW = plotW / Math.max(stats.length, 1);
  const barW = Math.min(54, slotW * 0.56);

  const bars = stats.map((st, i) => {
    const x = pad.left + i * slotW + (slotW - barW) / 2;
    const y = yOf(st.avg);
    const h = pad.top + plotH - y;
    const cx = x + barW / 2;
    return `<g class="bar-group" data-code="${st.code}" data-name="${escapeHtml(st.name)}" data-avg="${st.avg.toFixed(2)}" data-failed="${st.failed}" data-absent="${st.absent}">` +
      `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="#235789"/>` +
      `<text x="${cx}" y="${y - 6}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#1d262c">${st.avg.toFixed(1)}</text>` +
      `<text x="${cx}" y="${H - 28}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#1d262c">${st.code}</text>` +
      `<text x="${cx}" y="${H - 13}" text-anchor="middle" font-size="10.5" fill="#526069">${st.failed} fail (${st.absent} AB)</text>` +
      `</g>`;
  }).join("");

  svg.innerHTML = grid + passLine + bars;
  svg.querySelectorAll(".bar-group").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      showTooltip(
        e,
        `<strong>${el.dataset.code} &ndash; ${el.dataset.name}</strong><br>` +
        `Avg Marks: ${el.dataset.avg}<br>Failed: ${el.dataset.failed} (Absent: ${el.dataset.absent})`
      );
    });
    el.addEventListener("mouseleave", hideTooltip);
  });
}

function renderSectionPassChart(students) {
  const svg = document.getElementById("section-pass-chart");
  const sections = ["A", "B", "C"].map((sec) => {
    const group = students.filter((s) => s.section === sec);
    const passed = group.filter((s) => s.final_result === "PASS").length;
    const rate = group.length ? (passed / group.length) * 100 : 0;
    return { sec, total: group.length, passed, rate };
  });

  const W = 460, H = 280;
  const pad = { top: 20, right: 20, bottom: 48, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const yOf = (v) => pad.top + plotH - (v / 100) * plotH;

  const grid = [0, 25, 50, 75, 100].map((v) => {
    const y = yOf(v);
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#e3e7e4"/>` +
           `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#526069">${v}%</text>`;
  }).join("");

  const slotW = plotW / 3;
  const barW = 58;
  const bars = sections.map((s, i) => {
    const x = pad.left + i * slotW + (slotW - barW) / 2;
    const y = yOf(s.rate);
    const h = pad.top + plotH - y;
    const cx = x + barW / 2;
    return `<g class="sec-bar" data-sec="${s.sec}" data-rate="${s.rate.toFixed(2)}" data-passed="${s.passed}" data-total="${s.total}">` +
      `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="${s.total ? '#1d5e4c' : '#cbd5e1'}"/>` +
      `<text x="${cx}" y="${y - 6}" text-anchor="middle" font-size="12" font-weight="600" fill="#1d262c">${s.rate.toFixed(1)}%</text>` +
      `<text x="${cx}" y="${H - 26}" text-anchor="middle" font-size="12" font-weight="600" fill="#1d262c">Section ${s.sec}</text>` +
      `<text x="${cx}" y="${H - 11}" text-anchor="middle" font-size="10.5" fill="#526069">${s.passed}/${s.total} passed</text>` +
      `</g>`;
  }).join("");

  svg.innerHTML = grid + bars;
  svg.querySelectorAll(".sec-bar").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      showTooltip(
        e,
        `<strong>Section ${el.dataset.sec}</strong><br>Pass Rate: ${el.dataset.rate}%<br>${el.dataset.passed} of ${el.dataset.total} passed`
      );
    });
    el.addEventListener("mouseleave", hideTooltip);
  });
}

function renderDrilldownMatrix(students, config) {
  const container = document.getElementById("drilldown-container");
  const byStudent = marksByStudentMap();
  const sections = ["A", "B", "C"];

  const html = sections.map((sec) => {
    const list = students
      .filter((s) => s.section === sec)
      .sort((a, b) => a.class_rank - b.class_rank || a.student_id.localeCompare(b.student_id));
    if (!list.length) return "";

    const passed = list.filter((s) => s.final_result === "PASS").length;
    const passRate = ((passed / list.length) * 100).toFixed(1);
    const avgPct = (list.reduce((a, s) => a + s.percentage, 0) / list.length).toFixed(2);
    const isOpen = STATE.expandedSections.has(sec);

    const rowsHtml = list.map((s) => {
      const mMap = byStudent.get(s.student_id) || {};
      const subjCells = config.subjects.map(({ code }) => {
        const entry = mMap[code];
        if (!entry) return "<td>--</td>";
        if (entry.is_absent === "Y") return `<td class="mark-ab">AB</td>`;
        const val = Math.round(entry.marks);
        const cls = val < config.pass_mark ? "mark-fail" : "";
        return `<td class="${cls}">${val}</td>`;
      }).join("");
      const badgeCls = s.final_result === "PASS" ? "badge--pass" : "badge--fail";
      const attText = s.attendance_pct === null ? "N/A" : `${s.attendance_pct.toFixed(1)}%`;
      return `<tr>
        <td class="mono">${escapeHtml(s.student_id)}</td>
        <td>${escapeHtml(s.student_name)}</td>
        ${subjCells}
        <td><strong>${s.percentage.toFixed(1)}%</strong></td>
        <td class="mono">${escapeHtml(s.overall_grade)}</td>
        <td>${attText}</td>
        <td class="mono">#${s.class_rank}</td>
        <td><span class="badge ${badgeCls}">${s.final_result}</span></td>
      </tr>`;
    }).join("");

    return `<details class="section-details" data-sec="${sec}" ${isOpen ? "open" : ""}>
      <summary class="section-summary">
        <span>Section ${sec}</span>
        <span class="section-metrics">
          <span>Students: <strong>${list.length}</strong></span>
          <span>Passed: <strong>${passed}</strong> (${passRate}%)</span>
          <span>Avg %: <strong>${avgPct}%</strong></span>
        </span>
      </summary>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Student Name</th>
              ${config.subjects.map((sub) => `<th>${sub.code}</th>`).join("")}
              <th>%</th>
              <th>Grade</th>
              <th>Att %</th>
              <th>Rank</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </details>`;
  }).join("");

  container.innerHTML = html || `<p class="card-note">No students match the current filter.</p>`;
  container.querySelectorAll(".section-details").forEach((det) => {
    det.addEventListener("toggle", () => {
      if (det.open) STATE.expandedSections.add(det.dataset.sec);
      else STATE.expandedSections.delete(det.dataset.sec);
    });
  });
}

// ---- Rendering: Page 3 (Toppers) ----
function renderToppers(data) {
  const { filteredStudents } = data;
  const sorted = [...filteredStudents].sort(
    (a, b) => a.class_rank - b.class_rank || a.student_id.localeCompare(b.student_id)
  );

  const top = sorted[0];
  document.getElementById("toppers-top-score").textContent = top ? `${top.percentage.toFixed(1)}%` : "--";
  document.getElementById("toppers-top-student").textContent = top
    ? `${top.student_id} (${top.student_name}, Section ${top.section})`
    : "No matching students";

  // Top 10 by rank (or first 10 if filtered)
  const top10 = sorted.filter((s) => s.class_rank <= 10);
  const chartList = (top10.length ? top10 : sorted.slice(0, 10)).slice(0, 12);
  renderToppersChart(chartList);

  const tableRows = STATE.showAllRanked ? sorted : (top10.length ? top10 : sorted.slice(0, 10));
  const table = document.getElementById("toppers-table");
  for (const h of table.tHead.rows[0].cells) h.removeAttribute("aria-sort");
  table.tHead.rows[0].cells[0].setAttribute("aria-sort", "ascending");

  const tbody = document.getElementById("toppers-tbody");
  tbody.innerHTML = tableRows.map((s) => {
    const attText = s.attendance_pct === null ? "N/A" : `${s.attendance_pct.toFixed(1)}%`;
    const attVal = s.attendance_pct === null ? "" : s.attendance_pct;
    return `<tr>
      <td class="mono" data-value="${s.class_rank}">${s.class_rank}</td>
      <td class="mono">${escapeHtml(s.student_id)}</td>
      <td>${escapeHtml(s.student_name)}</td>
      <td>${escapeHtml(s.section)}</td>
      <td data-value="${s.total_marks}">${Math.round(s.total_marks)}/${s.max_total}</td>
      <td data-value="${s.percentage}"><strong>${s.percentage.toFixed(1)}%</strong></td>
      <td class="mono">${escapeHtml(s.overall_grade)}</td>
      <td data-value="${attVal}">${attText}</td>
    </tr>`;
  }).join("");
}

function renderToppersChart(list) {
  const svg = document.getElementById("toppers-bar-chart");
  const W = 460;
  const rowH = 29;
  const pad = { top: 12, right: 44, bottom: 16, left: 132 };
  const H = Math.max(180, pad.top + pad.bottom + list.length * rowH);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  const plotW = W - pad.left - pad.right;
  const bars = list.map((s, i) => {
    const y = pad.top + i * rowH;
    const w = (s.percentage / 100) * plotW;
    return `<g class="top-bar" data-name="${escapeHtml(s.student_name)}" data-id="${s.student_id}" data-rank="${s.class_rank}" data-pct="${s.percentage.toFixed(1)}">` +
      `<text x="${pad.left - 8}" y="${y + 15}" text-anchor="end" font-size="11.5" fill="#1d262c">#${s.class_rank} ${escapeHtml(s.student_name)}</text>` +
      `<rect x="${pad.left}" y="${y + 4}" width="${w}" height="17" rx="3" fill="#1d5e4c"/>` +
      `<text x="${pad.left + w + 6}" y="${y + 16}" font-size="11" font-weight="600" fill="#1d262c">${s.percentage.toFixed(1)}%</text>` +
      `</g>`;
  }).join("");

  svg.innerHTML = bars || `<text x="20" y="30" font-size="13" fill="#526069">No students to display.</text>`;
  svg.querySelectorAll(".top-bar").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      showTooltip(e, `<strong>#${el.dataset.rank} ${el.dataset.name}</strong> (${el.dataset.id})<br>Percentage: ${el.dataset.pct}%`);
    });
    el.addEventListener("mouseleave", hideTooltip);
  });
}

// ---- Rendering: Page 4 (Attendance Risk) ----
function renderAttendanceRisk(data) {
  const { filteredStudents, config } = data;
  renderScatterChart(filteredStudents, config);

  const orphan = filteredStudents.find((s) => s.attendance_pct === null);
  document.getElementById("orphan-footnote").textContent = orphan
    ? `Note: ${orphan.student_id} (${orphan.student_name}, Section ${orphan.section}) has no attendance records (NULL attendance_pct) and is excluded from the scatter plot; low_attendance_flag = 'N'.`
    : "All displayed students have recorded attendance.";

  const lowList = filteredStudents
    .filter((s) => s.low_attendance_flag === "Y")
    .sort((a, b) => a.attendance_pct - b.attendance_pct);

  document.getElementById("low-att-table-note").textContent =
    `${lowList.length} student(s) below ${config.attendance_threshold}% attendance threshold`;

  const table = document.getElementById("low-att-table");
  for (const h of table.tHead.rows[0].cells) h.removeAttribute("aria-sort");
  table.tHead.rows[0].cells[3].setAttribute("aria-sort", "ascending");

  const tbody = document.getElementById("low-att-tbody");
  tbody.innerHTML = lowList.map((s) => {
    const badgeCls = s.final_result === "PASS" ? "badge--pass" : "badge--fail";
    return `<tr>
      <td class="mono">${escapeHtml(s.student_id)}</td>
      <td>${escapeHtml(s.student_name)}</td>
      <td>${escapeHtml(s.section)}</td>
      <td data-value="${s.attendance_pct}"><span class="badge badge--warn">${s.attendance_pct.toFixed(2)}%</span></td>
      <td data-value="${s.percentage}">${s.percentage.toFixed(1)}%</td>
      <td data-value="${s.subjects_failed}">${s.subjects_failed}</td>
      <td><span class="badge ${badgeCls}">${s.final_result}</span></td>
    </tr>`;
  }).join("");
}

function renderScatterChart(students, config) {
  const svg = document.getElementById("scatter-chart");
  const pts = students.filter((s) => s.attendance_pct !== null);
  const W = 820, H = 330;
  const pad = { top: 20, right: 24, bottom: 44, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const minX = 35, maxX = 100;
  const xOf = (v) => pad.left + ((v - minX) / (maxX - minX)) * plotW;
  const yOf = (v) => pad.top + plotH - (v / 100) * plotH;

  const xGrid = [40, 50, 60, 70, 75, 80, 90, 100].map((v) => {
    const x = xOf(v);
    return `<line x1="${x}" y1="${pad.top}" x2="${x}" y2="${pad.top + plotH}" stroke="#e7ebe8"/>` +
           `<text x="${x}" y="${H - 22}" text-anchor="middle" font-size="11" fill="#526069">${v}%</text>`;
  }).join("");

  const yGrid = [0, 20, 40, 60, 80, 100].map((v) => {
    const y = yOf(v);
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#e7ebe8"/>` +
           `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#526069">${v}%</text>`;
  }).join("");

  const threshX = xOf(config.attendance_threshold);
  const passY = yOf(config.pass_mark);
  const refs = `
    <rect x="${pad.left}" y="${pad.top}" width="${threshX - pad.left}" height="${plotH}" fill="rgba(180, 83, 9, 0.05)"/>
    <line x1="${threshX}" y1="${pad.top}" x2="${threshX}" y2="${pad.top + plotH}" stroke="#b45309" stroke-dasharray="6 4" stroke-width="1.8"/>
    <text x="${threshX + 5}" y="${pad.top + 14}" font-size="11" font-weight="600" fill="#b45309">75% Threshold</text>
    <line x1="${pad.left}" y1="${passY}" x2="${W - pad.right}" y2="${passY}" stroke="#94a3b8" stroke-dasharray="4 4" stroke-width="1.2"/>
    <text x="${W / 2}" y="${H - 5}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#526069">Overall Attendance %</text>
  `;

  const circles = pts.map((s) => {
    const cx = xOf(Math.max(minX, Math.min(maxX, s.attendance_pct)));
    const cy = yOf(s.percentage);
    const fill = s.final_result === "PASS" ? "#1d5e4c" : "#b91c1c";
    return `<circle class="pt" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="${fill}" fill-opacity="0.78" stroke="#ffffff" stroke-width="0.8" ` +
      `data-id="${s.student_id}" data-name="${escapeHtml(s.student_name)}" data-sec="${s.section}" ` +
      `data-att="${s.attendance_pct.toFixed(2)}" data-pct="${s.percentage.toFixed(1)}" data-res="${s.final_result}"/>`;
  }).join("");

  svg.innerHTML = xGrid + yGrid + refs + circles;
  svg.querySelectorAll(".pt").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      showTooltip(
        e,
        `<strong>${el.dataset.id} &ndash; ${el.dataset.name}</strong> (Sec ${el.dataset.sec})<br>` +
        `Attendance: ${el.dataset.att}%<br>Percentage: ${el.dataset.pct}% (${el.dataset.res})`
      );
    });
    el.addEventListener("mouseleave", hideTooltip);
  });
}

function downloadLowAttendanceCsv() {
  const { filteredStudents } = getFilteredData();
  const lowList = filteredStudents
    .filter((s) => s.low_attendance_flag === "Y")
    .sort((a, b) => a.attendance_pct - b.attendance_pct);

  const lines = [
    ["student_id", "student_name", "section", "attendance_pct", "percentage", "final_result"].join(","),
    ...lowList.map((s) => [s.student_id, `"${s.student_name}"`, s.section, s.attendance_pct, s.percentage, s.final_result].join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "low_attendance_students.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// ---- Master Render & Events ----
function renderAll() {
  const data = getFilteredData();
  renderOverview(data);
  renderClassResults(data);
  renderToppers(data);
  renderAttendanceRisk(data);
}

function wireControls() {
  document.getElementById("filter-section").addEventListener("change", (e) => {
    STATE.filters.section = e.target.value;
    renderAll();
  });
  document.getElementById("filter-result").addEventListener("change", (e) => {
    STATE.filters.result = e.target.value;
    renderAll();
  });
  document.getElementById("filter-subject").addEventListener("change", (e) => {
    STATE.filters.subject = e.target.value;
    renderAll();
  });
  document.getElementById("filter-search").addEventListener("input", (e) => {
    STATE.filters.search = e.target.value;
    renderAll();
  });
  document.getElementById("reset-filters").addEventListener("click", () => {
    STATE.filters = { section: "ALL", result: "ALL", subject: "ALL", search: "" };
    document.getElementById("filter-section").value = "ALL";
    document.getElementById("filter-result").value = "ALL";
    document.getElementById("filter-subject").value = "ALL";
    document.getElementById("filter-search").value = "";
    renderAll();
  });

  document.getElementById("show-all-ranked").addEventListener("change", (e) => {
    STATE.showAllRanked = e.target.checked;
    renderToppers(getFilteredData());
  });

  document.getElementById("toggle-all-sections").addEventListener("click", (e) => {
    const allOpen = ["A", "B", "C"].every((s) => STATE.expandedSections.has(s));
    if (allOpen) {
      STATE.expandedSections.clear();
      e.target.textContent = "Expand All";
    } else {
      STATE.expandedSections = new Set(["A", "B", "C"]);
      e.target.textContent = "Collapse All";
    }
    renderClassResults(getFilteredData());
  });

  document.getElementById("export-low-att").addEventListener("click", downloadLowAttendanceCsv);
}

async function boot() {
  initTabs();
  wireSortableTable("toppers-table", "toppers-sort-status");
  wireSortableTable("low-att-table", "low-att-sort-status");
  wireControls();

  let res = await fetch("api/dashboard").catch(() => null);
  let sourceLabel = "Source: data/clean CSV (local API)";
  if (!res || !res.ok) {
    res = await fetch("dashboard.json");
    sourceLabel = "Source: Static Snapshot (GitHub Pages)";
  }
  STATE.payload = await res.json();
  const badge = document.getElementById("data-source-badge");
  if (badge) badge.textContent = sourceLabel;
  renderAll();
}

boot();
